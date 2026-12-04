from fastapi import APIRouter, Depends, File, Form

from backend.app.routers.product import ProductResponse

# 주문
router = APIRouter(prefix="/order", tags=["Order"])

# 응답스키마
class OrderResponse(BaseResponse):
    id: int
    date: datetime = Field(validation_alias="order_date")
    buyer: BuyerResponse | None = None
    orderDetails: list[OrderDetailResponse] = Field(
        default=[], validation_alias="items" 
    )
    state: str


class OrderDetailResponse(BaseResponse)
    product: ProductResponse
    orderQty: int = Field(validation_alias="order_qty")
    state: str