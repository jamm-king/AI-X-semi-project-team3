from enum import Enum

class OrderState(str, Enum):
    RECEIVED = "주문접수"
    SHIPPED = "출고성공"
    FAILED = "출고실패"
    PARTIAL = "부분출고"

class OutboundType(str, Enum):
    SALE = "판매"
    OTHER = "판매 외 출고"

class LogType(str, Enum):
    ADD = "ADD"
    UPDATE = "UPDATE"
    DELETE = "DELETE"

class LogTarget(str, Enum):
    USER = "user"
    PRODUCT = "product"
    SELLER = "seller"
    BUYER = "buyer"
    INBOUND = "inbound"
    ORDER = "order"
    ORDER_PRODUCT = "order_product"
    OUTBOUND = "outbound"
    DEMAND = "demand"
    UPLOAD = "upload"

class UploadKind(str, Enum):
    TRANSACTIONS = "거래내역"
    PRODUCT_IMAGES = "상품이미지"
    