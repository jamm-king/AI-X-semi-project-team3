from datetime import date as Date, datetime

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.enums import OrderState
from app.routers.buyer import BuyerResponse
from app.routers.deps import OrderRepoDep
from app.routers.product import ProductResponse
from app.schemas import ApiResponse, BaseResponse, PageResponse, slice_page, filter_by_date

# 주문
router = APIRouter(prefix="/order", tags=["Order"])

# 주문상세 입력
class OrderDetailCreate(BaseModel):
    productId : int = Field(..., description="상품 ID")
    qty : int = Field(..., gt=0, description="주문 수량")
 
# 주문입력    
class OrderCreate(BaseModel):
    date: Date | datetime = Field(..., description="주문 일자")
    buyerId: int = Field(..., description="판매처 ID")
    items: list[OrderDetailCreate] = Field( # DB보낼 속성
        ...,
        min_length=1, # 주문 1건 이상(빈주문 안됨)
        validation_alias="orderDetails", # 프론트 받을키
    )
    
# 주문 상세응답
class OrderDetailResponse(BaseResponse):
    product: ProductResponse
    orderQty: int = Field(validation_alias="order_qty")
    state: str

# 주문 최종응답    
class OrderResponse(BaseResponse):
    id: int
    date: datetime = Field(validation_alias="order_date")
    buyer: BuyerResponse | None = None
    orderDetails: list[OrderDetailResponse] = Field( # 프론트 보낼 키이름
        default=[], validation_alias="items" # DB에서 읽어올 속성
    )
    state: str
 
# 주문수정
class OrderUpdate(OrderCreate):
    # 필수 값 (값을 안 넣으면 에러 발생)
    id: int = Field(..., description="수정할 주문 ID")
   
# 주문등록(POST /order)
@router.post("", response_model=ApiResponse[OrderResponse])
def create_order(order_data: OrderCreate, repo: OrderRepoDep):
    try:
        new_order = repo.create(data=order_data)
    # 타입은 맞지만 내용이 처리불가
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e), # DB처리 로직 예외 메세지 나옴(변경시 변경에러)
        )

    return ApiResponse(
        code=200,
        data=new_order,
    )
    
# 상품목록 전체조회 (GET /product), 상태값별 조회 (GET /order?state=상태값)
# 상태값 : 주문접수(RECEIVED), 출고성공(SHIPPED), 출고실패(FAILED), 부부출고(PARTIAL)
# @router.get("", response_model=ApiResponse[list[OrderResponse]])
# def get_orders(
#     repo: OrderRepoDep,
#     state: OrderState | None = Query(default=None, description="주문 상태 필터 (선택)"),
# ):

#     # 상태조건이 없으면 전체 목록 조회, 상태 조건이 있으면 해당 상태만 조회
#     orders = repo.list_by_state(state) if state else repo.list()
        
#     return ApiResponse(
#         code=200,
#         data=orders,
#     )

# 주문 전체 조회 및 상태필터 페이징 (GET /order?page=페이지번호&size=페이지당개수0&state=상태값)
## 상태값 : 주문접수(RECEIVED), 출고성공(SHIPPED), 출고실패(FAILED), 부부출고(PARTIAL)
@router.get("", response_model=ApiResponse[PageResponse[OrderResponse]])
def get_orders(
    repo: OrderRepoDep,
    state: OrderState | None = Query(default=None, description="주문 상태 필터"),
    page: int = Query(default=1, ge=1, description="페이지 번호 (1부터 시작)"),
    size: int = Query(default=10, ge=1, le=100, description="한 페이지당 개수 (1~100)"),
):
    if state:
        page_data = slice_page(repo.list_by_state(state), page, size)
    else:
        page_data = repo.page(page=page, size=size)

    return ApiResponse(
        code=200,
        data=page_data,
    )

    
# 주문(단건) 조회 (GET /order/{orderId})
@router.get("/{orderId}", response_model=ApiResponse[OrderResponse])
def get_order(orderId: int, repo: OrderRepoDep):
    order = repo.get(orderId)
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="주문 내역을 찾을 수 없습니다.",
        )

    return ApiResponse(
        code=200,
        data=order,
    )
    
# 주문 수정 (PUT /order)
@router.put("", response_model=ApiResponse[OrderResponse])
def update_order(order_data: OrderUpdate, repo: OrderRepoDep):
    # 수정할 주문이 실제로 있는지 먼저 확인 (404 처리)
    if not repo.get(order_data.id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="수정할 주문 내역을 찾을 수 없습니다.",
        )

    try:
        updated_order = repo.update(order_id=order_data.id, data=order_data)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=updated_order,
    )
    
# 주문 삭제 (DELETE /order/{orderId})
@router.delete("/{orderId}", response_model=ApiResponse[None])
def delete_order(orderId: int, repo: OrderRepoDep):
    existing_order = repo.get(orderId)
    if not existing_order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="삭제할 주문 내역을 찾을 수 없습니다.",
        )

    repo.delete(orderId)

    return ApiResponse(
        code=200,
        data=None,
    )