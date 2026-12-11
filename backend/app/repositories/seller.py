import datetime as dt

from sqlalchemy import func, or_, select
from app.enums import LogTarget
from app.models import Inbound, Seller
from app.repositories.base import BaseRepository, Page

class SellerRepository(BaseRepository[Seller]):
    model = Seller
    log_target = LogTarget.SELLER

    def find_by_name(self, name:str)-> Seller | None:
              return self.session.scalar(select(Seller).where(Seller.name == name))

    @staticmethod
    def _matches(keyword: str):
        pattern = f"%{keyword}%"
        return or_(
            Seller.name.like(pattern),
            Seller.manager.like(pattern),
        )

    def page_search(
        self,
        keyword: str | None = None,
        start_date: dt.date | None = None,
        end_date: dt.date | None = None,
        page: int = 1,
        size: int = 20,
    ) -> Page[Seller]:
        stmt = select(Seller)
        if keyword:
            stmt = stmt.where(self._matches(keyword))
        stmt = self._in_period(
            stmt, Seller.created_at, start_date, end_date
        )
        return self._page(stmt, page, size)

    def delete(self, id: int) -> None:
        seller = self._get_or_raise(Seller, id)
        used = self.session.scalar(
            select(func.count())
            .select_from(Inbound)
            .where(Inbound.seller_id == id)
        )
        if used:
            raise ValueError(
                f"'{seller.name}' 매입처는 입고 기록이 있어 삭제할 수 없습니다."
            )
        super().delete(id)
