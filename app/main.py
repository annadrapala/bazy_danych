from typing import List
from fastapi import FastAPI, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from . import models, schemas, crud
from .database import engine, get_db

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
    return db.query(models.MenuProduct).filter(models.MenuProduct.is_available == True).all()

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
def get_daily_report(db: Session = Depends(get_db)):
    return crud.get_daily_cash_report(db)