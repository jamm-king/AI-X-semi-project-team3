import datetime as dt
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

if TYPE_CHECKING:
    from app.models.inbound import Inbound

class Seller(Base):
    __tablename__= "seller"

    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    manager: Mapped[str|None] = mapped_column(String(100))
    email: Mapped[str | None] = mapped_column(String(100))
    phone: Mapped[str|None]= mapped_column(String(100))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, nullable=False, default= dt.datetime.now)

    inbounds: Mapped[list["Inbound"]] = relationship(back_populates="seller")