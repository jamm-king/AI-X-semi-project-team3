import datetime as dt
from sqlalchemy import func, or_, select
from app.enums import LogTarget, LogType
from app.models import Demand, Inbound, OrderProduct, Outbound, Product
from app.repositories.base import BaseRepository, Page

RECORDS = ((Inbound, "입고"), (Outbound, "출고"), (OrderProduct, "주문"), (Demand, "수요 예측"))

class ProductRepository(BaseRepository[Product]):
    model = Product
    log_target = LogTarget.PRODUCT

    def find_by_code(self,code:str)-> Product|None:
        return self.session.scalar(
            select(Product).where(Product.product_code == code)
        )

    def find_by_name(self, name: str) -> Product | None:
        return self.session.scalar(
            select(Product).where(Product.name == name)
        )

    def _check_unique(self, obj: Product) -> None:
        with self.session.no_autoflush:
            for value, label, find in (
                (obj.product_code, "상품코드", self.find_by_code),
                (obj.name, "상품명", self.find_by_name),
            ):
                found = find(value) if value else None
                if found is not None and found.id != obj.id:
                    raise ValueError(f"이미 있는 {label}입니다: {value}")

    def search(self, keyword: str) -> list[Product]:
        stmt = select(Product).where(self._matches(keyword))
        return list(self.session.scalars(stmt.order_by(Product.id)))

    def page(
        self, page: int = 1, size: int = 20, keyword: str | None = None
    ) -> Page[Product]:
        stmt = select(Product)
        if keyword:
            stmt = stmt.where(self._matches(keyword))
        return self._page(stmt, page, size)

    @staticmethod
    def _matches(keyword: str):
        pattern = f"%{keyword}%"
        return or_(
            Product.name.like(pattern),
            Product.product_code.like(pattern),
            Product.category.like(pattern),
        )

    def next_code(self) -> str:
        last_id = self.session.scalar(select(func.max(Product.id))) or 0
        return f"AUTO-{last_id + 1:06d}"

    def set_image(self, product_id: int, key: str | None) -> Product:
        with self._transaction():
            product = self._get_or_raise(Product, product_id, lock=True)
            product.image = key
            self.session.flush()
            self._log(LogType.UPDATE)
        return product

    def add(self, obj: Product) -> Product:
        if not obj.product_code:
            obj.product_code = self.next_code()
        self._check_unique(obj)
        return super().add(obj)

    def update(self, obj: Product) -> Product:
        self._check_unique(obj)
        return super().update(obj)

    def delete(self, id: int) -> None:
        product = self._get_or_raise(Product, id)
        used = [
            name
            for model, name in RECORDS
            if self.session.scalar(
                select(func.count()).select_from(model).where(model.product_id == id)
            )
        ]
        if used:
            raise ValueError(
                f"'{product.name}' 상품은 {' · '.join(used)} 기록이 있어 삭제할 수 없습니다."
            )
        super().delete(id)

    def page_search(
        self,
        keyword: str | None = None,
        start_date: dt.date | None = None,
        end_date: dt.date | None = None,
        page: int = 1,
        size: int = 20,
    ) -> Page[Product]:
        stmt = select(Product)
        if keyword:
            stmt = stmt.where(self._matches(keyword))
        stmt = self._in_period(
            stmt, Product.created_at, start_date, end_date
        )
        return self._page(stmt, page, size)
