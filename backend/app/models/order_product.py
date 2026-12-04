from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, enum_column
from app.enums import OrderState

if TYPE_CHECKING:
    from app.models.order import Order
    from app.models.outbound import Outbound
    from app.models.product import Product


class OrderProduct(Base):
    __tablename__ = "order_product"
    __table_args__ = (UniqueConstraint("order_id", "product_id"),)

    order_id: Mapped[int] = mapped_column(
        ForeignKey("order.id"), nullable=False
    )
    product_id: Mapped[int] = mapped_column(
        ForeignKey("product.id"), nullable=False
    )
    order_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    state: Mapped[OrderState] = mapped_column(
        enum_column(OrderState), nullable=False, default=OrderState.RECEIVED
    )

    order: Mapped["Order"] = relationship(back_populates="items")
    product: Mapped["Product"] = relationship()
    outbound: Mapped["Outbound | None"] = relationship(back_populates="item")

    def shipped_qty(self) -> int:
        return self.outbound.outbound_qty if self.outbound else 0

    def update_state(self) -> None:
        shipped = self.shipped_qty()
        if shipped == self.order_qty:
            self.state = OrderState.SHIPPED
        elif shipped > 0:
            self.state = OrderState.PARTIAL
        else:
            self.state = OrderState.FAILED