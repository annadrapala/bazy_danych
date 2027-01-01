from fastapi import FastAPI, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import date

from . import models, schemas, crud
from .database import engine, get_db

from fastapi.responses import RedirectResponse
#tworzenie tabel ktore nie istnieja
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Fast Food POS API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/menu", response_model=List[schemas.MenuProductResponse], tags=["Menu"])
def get_menu(db: Session = Depends(get_db)):
    return db.query(models.MenuProduct).all()

@app.post("/sessions/open", response_model=schemas.CashSessionResponse, tags=["Kasa"])
def open_session(req: schemas.OpenSessionRequest, db: Session = Depends(get_db)):
    return crud.open_cash_session(db, req)

@app.post("/sessions/{session_id}/close", response_model=schemas.CashSessionResponse, tags=["Kasa"])
def close_session(session_id: int, req: schemas.CloseSessionRequest, db: Session = Depends(get_db)):
    return crud.close_cash_session(db, session_id, req.closing_balance)

@app.post("/orders", response_model=schemas.OrderResponse, status_code=status.HTTP_201_CREATED, tags=["Sprzedaz"])
def create_order(req: schemas.CreateOrderTransactionRequest, db: Session = Depends(get_db)):
    return crud.process_sale_transaction(db, req)

@app.get("/reports/daily", response_model=List[schemas.DailyReportResponse], tags=["Raporty"])
def get_daily_report(report_date: Optional[date] = None, db: Session = Depends(get_db)):
    return crud.get_daily_cash_report(db, report_date)


@app.post("/auth/login", response_model=schemas.LoginResponse, tags=["Pracownicy"])
def login(req: schemas.LoginRequest, db: Session = Depends(get_db)):
    return crud.authenticate_user(db, req)

@app.post("/users", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED, tags=["Pracownicy"])
def create_user(req: schemas.UserCreateRequest, db: Session = Depends(get_db)):
    return crud.create_user(db, req)
@app.get("/users", response_model=List[schemas.UserResponse], tags=["Pracownicy"])
def get_users(db: Session = Depends(get_db)):
    return crud.get_all_users(db)

@app.patch("/users/{user_id}/deactivate", response_model=schemas.UserResponse, tags=["Pracownicy"])
def deactivate_user(user_id: int, db: Session = Depends(get_db)):
    return crud.deactivate_user(db, user_id)

@app.post("/menu", response_model=schemas.MenuProductResponse, status_code=status.HTTP_201_CREATED, tags=["Menu"])
def add_menu_product(req: schemas.MenuProductCreateRequest, db: Session = Depends(get_db)):
    return crud.create_menu_product(db, req)

@app.patch("/menu/{product_id}", response_model=schemas.MenuProductResponse, tags=["Menu"])
def update_menu_product(product_id: int, req: schemas.MenuProductUpdateRequest, db: Session = Depends(get_db)):
    return crud.update_menu_product(db, product_id, req)

@app.get("/ingredients", response_model=List[schemas.IngredientResponse], tags=["Magazyn"])
def get_ingredients(db: Session = Depends(get_db)):
    return crud.get_all_ingredients(db)

@app.patch("/ingredients/{ingredient_id}/restock", response_model=schemas.IngredientResponse, tags=["Magazyn"])
def restock_ingredient(ingredient_id: int, req: schemas.RestockRequest, db: Session = Depends(get_db)):
    return crud.restock_ingredient(db, ingredient_id, req)

@app.get("/reports/vat", response_model=List[schemas.VatReportItemResponse], tags=["Raporty"])
def get_vat_report(report_date: Optional[date] = None, db: Session = Depends(get_db)):
    return crud.get_daily_vat_report(db, report_date)


@app.get("/", include_in_schema=False)
def redirect_to_docs():
    return RedirectResponse(url="/docs")

@app.get("/menu/{product_id}/recipes", response_model=List[schemas.RecipeItemInput], tags=["Menu"])
def get_product_recipes(product_id: int, db: Session = Depends(get_db)):
    return crud.get_product_recipes(db, product_id)

@app.put("/menu/{product_id}/recipes", response_model=List[schemas.RecipeItemInput], tags=["Menu"])
def update_product_recipes(product_id: int, recipes: List[schemas.RecipeItemInput], db: Session = Depends(get_db)):
    return crud.update_product_recipes(db, product_id, recipes)
