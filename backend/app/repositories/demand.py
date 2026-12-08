import datetime as dt

from sqlalchemy import select
from app.enums import LogTarget, LogType
from app.models import Demand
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
        self, start_date: dt.date, end_date: dt.date
    ) -> list[Demand]:
        stmt = select(Demand).order_by(Demand.date, Demand.product_id)
        stmt = self._in_period(stmt, Demand.date, start_date, end_date)
        return list(self.session.scalars(stmt))
