import datetime as dt
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

if TYPE_CHECKING:
    from app.models.product import Product
    from app.models.seller import Seller


class Inbound(Base):
    __tablename__ ="inbound"

    inbound_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    inbound_date: Mapped[dt.datetime] = mapped_column(
        DateTime, nullable=False, index=True
    )
    seller_id: Mapped[int] = mapped_column(ForeignKey("seller.id"), nullable=False)
    product_id: Mapped[int] = mapped_column(ForeignKey("product.id"), nullable=False)
    seller: Mapped["Seller"]= relationship(back_populates="inbounds")
    product: Mapped["Product"] = relationship() 