import datetime as dt
from sqlalchemy import func, or_, select
from app.enums import LogTarget, LogType, OrderState, OutboundType
from app.models import Buyer, Order, OrderProduct, Outbound, Product
from app.repositories.base import BaseRepository, DailyTotal, Page, to_date
from app.repositories.inputs import OutboundCreate, to_datetime


class OutboundRepository(BaseRepository[Outbound]):
    model = Outbound
    log_target = LogTarget.OUTBOUND

    def list_for_dashboard(
        self, product_ids: set[int], start: dt.date, end: dt.date
    ) -> list[Outbound]:
        stmt = select(Outbound).where(Outbound.product_id.in_(product_ids))
        return list(self.session.scalars(self._in_period(stmt, Outbound.outbound_date, start, end)))

    def sum_qty(
        self,
        product_id: int,
        start_date: dt.date,
        end_date: dt.date | None = None,
        *,
        outbound_type: OutboundType | None = None,
    ) -> int:
        stmt = select(func.sum(Outbound.outbound_qty)).where(Outbound.product_id == product_id)
        if outbound_type is not None:
            stmt = stmt.where(Outbound.type == outbound_type)
        return self.session.scalar(
            self._in_period(stmt, Outbound.outbound_date, start_date, end_date)
        ) or 0

    def ship_order(
        self,
        order_id: int,
        date: dt.date | dt.datetime,
        quantities: dict[int, int],
        failed_product_ids: set[int],
    ) -> list[Outbound]:
        with self._transaction():
            order = self._get_or_raise(Order, order_id, lock=True)
            waiting = {
                item.product_id: item for item in order.items
                if item.state == OrderState.RECEIVED
            }
            if not waiting:
                raise ValueError("이미 출고 처리가 끝난 주문입니다.")
            if quantities.keys() & failed_product_ids:
                raise ValueError("같은 상품을 출고와 출고 실패로 동시에 처리할 수 없습니다.")
            requested = quantities.keys() | failed_product_ids
            if not requested <= waiting.keys():
                raise ValueError("이 주문의 접수 상태인 상품만 처리할 수 있습니다.")
            if not failed_product_ids and not any(quantities.values()):
                raise ValueError("출고하거나 실패 처리할 상품을 선택하세요.")

            shipped = []
            shipment_date = to_datetime(date)
            for product_id in sorted(requested):
                item = waiting[product_id]
                if product_id in failed_product_ids:
                    item.state = OrderState.FAILED
                else:
                    qty = quantities[product_id]
                    if qty == 0:
                        continue
                    if not 0 < qty <= item.order_qty:
                        raise ValueError(f"출고 수량은 주문 수량 {item.order_qty}개를 초과할 수 없습니다.")
                    shipped.append(self._ship_item(item, shipment_date, qty))
                    item.update_state()
                self._log(LogType.UPDATE, LogTarget.ORDER_PRODUCT)

            order.update_state()
            self.session.flush()
            self._log(LogType.UPDATE, LogTarget.ORDER)
        return shipped

    def _ship_item(self, item: OrderProduct, date: dt.datetime, qty: int) -> Outbound:
        product = self._get_or_raise(Product, item.product_id, lock=True)
        product.decrease_qty(qty)
        outbound = Outbound(
            outbound_qty=qty,
            outbound_date=date,
            type=OutboundType.SALE,
            product_id=product.id,
            item=item,
        )
        self.session.add(outbound)
        self._log(LogType.ADD)
        self._log(LogType.UPDATE, LogTarget.PRODUCT)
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

    def change(self, outbound_id: int, data: OutboundCreate) -> Outbound:
        if not data.qty or data.qty <= 0:
            raise ValueError("출고 수량은 1개 이상이어야 합니다.")
        with self._transaction():
            outbound = self._get_or_raise(Outbound, outbound_id, lock=True)
            product_id = data.productId or outbound.product_id
            item = outbound.item
            order = None
            if item is not None:
                order = self._get_or_raise(Order, item.order_id, lock=True)
                if product_id != item.product_id:
                    raise ValueError("주문으로 나간 출고는 상품을 바꿀 수 없습니다.")
                if data.qty > item.order_qty:
                    raise ValueError(
                        f"주문 수량 {item.order_qty}개보다 많이 출고할 수 없습니다."
                    )
            old = self._get_or_raise(Product, outbound.product_id, lock=True)
            if old.id == product_id:
                diff = data.qty - outbound.outbound_qty
                if diff > 0:
                    old.decrease_qty(diff)
                elif diff < 0:
                    old.increase_qty(-diff)
            else:
                old.increase_qty(outbound.outbound_qty)
                new = self._get_or_raise(Product, product_id, lock=True)
                new.decrease_qty(data.qty)
            outbound.outbound_qty = data.qty
            outbound.outbound_date = to_datetime(data.date)
            outbound.product_id = product_id
            if item is not None:
                item.update_state()
                order.update_state()
            self.session.flush()
            self._log(LogType.UPDATE)
            self._log(LogType.UPDATE, LogTarget.PRODUCT)
            if order is not None:
                self._log(LogType.UPDATE, LogTarget.ORDER_PRODUCT)
                self._log(LogType.UPDATE, LogTarget.ORDER)
        return outbound

    def remove(self, outbound_id: int) -> None:
        with self._transaction():
            outbound = self._get_or_raise(Outbound, outbound_id, lock=True)
            item = outbound.item
            order = None
            if item is not None:
                order = self._get_or_raise(Order, item.order_id, lock=True)
            product = self._get_or_raise(Product, outbound.product_id, lock=True)
            product.increase_qty(outbound.outbound_qty)
            if item is not None:
                item.outbound = None
                item.state = OrderState.RECEIVED
                order.update_state()
            self.session.delete(outbound)
            self._log(LogType.DELETE)
            self._log(LogType.UPDATE, LogTarget.PRODUCT)
            if order is not None:
                self._log(LogType.UPDATE, LogTarget.ORDER_PRODUCT)
                self._log(LogType.UPDATE, LogTarget.ORDER)

    @staticmethod
    def _matches(keyword: str):
        pattern = f"%{keyword}%"
        return or_(
            Product.name.like(pattern),
            Product.product_code.like(pattern),
        )

    def page_search(
        self,
        keyword: str | None = None,
        start_date: dt.date | None = None,
        end_date: dt.date | None = None,
        page: int = 1,
        size: int = 20,
    ) -> Page[Outbound]:
        stmt = select(Outbound)
        if keyword:
            stmt = stmt.join(Outbound.product).where(self._matches(keyword))
        stmt = self._in_period(
            stmt, Outbound.outbound_date, start_date, end_date
        )
        return self._page(stmt, page, size)

    def daily_totals(
        self, start_date: dt.date, end_date: dt.date
    ) -> list[DailyTotal]:
        day = func.date(Outbound.outbound_date)
        stmt = (
            select(
                day,
                Outbound.product_id,
                Outbound.type,
                Buyer.id,
                Buyer.name,
                func.sum(Outbound.outbound_qty),
            )
            .outerjoin(Outbound.item)
            .outerjoin(OrderProduct.order)
            .outerjoin(Order.buyer)
            .group_by(
                day, Outbound.product_id, Outbound.type, Buyer.id, Buyer.name
            )
            .order_by(day)
        )
        stmt = self._in_period(
            stmt, Outbound.outbound_date, start_date, end_date
        )
        return [
            DailyTotal(
                date=to_date(date),
                product_id=product_id,
                qty=int(qty),
                partner_id=buyer_id,
                partner_name=buyer_name,
                type=type,
            )
            for date, product_id, type, buyer_id, buyer_name, qty in (
                self.session.execute(stmt)
            )
        ]
