from sqlalchemy import select
from app.enums import LogTarget
from app.models import Seller
from app.repositories.base import BaseRepository 

class SellerRepository(BaseRepository[Seller]):
    model = Seller
    log_target = LogTarget.SELLER

    def find_by_name(self, name:str)-> Seller | None:
              return self.session.scalar(select(Seller).where(Seller.name == name))
    