import datetime as dt
from sqlalchemy import func, select
from app.enums import LogTarget, LogType, OrderState
from app.models import Buyer, Order, OrderProduct, Outbound, Product
from app.repositories.base import BaseRepository, Page
from app.repositories.inputs import OrderCreate, to_datetime

class OrderRepository(BaseRepository[Order]):
    model = Order
    log_target = LogTarget.ORDER

    def top_product_ids(
        self, product_ids: set[int], start_date: dt.date, end_date: dt.date
    ) -> list[int]:
        stmt = (
            select(OrderProduct.product_id)
            .join(Order, Order.id == OrderProduct.order_id)
            .where(OrderProduct.product_id.in_(product_ids))
            .group_by(OrderProduct.product_id)
            .order_by(func.sum(OrderProduct.order_qty).desc(), OrderProduct.product_id)
            .limit(4)
        )
        ranked = list(self.session.scalars(
            self._in_period(stmt, Order.order_date, start_date, end_date)
        ))
        return (ranked + sorted(product_ids.difference(ranked)))[:4]

    def totals_by_product(
        self, product_ids: set[int], start_date: dt.date, end_date: dt.date
    ) -> dict[int, int]:
        stmt = (
            select(OrderProduct.product_id, func.sum(OrderProduct.order_qty))
            .join(Order, Order.id == OrderProduct.order_id)
            .where(OrderProduct.product_id.in_(product_ids))
            .group_by(OrderProduct.product_id)
        )
        rows = self.session.execute(
            self._in_period(stmt, Order.order_date, start_date, end_date)
        )
        return {product_id: qty for product_id, qty in rows}

    def daily_order_totals(
        self, product_id: int, start_date: dt.date, end_date: dt.date
    ) -> dict[dt.date, int]:
        day = func.date(Order.order_date)
        stmt = (
            select(day, func.sum(OrderProduct.order_qty))
            .join(Order, Order.id == OrderProduct.order_id)
            .where(OrderProduct.product_id == product_id)
            .group_by(day)
        )
        rows = self.session.execute(
            self._in_period(stmt, Order.order_date, start_date, end_date)
        )
        return {dt.date.fromisoformat(str(day_value)): qty for day_value, qty in rows}

    def weekly_totals(
        self, product_id: int, start_date: dt.date, end_date: dt.date
    ) -> dict[dt.date, int]:
        totals: dict[dt.date, int] = {}
        for day, qty in self.daily_order_totals(product_id, start_date, end_date).items():
            week = day - dt.timedelta(days=day.weekday())
            totals[week] = totals.get(week, 0) + qty
        return totals

    def pending_qty(self, product_id: int, through: dt.date) -> int:
        stmt = (
            select(func.sum(OrderProduct.order_qty - func.coalesce(Outbound.outbound_qty, 0)))
            .join(Order, Order.id == OrderProduct.order_id)
            .outerjoin(OrderProduct.outbound)
            .where(
                OrderProduct.product_id == product_id,
                OrderProduct.state.in_((OrderState.RECEIVED, OrderState.PARTIAL)),
            )
        )
        stmt = self._in_period(stmt, Order.order_date, None, through)
        return int(self.session.scalar(stmt) or 0)

    def first_order_date(self, product_id: int, end_date: dt.date) -> dt.date | None:
        stmt = (
            select(func.min(Order.order_date))
            .join(OrderProduct, OrderProduct.order_id == Order.id)
            .where(OrderProduct.product_id == product_id)
        )
        first = self.session.scalar(self._in_period(stmt, Order.order_date, None, end_date))
        return first.date() if first is not None else None

    @staticmethod
    def _check_items(data: OrderCreate) -> list:
        items = list(data.items)
        if not items:
            raise ValueError("주문할 상품을 1개 이상 넣어 주세요.")
        product_ids = [item.productId for item in items]
        if len(set(product_ids)) != len(product_ids):
            raise ValueError("같은 상품이 두 번 들어 있습니다.")
        if any(item.qty <= 0 for item in items):
            raise ValueError("주문 수량은 1개 이상이어야 합니다.")
        return items

    def create(self, data: OrderCreate) -> Order:
        items = self._check_items(data)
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

    def page_search(
        self,
        state: OrderState | None = None,
        start_date: dt.date | None = None,
        end_date: dt.date | None = None,
        page: int = 1,
        size: int = 20,
        ready_to_ship: bool = False,
    ) -> Page[Order]:
        stmt = select(Order)
        if ready_to_ship:
            stmt = stmt.where(Order.items.any(OrderProduct.state == OrderState.RECEIVED))
        if state is not None:
            stmt = stmt.where(Order.state == state)
        stmt = self._in_period(stmt, Order.order_date, start_date, end_date)
        return self._page(stmt, page, size)

    def change(self, order_id: int, data: OrderCreate) -> Order:
        items = self._check_items(data)
        wanted = {item.productId: item.qty for item in items}
        with self._transaction():
            order = self._get_or_raise(Order, order_id, lock=True)
            self._get_or_raise(Buyer, data.buyerId)
            current = {i.product_id: i.order_qty for i in order.items}
            started = any(
                i.state != OrderState.RECEIVED or i.outbound is not None
                for i in order.items
            )
            if wanted != current and started:
                raise ValueError(
                    "출고가 시작된 주문은 상품 · 수량을 바꿀 수 없습니다."
                )
            order.order_date = to_datetime(data.date)
            order.buyer_id = data.buyerId
            for item in list(order.items):
                if item.product_id not in wanted:
                    order.items.remove(item)
                    self._log(LogType.DELETE, LogTarget.ORDER_PRODUCT)
                elif item.order_qty != wanted[item.product_id]:
                    item.order_qty = wanted[item.product_id]
                    self._log(LogType.UPDATE, LogTarget.ORDER_PRODUCT)
            for product_id, qty in wanted.items():
                if product_id not in current:
                    self._get_or_raise(Product, product_id)
                    order.items.append(
                        OrderProduct(
                            product_id=product_id,
                            order_qty=qty,
                            state=OrderState.RECEIVED,
                        )
                    )
                    self._log(LogType.ADD, LogTarget.ORDER_PRODUCT)
            self.session.flush()
            self._log(LogType.UPDATE)
        return order

    def delete(self, id: int) -> None:
        order = self._get_or_raise(Order, id)
        if any(item.outbound is not None for item in order.items):
            raise ValueError(
                "출고된 상품이 있는 주문은 삭제할 수 없습니다. "
                "출고를 먼저 삭제해 주세요."
            )
        super().delete(id)
