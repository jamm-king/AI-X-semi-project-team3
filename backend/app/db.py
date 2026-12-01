import importlib
import os
from collections.abc import Iterator
from enum import Enum
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import Enum as SAEnum
from sqlalchemy import create_engine
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    Session,
    mapped_column,
    sessionmaker,
)

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


class Base(DeclarativeBase):
    id: Mapped[int] = mapped_column(
        primary_key=True, autoincrement=True, sort_order=-1
    )


def enum_column(enum_cls: type[Enum]) -> SAEnum:
    return SAEnum(
        enum_cls,
        native_enum=False,
        length=50,
        values_callable=lambda members: [member.value for member in members],
        validate_strings=True,
    )


class Database:
    def __init__(self, url: str | None = None, **engine_options) -> None:
        self.url = url or os.getenv("DATABASE_URL")
        if not self.url:
            raise RuntimeError(
                "DATABASE_URL에 주소 넣어주세용"
            )
        self.engine = create_engine(
            self.url, pool_pre_ping=True, **engine_options
        )
        self.session_factory = sessionmaker(
            bind=self.engine, autoflush=False, expire_on_commit=False
        )

    def get_session(self) -> Session:
        return self.session_factory()

    def create_all(self) -> None:
        importlib.import_module("app.models")
        Base.metadata.create_all(self.engine)


@lru_cache
def get_database() -> Database:
    return Database()


def get_db() -> Iterator[Session]:
    session = get_database().get_session()
    try:
        yield session
    finally:
        session.close()