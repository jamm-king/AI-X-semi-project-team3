from sqlalchemy.orm import Session
from app.images import ImageStorageError, ImageUploader
from app.repositories import ProductRepository
from app.models import Product

class ProductImageService:
    def __init__(self,session: Session, user_id: int |None, uploader: ImageUploader)->None:
        self.products = ProductRepository(session, user_id)
        self.uploader = uploader

    def create(self, product: Product, data: bytes|None=None):
        if not data: 
            return self.products.add(product)
        key = self.uploader.upload(data)
        product.image = key
        try:
            return self.products.add(product)
        except Exception:
            self._discard(key)
            raise

    def replace(self, product_id, data: bytes)-> Product:
        current = self.products.get(product_id)
        if current is None:
            raise LookupError(f"product{product_id}번 찾기 실패")
        old_key = current.image
        key = self.uploader.upload(data)
        try:
            product = self.products.set_image(product_id, key)
        except Exception:
            self._discard(key)
            raise
        if old_key:
            self._discard(old_key)
        return product

    def image_url(self, product:Product)-> str|None:
        return self.uploader.url(product.image) if product.image else None

    def _discard(self, key: str) -> None:
        try:
            self.uploader.delete(key)
        except ImageStorageError:
            pass