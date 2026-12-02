import datetime as dt
from sqlalchemy import or_, select
from app.enums import LogTarget, LogType, OrderState, OutboundType
from app.models import Order, OrderProduct, Outbound, Product
from app.repositories.base import BaseRepository
from app.repositories.inputs import OutboundCreate, to_datetime


class OutboundRepository(BaseRepository[Outbound]):
    model = Outbound
    log_target = LogTarget.OUTBOUND

    def ship_order(self, order_id: int) -> list[Outbound]:
        with self._transaction():
            order = self._get_or_raise(Order, order_id, lock=True)
            if order.state != OrderState.RECEIVED:
                raise ValueError(
                    f"주문 {order_id}번은 이미 출고 처리를 했습니다."
                )
            shipped = []
            for item in sorted(order.items, key=lambda i: i.product_id):
                outbound = self._ship_item(item)
                if outbound is not None:
                    shipped.append(outbound)
            order.update_state()
            self.session.flush()
            for _ in shipped:
                self._log(LogType.ADD)
            self._log(LogType.UPDATE, LogTarget.ORDER)
        return shipped

    def _ship_item(self, item: OrderProduct) -> Outbound | None:
        product = self._get_or_raise(Product, item.product_id, lock=True)
        qty = min(item.order_qty, product.product_qty or 0)
        outbound = None
        if qty > 0:
            product.decrease_qty(qty)
            outbound = Outbound(
                outbound_qty=qty,
                outbound_date=dt.datetime.now(),
                type=OutboundType.SALE,
                product_id=product.id,
                item=item,
            )
            self.session.add(outbound)
            self._log(LogType.UPDATE, LogTarget.PRODUCT)
        item.update_state()
        self._log(LogType.UPDATE, LogTarget.ORDER_PRODUCT)
        return outbound

    def register_other(self, data: OutboundCreate) -> Outbound:
        with self._transaction():
            product = self._get_or_raise(Product, data.productId, lock=True)
            product.decrease_qty(data.qty)
            outbound = Outbound(
                outbound_qty=data.qty,
                outbound_date=to_datetime(data.date),
                type=OutboundType.OTHER,
                product_id=product.id,
                item_id=None,
            )
            self.session.add(outbound)
            self.session.flush()
            self._log(LogType.ADD)
            self._log(LogType.UPDATE, LogTarget.PRODUCT)
        return outbound

    def search(self, keyword: str) -> list[Outbound]:
        pattern = f"%{keyword}%"
        stmt = (
            select(Outbound)
            .join(Outbound.product)
            .where(
                or_(
                    Product.name.like(pattern),
                    Product.product_code.like(pattern),
                )
            )
            .order_by(Outbound.outbound_date.desc(), Outbound.id.desc())
        )
        return list(self.session.scalars(stmt))