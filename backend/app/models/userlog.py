import datetime as dt
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, enum_column
from app.enums import LogTarget, LogType

if TYPE_CHECKING:
    from app.models.user import User


class UserLog(Base):
    __tablename__ = "userlog"

    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), nullable=False)
    target: Mapped[LogTarget] = mapped_column(
        enum_column(LogTarget), nullable=False
    )
    type: Mapped[LogType] = mapped_column(enum_column(LogType), nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, nullable=False, default=dt.datetime.now
    )

    user: Mapped["User"] = relationship(back_populates="logs")