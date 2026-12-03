import datetime as dt
from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column
from app.db import Base, enum_column
from app.enums import UploadKind

class Upload(Base):
    __tablename__ = "upload"
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_hash: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False
    )
    kind: Mapped[UploadKind] = mapped_column(
        enum_column(UploadKind), nullable=False
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime,
                                                    nullable=False,
                                                    default=dt.datetime.now)