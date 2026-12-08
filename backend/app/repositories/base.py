import datetime as dt
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Generic, TypeVar

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.db import Base
from app.enums import LogTarget, LogType, OutboundType
from app.models import UserLog

T= TypeVar("T", bound=Base)
M = TypeVar("M", bound= Base)

MAX_PAGE_SIZE = 100


class NotFoundError(LookupError, ValueError):
    pass


@dataclass
class DailyTotal:
    date: dt.date
    product_id: int
    qty: int
    partner_id: int | None = None
    partner_name: str | None = None
    type: OutboundType | None = None


def to_date(value: dt.date | str) -> dt.date:
    if isinstance(value, dt.datetime):
        return value.date()
    if isinstance(value, dt.date):
        return value
    return dt.date.fromisoformat(value)

@dataclass
class Page(Generic[T]):
    items:"list[T]"
    total:int
    page: int
    size: int

class BaseRepository(Generic[T]):
    model:type[T]
    log_target: LogTarget | None = None

    def __init__(self, session: Session, user_id: int|None=None)->None:
        self.session = session
        self.user_id = user_id

    def get(self,id:int)-> T | None:
        return self.session.get(self.model, id)

    def list (self) -> "list[T]":
        return list(
            self.session.scalars(select(self.model).order_by(self.model.id))
        )

    def page(self, page: int =1, size:int=20)->Page[T]:
        return self._page(select(self.model), page, size)

    def _page(self, stmt: Select, page: int, size: int)-> Page[T]:
        if page <1:
            raise ValueError("숫자확인해주세욤")
        if not 1 <= size <= MAX_PAGE_SIZE:
            raise ValueError(f"size는 1~{MAX_PAGE_SIZE}")
        total = self.session.scalar(
            select(func.count()).select_from(stmt.subquery()))
        rows = self.session.scalars(
            stmt.order_by(self.model.id.desc())
            .limit(size)
            .offset((page-1)*size)
        )
        return Page(items = list(rows), total=total or 0, page=page,size = size)

    def _in_period(
        self,
        stmt: Select,
        column,
        start: dt.date | None,
        end: dt.date | None,
    ) -> Select:
        if start is not None:
            first = dt.datetime.combine(start, dt.time.min)
            stmt = stmt.where(column >= first)
        if end is not None:
            next_day = end + dt.timedelta(days=1)
            after = dt.datetime.combine(next_day, dt.time.min)
            stmt = stmt.where(column < after)
        return stmt

    def add(self, obj:T)->T:
        with self._transaction():
            self.session.add(obj)
            self.session.flush()
            self._log(LogType.ADD)
        return obj
    
    def update(self, obj: T)-> T:
        with self._transaction():
            obj = self.session.merge(obj)
            self.session.flush()
            self._log(LogType.UPDATE)
        return obj
    def delete(self, id:int)-> None:
        with self._transaction():
            obj = self._get_or_raise(self.model, id)
            self.session.delete(obj)
            self._log(LogType.DELETE)


    @contextmanager
    def _transaction(self)-> Iterator[None]:
        try:
            yield
            self.session.commit()
        except Exception:
            self.session.rollback()
            raise
    def _get_or_raise(self, model: type[M], id: int, lock: bool = False) -> M:
        obj = self.session.get(
            model, id, with_for_update=True if lock else None
        )
        if obj is None:
            raise NotFoundError(
                f"{model.__tablename__} {id}번을 찾을 수 없습니다."
            )
        return obj

    def _log(
        self,
        type: LogType,
        target: LogTarget | None = None,
        user_id: int | None = None,
    ) -> None:
        who = user_id if user_id is not None else self.user_id
        what = target or self.log_target
        if who is None or what is None:
            return
        self.session.add(
            UserLog(
                user_id=who,
                target=what,
                type=type,
                created_at=dt.datetime.now(),
            )
        )