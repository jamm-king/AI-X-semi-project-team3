from sqlalchemy import select
from app.enums import LogTarget
from app.models import Buyer
from app.repositories.base import BaseRepository


class BuyerRepository(BaseRepository[Buyer]):
    model = Buyer
    log_target = LogTarget.BUYER

    def find_by_name(self, name: str) -> Buyer | None:
        return self.session.scalar(select(Buyer).where(Buyer.name == name))