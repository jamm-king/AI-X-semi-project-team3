import datetime as dt

from sqlalchemy import select
from app.enums import LogTarget, LogType
from app.models import Demand, Product
from app.repositories.base import BaseRepository

class DemandRepository(BaseRepository[Demand]):
    model = Demand
    log_target =  LogTarget.DEMAND
    def list_by_product(self, product_id: int)-> list[Demand]:
        stmt=(select(Demand).where(Demand.product_id==product_id).order_by(Demand.date))

        return list(self.session.scalars(stmt))
    def save_all(self, rows: list[Demand]) -> None:
        with self._transaction():
            self.session.add_all(rows)
            self.session.flush()
            for _ in rows:
                self._log(LogType.ADD)

    def list_in_period(
        self,
        start_date: dt.date | None,
        end_date: dt.date | None,
        *,
        product_ids: set[int] | None = None,
    ) -> list[Demand]:
        stmt = select(Demand).order_by(Demand.date, Demand.product_id, Demand.id)
        if product_ids is not None:
            stmt = stmt.where(Demand.product_id.in_(product_ids))
        stmt = self._in_period(stmt, Demand.date, start_date, end_date)
        return list(self.session.scalars(stmt))

    def save_if_absent(self, demand: Demand) -> Demand:
        with self._transaction():
            self._get_or_raise(Product, demand.product_id, lock=True)
            stmt = (
                select(Demand)
                .where(Demand.product_id == demand.product_id, Demand.date == demand.date)
                .order_by(Demand.id)
                .limit(1)
                .with_for_update()
            )
            saved = self.session.scalar(stmt)
            if saved is not None:
                return saved
            self.session.add(demand)
            self.session.flush()
            self._log(LogType.ADD)
        return demand
