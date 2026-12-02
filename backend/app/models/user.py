import datetime as dt
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

if TYPE_CHECKING:
    from app.models.userlog import UserLog

class User(Base):
    __tablename__ = "user"

    email: Mapped[str] = mapped_column(
        String(100), unique = True, nullable=False
    )
    password: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, nullable=False, default=dt.datetime.now
    )
    logs: Mapped[list["UserLog"]] = relationship(back_populates="user")