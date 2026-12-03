import datetime as dt

from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

class Product(Base):
    __tablename__ = "product"

    product_code: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    product_qty: Mapped[int] = mapped_column(Integer, nullable = False, default=0)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    image: Mapped[str|None] = mapped_column(String(255))
    category: Mapped[str|None]=mapped_column(String(50))
    created_at: Mapped[dt.datetime|None]= mapped_column(DateTime, default=dt.datetime.now)

    def has_stock(self, qty: int) -> bool:
        return(self.product_qty or 0 ) >=qty

    def increase_qty(self, qty: int) -> None:
        if qty <= 0:
            raise ValueError("1개 이상의 수량을 입력하세요")
        self.product_qty = (self.product_qty or 0) +qty

    def decrease_qty(self, qty:int) -> None:
        if qty <=0:
            raise ValueError("수량 확인 필요")
        if not self.has_stock(qty):
            raise ValueError(f"현재 재고 {self.product_qty or 0}개, 요청 {qty}개")
        self.product_qty -= qty