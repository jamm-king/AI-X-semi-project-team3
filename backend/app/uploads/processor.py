import datetime as dt
import hashlib
from io import BytesIO
from typing import BinaryIO

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.enums import LogTarget, LogType, OrderState, OutboundType, UploadKind
from app.models import (
    Buyer,
    Inbound,
    Order,
    OrderProduct,
    Outbound,
    Product,
    Seller,
    Upload,
    UserLog,
)
from app.images import ImageError, ImageUploader
from app.repositories import ProductRepository
from app.services import ProductImageService
from app.uploads.image_reader import ExcelImageReader
from app.uploads.reader import ExcelReader
from app.uploads.results import RowError, UploadResult, UploadRow


def to_date(value) -> dt.date:
    if isinstance(value, dt.datetime):
        return value.date()
    if isinstance(value, dt.date):
        return value
    return dt.date.fromisoformat(str(value).strip()[:10])


def to_int(value) -> int:
    if value in (None, ""):
        return 0
    number = float(value)
    if number != int(number) or number < 0:
        raise ValueError
    return int(number)


def to_text(value) -> str | None:
    text = str(value).strip() if value is not None else ""
    return text or None


def with_brand(name: str, brand: str | None) -> str:
    if not brand or name.upper().startswith(brand.upper()):
        return name
    return f"{brand} {name}"


def at_midnight(day: dt.date) -> dt.datetime:
    return dt.datetime.combine(day, dt.time())


