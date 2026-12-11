import datetime as dt
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, enum_column
from app.enums import OutboundType

if TYPE_CHECKING:
    from app.models.order_product import OrderProduct
    from app.models.product import Product


class Outbound(Base):
    __tablename__ = "outbound"

    outbound_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    outbound_date: Mapped[dt.datetime] = mapped_column(
        DateTime, nullable=False, index=True
    )
    type: Mapped[OutboundType] = mapped_column(
        enum_column(OutboundType), nullable=False
    )
    product_id: Mapped[int] = mapped_column(
        ForeignKey("product.id"), nullable=False
    )
    item_id: Mapped[int | None] = mapped_column(
        ForeignKey("order_product.id"), nullable=True, unique=True
    )

    product: Mapped["Product"] = relationship()
    item: Mapped["OrderProduct | None"] = relationship(
        back_populates="outbound"
    )