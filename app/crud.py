from decimal import Decimal
from datetime import date
from sqlalchemy.orm import Session
from sqlalchemy import func, text, Date
from fastapi import HTTPException
from . import models, schemas

def open_cash_session(db: Session, req: schemas.OpenSessionRequest):
    register = (
        db.query(models.CashRegister)
        .filter(models.CashRegister.id == req.cash_register_id)
        .with_for_update()
        .first()
    )
    if not register:
        raise HTTPException(status_code=404, detail="Stanowisko kasowe nie istnieje.")
    if not register.is_active:
        raise HTTPException(status_code=400, detail="Stanowisko kasowe jest zablokowane.")

    existing_session = (
        db.query(models.CashSession)
        .filter(
            models.CashSession.cash_register_id == req.cash_register_id,
            models.CashSession.status == "OPEN"
        )
        .first()
    )
    if existing_session:
        raise HTTPException(status_code=400, detail="To stanowisko ma juz otwarta sesje.")

    session = models.CashSession(
        cash_register_id=req.cash_register_id,
        user_id=req.user_id,
        opening_balance=req.opening_balance,
        status="OPEN"
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def close_cash_session(db: Session, session_id: int, closing_balance: Decimal):
    session = (
        db.query(models.CashSession)
        .filter(models.CashSession.id == session_id, models.CashSession.status == "OPEN")
        .with_for_update()
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Nie znaleziono aktywnej sesji kasowej.")

    session.closing_balance = closing_balance
    session.closed_at = func.now()
    session.status = "CLOSED"
    db.commit()
    db.refresh(session)

    cash_payments = (
        db.query(func.coalesce(func.sum(models.Payment.amount), 0))
        .join(models.Order, models.Payment.order_id == models.Order.id)
        .filter(
            models.Order.session_id == session_id,
            models.Order.status.in_(["PAID", "COMPLETED"]),
            models.Payment.method == "CASH",
            models.Payment.status == "ACCEPTED",
        )
        .scalar()
    )

    expected_cash = session.opening_balance + cash_payments
    difference = closing_balance - expected_cash

    return {
        "id": session.id,
        "cash_register_id": session.cash_register_id,
        "opened_at": session.opened_at,
        "closed_at": session.closed_at,
        "opening_balance": session.opening_balance,
        "closing_balance": session.closing_balance,
        "status": session.status,
        "expected_cash": expected_cash,
        "difference": difference,
    }


def process_sale_transaction(db: Session, req: schemas.CreateOrderTransactionRequest):
    try:
        session = db.query(models.CashSession).filter(
            models.CashSession.id == req.session_id,
            models.CashSession.status == "OPEN"
        ).first()
        if not session:
            raise HTTPException(status_code=400, detail="Brak otwartej sesji kasowej.")

        today = date.today()
        max_daily = db.query(func.coalesce(func.max(models.Order.daily_number), 0)).filter(
            func.cast(models.Order.created_at, Date) == today
        ).scalar()
        daily_number = (max_daily % 99) + 1

        total_gross = Decimal("0.00")
        items_data = []

        for it in req.items:
            product = db.query(models.MenuProduct).filter(
                models.MenuProduct.id == it.product_id,
                models.MenuProduct.is_available == True
            ).first()
            if not product:
                raise HTTPException(status_code=404, detail=f"Produkt #{it.product_id} jest niedostepny.")

            price_net = product.base_price_net
            vat = product.vat_rate
            item_gross = (price_net * (Decimal("1.00") + (vat / Decimal("100.00")))) * it.quantity
            total_gross += item_gross

            items_data.append({
                "product": product,
                "quantity": it.quantity,
                "price_net": price_net,
                "vat": vat
            })

        total_gross = round(total_gross, 2)

        if req.payment.amount < total_gross:
            raise HTTPException(status_code=400, detail="Kwota platnosci mniejsza niz laczna kwota zamowienia.")

        change_given = Decimal("0.00")
        if req.payment.method == "CASH":
            if not req.payment.cash_tendered or req.payment.cash_tendered < req.payment.amount:
                raise HTTPException(status_code=400, detail="Kwota wreczonej gotowki jest niewystarczajaca.")
            change_given = req.payment.cash_tendered - req.payment.amount

        for item in items_data:
            recipes = db.query(models.Recipe).filter(models.Recipe.product_id == item["product"].id).all()
            for r in recipes:
                ing = (
                    db.query(models.Ingredient)
                    .filter(models.Ingredient.id == r.ingredient_id)
                    .with_for_update()
                    .first()
                )
                needed = r.amount * item["quantity"]
                if ing.stock_amount < needed:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Brak surowca na magazynie: {ing.name}. Wymagane: {needed}, dostepne: {ing.stock_amount}"
                    )
                ing.stock_amount -= needed

        order = models.Order(
            session_id=req.session_id,
            daily_number=daily_number,
            status="PAID",
            total_gross=total_gross
        )
        db.add(order)
        db.flush()

        for item in items_data:
            oi = models.OrderItem(
                order_id=order.id,
                product_id=item["product"].id,
                quantity=item["quantity"],
                unit_price_net=item["price_net"],
                vat_rate=item["vat"]
            )
            db.add(oi)

        payment = models.Payment(
            order_id=order.id,
            method=req.payment.method,
            amount=req.payment.amount,
            cash_tendered=req.payment.cash_tendered,
            change_given=change_given,
            status="ACCEPTED"
        )
        db.add(payment)

        db.commit()
        db.refresh(order)
        return order

    except Exception:
        db.rollback()
        raise


def get_daily_cash_report(db: Session, report_date: date | None = None):
    raw_query = text("""
        SELECT 
            DATE(s.closed_at) AS data_raportu,
            s.id AS session_id,
            COALESCE(u.first_name || ' ' || u.last_name, u.username) AS kasjer,
            cr.register_name AS stanowisko_kasowe,
            s.opening_balance AS poczatkowe,
            COALESCE(SUM(CASE WHEN p.method = 'CASH' THEN p.amount ELSE 0.00 END), 0.00) AS wplaty_gotowka,
            COALESCE(SUM(CASE WHEN p.method = 'CARD' THEN p.amount ELSE 0.00 END), 0.00) AS wplaty_karta,
            COALESCE(SUM(CASE WHEN p.method = 'BLIK' THEN p.amount ELSE 0.00 END), 0.00) AS wplaty_blik,
            (s.opening_balance + COALESCE(SUM(CASE WHEN p.method = 'CASH' THEN p.amount ELSE 0.00 END), 0.00)) AS oczekiwany_stan_gotowki,
            s.closing_balance AS zadeklarowany_stan_koncowy,
            (s.closing_balance - (s.opening_balance + COALESCE(SUM(CASE WHEN p.method = 'CASH' THEN p.amount ELSE 0.00 END), 0.00))) AS roznica_manko_superata
        FROM cash_sessions s
        JOIN users u ON s.user_id = u.id
        JOIN cash_registers cr ON s.cash_register_id = cr.id
        LEFT JOIN orders o ON o.session_id = s.id AND o.status IN ('PAID', 'COMPLETED')
        LEFT JOIN payments p ON p.order_id = o.id AND p.status = 'ACCEPTED'
        WHERE s.status = 'CLOSED'
          AND (CAST(:report_date AS DATE) IS NULL OR DATE(s.closed_at) = CAST(:report_date AS DATE))
        GROUP BY DATE(s.closed_at), s.id, u.first_name, u.last_name, u.username, cr.register_name, s.opening_balance, s.closing_balance
        ORDER BY data_raportu DESC, s.closed_at DESC;
    """)
    result = db.execute(raw_query, {"report_date": report_date}).mappings().all()
    return result


def authenticate_user(db: Session, req: schemas.LoginRequest):
    user = db.query(models.User).filter(models.User.username == req.username).first()
    if not user or user.password != req.password:
        raise HTTPException(status_code=401, detail="Nieprawidłowy login lub hasło.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Konto pracownika jest nieaktywne.")
    return {
        "id": user.id,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "role": user.role,
        "message": "Zalogowano pomyślnie."
    }

def create_user(db: Session, req: schemas.UserCreateRequest):
    existing = db.query(models.User).filter(models.User.username == req.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Użytkownik o podanym loginie już istnieje.")
    new_user = models.User(
        username=req.username,
        password=req.password,
        first_name=req.first_name,
        last_name=req.last_name,
        role=req.role,
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

def deactivate_user(db: Session, user_id: int):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Nie znaleziono pracownika.")
    user.is_active = False
    db.commit()
    db.refresh(user)
    return user

def get_all_users(db: Session):
    return db.query(models.User).order_by(models.User.id).all()


def create_menu_product(db: Session, req: schemas.MenuProductCreateRequest):
    existing = db.query(models.MenuProduct).filter(models.MenuProduct.name == req.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Produkt o tej nazwie już istnieje w menu.")
    try:
        product = models.MenuProduct(
            name=req.name,
            category=req.category,
            base_price_net=req.base_price_net,
            vat_rate=req.vat_rate,
            is_available=True
        )
        db.add(product)
        db.flush()

        for r in req.recipes:
            ing = db.query(models.Ingredient).filter(models.Ingredient.id == r.ingredient_id).first()
            if not ing:
                raise HTTPException(status_code=404, detail=f"Surowiec ID={r.ingredient_id} nie istnieje.")
            recipe_entry = models.Recipe(
                product_id=product.id,
                ingredient_id=r.ingredient_id,
                amount=r.amount
            )
            db.add(recipe_entry)

        db.commit()
        db.refresh(product)
        return product
    except Exception:
        db.rollback()
        raise

def update_menu_product(db: Session, product_id: int, req: schemas.MenuProductUpdateRequest):
    product = db.query(models.MenuProduct).filter(models.MenuProduct.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Nie znaleziono produktu w menu.")
    if req.base_price_net is not None:
        product.base_price_net = req.base_price_net
    if req.is_available is not None:
        product.is_available = req.is_available
    db.commit()
    db.refresh(product)
    return product

def get_all_ingredients(db: Session):
    ingredients = db.query(models.Ingredient).order_by(models.Ingredient.id).all()
    result = []
    for ing in ingredients:
        result.append({
            "id": ing.id,
            "name": ing.name,
            "stock_amount": ing.stock_amount,
            "unit": ing.unit,
            "min_threshold": ing.min_threshold,
            "is_available": ing.is_available,
            "is_low_stock": ing.stock_amount <= ing.min_threshold
        })
    return result

def restock_ingredient(db: Session, ingredient_id: int, req: schemas.RestockRequest):
    manager = db.query(models.User).filter(models.User.id == req.manager_user_id).first()
    if not manager or manager.role not in (1, 2):
        raise HTTPException(
            status_code=403,
            detail="Brak uprawnień. Korekty stanów magazynowych może wykonać tylko Administrator lub Kierownik."
        )
    ing = (
        db.query(models.Ingredient)
        .filter(models.Ingredient.id == ingredient_id)
        .with_for_update()
        .first()
    )
    if not ing:
        raise HTTPException(status_code=404, detail="Nie znaleziono surowca.")

    ing.stock_amount += req.added_amount
    if ing.stock_amount > 0:
        ing.is_available = True
    db.commit()
    db.refresh(ing)
    return {
        "id": ing.id,
        "name": ing.name,
        "stock_amount": ing.stock_amount,
        "unit": ing.unit,
        "min_threshold": ing.min_threshold,
        "is_available": ing.is_available,
        "is_low_stock": ing.stock_amount <= ing.min_threshold
    }

def get_daily_vat_report(db: Session, report_date: date | None = None):
    raw_query = text("""
        SELECT 
            DATE(o.created_at) AS data_raportu,
            oi.vat_rate AS vat_rate,
            ROUND(COALESCE(SUM(oi.unit_price_net * oi.quantity), 0.00), 2) AS total_net,
            ROUND(COALESCE(SUM(oi.unit_price_net * oi.quantity * (oi.vat_rate / 100.0)), 0.00), 2) AS total_vat,
            ROUND(COALESCE(SUM(oi.unit_price_net * oi.quantity * (1 + oi.vat_rate / 100.0)), 0.00), 2) AS total_gross
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE o.status IN ('PAID', 'COMPLETED')
          AND (CAST(:report_date AS DATE) IS NULL OR DATE(o.created_at) = CAST(:report_date AS DATE))
        GROUP BY DATE(o.created_at), oi.vat_rate
        ORDER BY data_raportu DESC, oi.vat_rate ASC;
    """)
    return db.execute(raw_query, {"report_date": report_date}).mappings().all()


def get_product_recipes(db: Session, product_id: int):
    product = db.query(models.MenuProduct).filter(models.MenuProduct.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Nie znaleziono produktu w menu.")
    recipes = db.query(models.Recipe).filter(models.Recipe.product_id == product_id).all()
    return [
        {"ingredient_id": r.ingredient_id, "amount": r.amount}
        for r in recipes
    ]


def update_product_recipes(db: Session, product_id: int, recipes: list[schemas.RecipeItemInput]):
    product = db.query(models.MenuProduct).filter(models.MenuProduct.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Nie znaleziono produktu w menu.")
    try:
        # 1. Usuwamy stare powiązania receptury dla tego produktu
        db.query(models.Recipe).filter(models.Recipe.product_id == product_id).delete()

        # 2. Zapisujemy nową listę składników (sprawdzając, czy surowce istnieją)
        for r in recipes:
            ing = db.query(models.Ingredient).filter(models.Ingredient.id == r.ingredient_id).first()
            if not ing:
                raise HTTPException(status_code=404, detail=f"Surowiec ID={r.ingredient_id} nie istnieje.")
            db.add(models.Recipe(
                product_id=product_id,
                ingredient_id=r.ingredient_id,
                amount=r.amount
            ))

        db.commit()
        return get_product_recipes(db, product_id)
    except Exception:
        db.rollback()
        raise
