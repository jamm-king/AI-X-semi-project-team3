import datetime as dt
from typing import TYPE_CHECKING
from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

if TYPE_CHECKING:
    from app.models.order import Order

class Buyer(Base):
    __tablename__ = "buyer"

    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    manager: Mapped[str|None]= mapped_column(String(100))
    email:Mapped[str|None]= mapped_column(String(100))
    phone: Mapped[str|None]=mapped_column(String(100))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, nullable=False,default=dt.datetime.now)

    orders:Mapped[list["Order"]]=relationship(back_populates="buyer")