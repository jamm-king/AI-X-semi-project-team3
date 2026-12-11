import datetime as dt
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, enum_column
from app.enums import OrderState

if TYPE_CHECKING:
    from app.models.buyer import Buyer
    from app.models.order_product import OrderProduct

class Order(Base):
    __tablename__ = 'order'

    order_date: Mapped[dt.datetime] = mapped_column(
        DateTime, nullable=False, index=True
    )
    state: Mapped[OrderState] = mapped_column(enum_column(OrderState), nullable=False, default=OrderState.RECEIVED)
    buyer_id: Mapped[int] = mapped_column(ForeignKey("buyer.id"), nullable=False)

    buyer: Mapped["Buyer"] = relationship(back_populates="orders")
    items: Mapped[list["OrderProduct"]] = relationship(
        back_populates="order",
        cascade="all,delete-orphan",
        order_by = "OrderProduct.id"
    )

    def update_state(self) -> None:
        states = {item.state for item in self.items}
        if states == {OrderState.SHIPPED}:
            self.state = OrderState.SHIPPED
        elif states & {OrderState.SHIPPED, OrderState.PARTIAL}:
            self.state = OrderState.PARTIAL
        elif states == {OrderState.FAILED}:
            self.state = OrderState.FAILED
        else:
            self.state = OrderState.RECEIVED
    