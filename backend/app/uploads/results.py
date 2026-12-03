import datetime as dt
from dataclasses import dataclass, field


@dataclass
class UploadRow:
    row_no: int
    date: dt.date
    buyer_name: str
    product_code: str
    product_name: str
    category: str | None
    brand: str | None
    inbound_qty: int
    order_qty: int
    sales_qty: int
    stock: int | None


@dataclass
class RowError:
    row_no: int
    message: str


@dataclass
class UploadResult:
    total_rows: int = 0
    inbounds: int = 0
    orders: int = 0
    order_products: int = 0
    outbounds: int = 0
    new_products: int = 0
    new_sellers: int = 0
    new_buyers: int = 0
    new_images: int = 0
    errors: list[RowError] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "totalRows": self.total_rows,
            "savedRows": self.total_rows - len(self.errors),
            "inbounds": self.inbounds,
            "orders": self.orders,
            "orderProducts": self.order_products,
            "outbounds": self.outbounds,
            "newProducts": self.new_products,
            "newSellers": self.new_sellers,
            "newBuyers": self.new_buyers,
            "newImages": self.new_images,
            "errors": [
                {"rowNo": e.row_no, "message": e.message} for e in self.errors
            ],
        }
