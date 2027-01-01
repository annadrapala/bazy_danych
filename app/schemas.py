from datetime import datetime, date
from decimal import Decimal
from typing import Optional, List
from pydantic import BaseModel, Field

class UserBase(BaseModel):
    username: str
    role: int

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    is_active: bool
    class Config:
        from_attributes= True

class OpenSessionRequest(BaseModel):
    cash_register_id: int
    user_id: int
    opening_balance: Decimal = Field(..., ge=0)

class CloseSessionRequest(BaseModel):
    closing_balance: Decimal = Field(..., ge=0)

class CashSessionResponse(BaseModel):
    id: int
    cash_register_id: int
    opened_at: datetime
    closed_at: Optional[datetime]
    opening_balance: Decimal
    closing_balance: Optional[Decimal]
    status: str
    expected_cash: Optional[Decimal] = None
    difference: Optional[Decimal] = None
    class Config:
        from_attributes= True

class MenuProductResponse(BaseModel):
    id: int
    name: str
    category: str
    base_price_net: Decimal
    vat_rate: Decimal
    is_available: bool
    class Config:
        from_attributes= True

class OrderItemInput(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)

class PaymentInput(BaseModel):
    method: str
    amount: Decimal = Field(..., gt=0)
    cash_tendered: Optional[Decimal] = None

class CreateOrderTransactionRequest(BaseModel):
    session_id: int
    items: List[OrderItemInput]
    payment: PaymentInput

class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    unit_price_net: Decimal
    vat_rate: Decimal
    class Config:
        from_attributes = True

class OrderResponse(BaseModel):
    id: int
    session_id: int
    daily_number: int
    status: str
    total_gross: Decimal
    created_at: datetime
    items: List[OrderItemResponse]
    class Config:
        from_attributes = True

# Raport dobowy
class DailyReportResponse(BaseModel):
    data_raportu: date
    session_id: int
    kasjer: str
    stanowisko_kasowe: str
    poczatkowe: Decimal
    wplaty_gotowka: Decimal
    wplaty_karta: Decimal
    wplaty_blik: Decimal
    oczekiwany_stan_gotowki: Decimal
    zadeklarowany_stan_koncowy: Optional[Decimal]
    roznica_manko_superata: Optional[Decimal]

class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    id: int
    username: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    role: int
    message: str

class UserCreateRequest(BaseModel):
    username: str
    password: str
    first_name: str
    last_name: str
    role: int = Field(..., ge=1, le=3, description="1 - Admin, 2 - Kierownik, 3 - Kasjer")

class UserResponse(BaseModel):
    id: int
    username: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    role: int
    is_active: bool

    class Config:
        from_attributes = True

class RecipeItemInput(BaseModel):
    ingredient_id: int
    amount: Decimal = Field(..., gt=0)

class MenuProductCreateRequest(BaseModel):
    name: str
    category: str
    base_price_net: Decimal = Field(..., gt=0)
    vat_rate: Decimal = Field(..., ge=0, le=100)
    recipes: List[RecipeItemInput] = []

class MenuProductUpdateRequest(BaseModel):
    base_price_net: Optional[Decimal] = Field(None, gt=0)
    is_available: Optional[bool] = None


class IngredientResponse(BaseModel):
    id: int
    name: str
    stock_amount: Decimal
    unit: str
    min_threshold: Decimal
    is_available: bool
    is_low_stock: bool

class RestockRequest(BaseModel):
    manager_user_id: int
    added_amount: Decimal = Field(..., gt=0)

class VatReportItemResponse(BaseModel):
    data_raportu: date
    vat_rate: Decimal
    total_net: Decimal
    total_vat: Decimal
    total_gross: Decimal

