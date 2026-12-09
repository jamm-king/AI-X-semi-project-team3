import datetime as dt
from sqlalchemy import func, or_, select
from app.enums import LogTarget, LogType
from app.models import Inbound, Product, Seller
from app.repositories.base import BaseRepository, DailyTotal, Page, to_date
from app.repositories.inputs import InboundCreate, to_datetime

class InboundRepository(BaseRepository[Inbound]):
    model = Inbound
    log_target = LogTarget.INBOUND

    def list_for_dashboard(
        self, product_ids: set[int], start: dt.date, end: dt.date
    ) -> list[Inbound]:
        stmt = select(Inbound).where(Inbound.product_id.in_(product_ids))
        return list(self.session.scalars(self._in_period(stmt, Inbound.inbound_date, start, end)))

    def sum_qty(
        self, product_id: int, start_date: dt.date, end_date: dt.date | None = None
    ) -> int:
        stmt = select(func.sum(Inbound.inbound_qty)).where(Inbound.product_id == product_id)
        return self.session.scalar(
            self._in_period(stmt, Inbound.inbound_date, start_date, end_date)
        ) or 0

    def list_seller_names(self, product_id: int, end_date: dt.date) -> list[str]:
        stmt = (
            select(Seller.name)
            .join(Inbound, Inbound.seller_id == Seller.id)
            .where(Inbound.product_id == product_id)
            .distinct()
        )
        return list(self.session.scalars(
            self._in_period(stmt, Inbound.inbound_date, None, end_date)
        ))

    def register(self, data: InboundCreate) -> Inbound:
        with self._transaction():
            self._get_or_raise(Seller, data.sellerId)
            product = self._get_or_raise(Product, data.productId, lock=True)
            product.increase_qty(data.qty)
            inbound = Inbound(
                inbound_qty=data.qty,
                inbound_date=to_datetime(data.date),
                seller_id=data.sellerId,
                product_id=product.id,)
            self.session.add(inbound)
            self.session.flush()
            self._log(LogType.ADD)
            self._log(LogType.UPDATE, LogTarget.PRODUCT)
        return inbound

    def remove(self, inbound_id: int)-> None:
        with self._transaction():
            inbound = self._get_or_raise(Inbound, inbound_id, lock=True)
            product = self._get_or_raise(Product, inbound.product_id, lock=True)
            product.decrease_qty(inbound.inbound_qty)
            self.session.delete(inbound)
            self._log(LogType.DELETE)
            self._log(LogType.UPDATE, LogTarget.PRODUCT)

    def change(self, inbound_id: int, data: InboundCreate)-> Inbound:
        if data.qty <= 0:
            raise ValueError("입고 수량 확인")
        with self._transaction():
            inbound = self._get_or_raise(Inbound, inbound_id, lock=True)
            self._get_or_raise(Seller, data.sellerId)
            old = self._get_or_raise(Product, inbound.product_id, lock=True)
            if old.id == data.productId:
                diff = data.qty - inbound.inbound_qty
                if diff >0:
                    old.increase_qty(diff)
                elif diff <0:
                    old.decrease_qty(-diff)
            else:
                old.decrease_qty(inbound.inbound_qty)
                new = self._get_or_raise(Product, data.productId, lock=True)
                new.increase_qty(data.qty)
            inbound.inbound_qty= data.qty
            inbound.inbound_date=to_datetime(data.date)
            inbound.seller_id = data.sellerId
            inbound.product_id = data.productId
            self.session.flush()
            self._log(LogType.UPDATE)
            self._log(LogType.UPDATE, LogTarget.PRODUCT)
        return inbound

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
    ) -> Page[Inbound]:
        stmt = select(Inbound)
        if keyword:
            stmt = stmt.join(Inbound.product).where(self._matches(keyword))
        stmt = self._in_period(
            stmt, Inbound.inbound_date, start_date, end_date
        )
        return self._page(stmt, page, size)

    def daily_totals(
        self, start_date: dt.date, end_date: dt.date
    ) -> list[DailyTotal]:
        day = func.date(Inbound.inbound_date)
        stmt = (
            select(
                day,
                Inbound.product_id,
                Seller.id,
                Seller.name,
                func.sum(Inbound.inbound_qty),
            )
            .join(Inbound.seller)
            .group_by(day, Inbound.product_id, Seller.id, Seller.name)
            .order_by(day)
        )
        stmt = self._in_period(
            stmt, Inbound.inbound_date, start_date, end_date
        )
        return [
            DailyTotal(
                date=to_date(date),
                product_id=product_id,
                qty=int(qty),
                partner_id=seller_id,
                partner_name=seller_name,
            )
            for date, product_id, seller_id, seller_name, qty in (
                self.session.execute(stmt)
            )
        ]
