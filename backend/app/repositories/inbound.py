from sqlalchemy import or_, select
from app.enums import LogTarget, LogType
from app.models import Inbound, Product, Seller
from app.repositories.base import BaseRepository
from app.repositories.inputs import InboundCreate, to_datetime

class InboundRepository(BaseRepository[Inbound]):
    model = Inbound
    log_target = LogTarget.INBOUND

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

    def search(self, keyword: str) -> list[Inbound]:
        pattern = f"%{keyword}%"
        stmt = (
            select(Inbound)
            .join(Inbound.product)
            .where(or_(
                    Product.name.like(pattern),
                    Product.product_code.like(pattern),))
            .order_by(Inbound.inbound_date.desc(), Inbound.id.desc()))
        return list(self.session.scalars(stmt))