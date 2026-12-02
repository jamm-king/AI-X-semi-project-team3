import datetime as dt
from collections.abc import Sequence
from typing import Protocol

class InboundCreate(Protocol):
    date: dt.date | dt.datetime
    productId: int
    qty: int
    sellerId: int


class OrderProductCreate(Protocol):
    productId: int
    qty: int


class OrderCreate(Protocol):
    date: dt.date | dt.datetime
    buyerId: int
    items: Sequence[OrderProductCreate]


class OutboundCreate(Protocol):
    date: dt.date | dt.datetime
    productId: int
    qty: int


class UserCreate(Protocol):
    email: str
    password: str


def to_datetime(value: dt.date | dt.datetime) -> dt.datetime:
    if isinstance(value, dt.datetime):
        return value
    return dt.datetime.combine(value, dt.time())