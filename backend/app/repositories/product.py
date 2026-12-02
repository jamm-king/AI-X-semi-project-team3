from sqlalchemy import func, or_, select
from app.enums import LogTarget, LogType
from app.models import Product
from app.repositories.base import BaseRepository, Page

class ProductRepository(BaseRepository[Product]):
    modle = Product
    log_target = LogTarget.PRODUCT

    def find_by_code(self,code:str)-> Product|None:
        return self.session.scalar(
            select(Product).where(Product.product_code == code)
        )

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
        return super().add(obj)