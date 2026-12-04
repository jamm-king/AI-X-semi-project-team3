from sqlalchemy import select
from app.enums import LogTarget, LogType, OrderState
from app.models import Buyer, Order, OrderProduct, Product
from app.repositories.base import BaseRepository
from app.repositories.inputs import OrderCreate, to_datetime

class OrderRepository(BaseRepository[Order]):
    model = Order
    log_target = LogTarget.ORDER

    def create(self, data: OrderCreate) -> Order:
        items = list(data.items)
        if not items:
            raise ValueError("주문할 상품을 1개 이상 넣어 주세요.")
        product_ids = [item.productId for item in items]
        if len(set(product_ids)) != len(product_ids):
            raise ValueError("같은 상품이 두 번 들어 있습니다.")
        if any(item.qty <= 0 for item in items):
            raise ValueError("주문 수량은 1개 이상이어야 합니다.")
        with self._transaction():
            self._get_or_raise(Buyer, data.buyerId)
            order = Order(
                order_date=to_datetime(data.date),
                state=OrderState.RECEIVED,
                buyer_id=data.buyerId,)

            for item in items:
                self._get_or_raise(Product, item.productId)
                order.items.append(
                    OrderProduct(
                        product_id=item.productId,
                        order_qty=item.qty,
                        state=OrderState.RECEIVED,))
            self.session.add(order)
            self.session.flush()
            self._log(LogType.ADD)

            for _ in order.items:
                self._log(LogType.ADD, LogTarget.ORDER_PRODUCT)
        return order

    def list_by_state(self, state: OrderState) -> list[Order]:
        stmt = (select(Order).where(Order.state == state)
            .order_by(Order.order_date.desc(), Order.id.desc()))
        return list(self.session.scalars(stmt))