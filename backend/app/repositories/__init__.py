from app.repositories.base import BaseRepository, Page
from app.repositories.inbound import InboundRepository
from app.repositories.product import ProductRepository
from app.repositories.user import UserRepository

__all__ = [
    "BaseRepository",
    "Page",
    "InboundRepository",
    "ProductRepository",
    "UserRepository",
]