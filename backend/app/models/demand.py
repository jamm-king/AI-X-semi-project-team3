import datetime as dt
from typing import TYPE_CHECKING
from sqlalchemy import DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

if TYPE_CHECKING:
    from app.models.product import Product

class Demand(Base):
    __tablename__ = "demand"

    date: Mapped[dt.datetime] = mapped_column(
        DateTime, nullable=False, index=True
    )
    demand_qty: Mapped[int] = mapped_column(Integer, nullable = False)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("product.id"), nullable=False
    )

    product: Mapped["Product"] = relationship()
    