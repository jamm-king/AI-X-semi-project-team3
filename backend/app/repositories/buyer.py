import datetime as dt

from sqlalchemy import func, or_, select
from app.enums import LogTarget
from app.models import Buyer, Order
from app.repositories.base import BaseRepository, Page


class BuyerRepository(BaseRepository[Buyer]):
    model = Buyer
    log_target = LogTarget.BUYER

    def find_by_name(self, name: str) -> Buyer | None:
        return self.session.scalar(select(Buyer).where(Buyer.name == name))

    @staticmethod
    def _matches(keyword: str):
        pattern = f"%{keyword}%"
        return or_(
            Buyer.name.like(pattern),
            Buyer.manager.like(pattern),
        )

    def page_search(
        self,
        keyword: str | None = None,
        start_date: dt.date | None = None,
        end_date: dt.date | None = None,
        page: int = 1,
        size: int = 20,
    ) -> Page[Buyer]:
        stmt = select(Buyer)
        if keyword:
            stmt = stmt.where(self._matches(keyword))
        stmt = self._in_period(
            stmt, Buyer.created_at, start_date, end_date
        )
        return self._page(stmt, page, size)

    def delete(self, id: int) -> None:
        buyer = self._get_or_raise(Buyer, id)
        used = self.session.scalar(
            select(func.count()).select_from(Order).where(Order.buyer_id == id)
        )
        if used:
            raise ValueError(
                f"'{buyer.name}' 판매처는 주문 기록이 있어 삭제할 수 없습니다."
            )
        super().delete(id)
