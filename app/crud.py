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
    return session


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


def get_daily_cash_report(db: Session):
    raw_query = text("""
        SELECT 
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
          AND s.closed_at >= CURRENT_DATE
        GROUP BY s.id, u.username, cr.register_name, s.opening_balance, s.closing_balance
        ORDER BY s.closed_at DESC;
    """)
    result = db.execute(raw_query).mappings().all()
    return result