class FileProcessor:
    def __init__(
        self,
        session: Session,
        user_id: int,
        uploader: ImageUploader | None = None,
    ) -> None:
        self.session = session
        self.user_id = user_id
        self.images = ProductImageService(
            ProductRepository(session, user_id), uploader
        )

    def run(self, file: BinaryIO, file_name: str) -> UploadResult:
        data = file.read()
        file_hash = self._new_file_hash(data)
        raw = ExcelReader().read(BytesIO(data))
        rows, errors = self.validate(raw)
        if not rows:
            return UploadResult(total_rows=len(raw), errors=errors)
        try:
            result = self.save(rows)
            result.total_rows = len(raw)
            result.errors = errors
            self._record(file_name, file_hash, UploadKind.TRANSACTIONS)
            self.session.commit()
        except Exception:
            self.session.rollback()
            raise
        return result

    def load_images(self, file: BinaryIO, file_name: str) -> UploadResult:
        data = file.read()
        file_hash = self._new_file_hash(data)
        rows = ExcelImageReader().read(BytesIO(data))
        if not rows:
            raise ValueError("상품명 옆에 사진이 있는 행이 없습니다. 사진이 상품명과 같은 행에 있는지 확인해 주세요.")
        result = UploadResult(total_rows=len(rows))
        for row in rows:
            product = self._find_product(row.product_name)
            if product is None:
                result.errors.append(
                    RowError(row.row_no, f"'{row.product_name}' 상품이 DB 에 없습니다.")
                )
            elif product.image:
                result.errors.append(
                    RowError(row.row_no, f"'{product.name}' 은 이미 사진이 있어 건너뜁니다.")
                )
            else:
                try:
                    self.images.replace(product.id, row.data)
                    result.new_images += 1
                except ImageError as e:
                    result.errors.append(RowError(row.row_no, str(e)))
        if not result.new_images:
            return result
        try:
            self._record(file_name, file_hash, UploadKind.PRODUCT_IMAGES)
            self.session.commit()
        except Exception:
            self.session.rollback()
            raise
        return result

    def _new_file_hash(self, data: bytes) -> str:
        file_hash = hashlib.sha256(data).hexdigest()
        if self.session.scalar(select(Upload).where(Upload.file_hash == file_hash)):
            raise ValueError("이미 올린 파일입니다.")
        return file_hash

    def _record(self, file_name: str, file_hash: str, kind: UploadKind) -> None:
        self.session.add(
            Upload(
                file_name=file_name,
                file_hash=file_hash,
                kind=kind,
                user_id=self.user_id,
            )
        )
        self.session.add(
            UserLog(
                user_id=self.user_id,
                target=LogTarget.UPLOAD,
                type=LogType.ADD,
                created_at=dt.datetime.now(),
            )
        )

    def _find_product(self, name: str) -> Product | None:
        product = self.session.scalar(select(Product).where(Product.name == name))
        if product is None:
            product = self.session.scalar(
                select(Product).where(Product.name.like(f"% {name}"))
            )
        return product

    def validate(self, rows: list[dict]) -> tuple[list[UploadRow], list[RowError]]:
        good, errors = [], []
        for raw in rows:
            row_no = raw["row_no"]
            try:
                date = to_date(raw["일자"])
                inbound_qty = to_int(raw["입고수량"])
                order_qty = to_int(raw["상품판매주문수량"])
                sales_qty = to_int(raw["출고수량"])
                stock = None if raw["창고_기말재고"] is None else to_int(raw["창고_기말재고"])
            except (ValueError, TypeError):
                errors.append(RowError(row_no, "일자나 수량 형식이 잘못됐습니다."))
                continue
            buyer = to_text(raw["판매처"])
            code = to_text(raw["상품코드"])
            name = to_text(raw["상품명"])
            if not (buyer and code and name):
                errors.append(RowError(row_no, "판매처 · 상품코드 · 상품명은 꼭 있어야 합니다."))
                continue
            if sales_qty > order_qty:
                errors.append(RowError(row_no, "출고수량이 판매주문수량보다 많습니다."))
                continue
            brand = to_text(raw["브랜드"])
            good.append(
                UploadRow(
                    row_no=row_no,
                    date=date,
                    buyer_name=buyer,
                    product_code=code,
                    product_name=with_brand(name, brand),
                    category=to_text(raw["카테고리"]),
                    brand=brand,
                    inbound_qty=inbound_qty,
                    order_qty=order_qty,
                    sales_qty=sales_qty,
                    stock=stock,
                )
            )
        return good, errors

    def save(self, rows: list[UploadRow]) -> UploadResult:
        result = UploadResult()
        next_id = self._id_counter()
        products = self._products(rows, result)
        sellers = self._by_name(Seller, {self._seller_name(r) for r in rows if r.inbound_qty}, result)
        buyers = self._by_name(Buyer, {r.buyer_name for r in rows}, result)

        inbounds: dict[tuple, UploadRow] = {}
        for r in rows:
            if r.inbound_qty:
                inbounds.setdefault((r.product_code, r.date), r)
        for (code, day), r in inbounds.items():
            self.session.add(
                Inbound(
                    id=next_id(Inbound),
                    inbound_qty=r.inbound_qty,
                    inbound_date=at_midnight(day),
                    seller=sellers[self._seller_name(r)],
                    product=products[code],
                )
            )
            result.inbounds += 1

        orders: dict[tuple, dict[str, list[UploadRow]]] = {}
        for r in rows:
            if r.order_qty:
                key = (r.buyer_name, r.date)
                orders.setdefault(key, {}).setdefault(r.product_code, []).append(r)
        for (buyer_name, day), lines in orders.items():
            order = Order(
                id=next_id(Order),
                order_date=at_midnight(day),
                state=OrderState.RECEIVED,
                buyer=buyers[buyer_name],
            )
            for code, same in lines.items():
                item = OrderProduct(
                    id=next_id(OrderProduct),
                    product=products[code],
                    order_qty=sum(r.order_qty for r in same),
                    state=OrderState.RECEIVED,
                )
                sales_qty = sum(r.sales_qty for r in same)
                if sales_qty:
                    item.outbound = Outbound(
                        id=next_id(Outbound),
                        outbound_qty=sales_qty,
                        outbound_date=at_midnight(day),
                        type=OutboundType.SALE,
                        product=products[code],
                    )
                    result.outbounds += 1
                item.update_state()
                order.items.append(item)
                result.order_products += 1
            order.update_state()
            self.session.add(order)
            result.orders += 1

        latest: dict[str, tuple] = {}
        for r in rows:
            if r.stock is not None and (r.product_code not in latest or r.date >= latest[r.product_code][0]):
                latest[r.product_code] = (r.date, r.stock)
        for code, (_, stock) in latest.items():
            products[code].product_qty = stock
        self.session.flush()
        return result

    def _id_counter(self):
        last = {
            model: self.session.scalar(select(func.max(model.id))) or 0
            for model in (Inbound, Order, OrderProduct, Outbound)
        }

        def next_id(model) -> int:
            last[model] += 1
            return last[model]

        return next_id

    @staticmethod
    def _seller_name(row: UploadRow) -> str:
        return f"브랜드사_{row.brand}" if row.brand else "미지정 매입처"

    def _products(self, rows: list[UploadRow], result: UploadResult) -> dict:
        found = {}
        for r in rows:
            if r.product_code in found:
                continue
            product = self.session.scalar(
                select(Product).where(Product.product_code == r.product_code)
            )
            if product is None:
                product = Product(
                    product_code=r.product_code,
                    name=r.product_name,
                    category=r.category,
                    product_qty=0,
                )
                self.session.add(product)
                result.new_products += 1
            found[r.product_code] = product
        return found

    def _by_name(self, model, names: set, result: UploadResult) -> dict:
        found = {}
        for name in names:
            obj = self.session.scalar(select(model).where(model.name == name))
            if obj is None:
                obj = model(name=name)
                self.session.add(obj)
                if model is Seller:
                    result.new_sellers += 1
                else:
                    result.new_buyers += 1
            found[name] = obj
        return found
