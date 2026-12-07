from datetime import date as Date, datetime

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.routers.deps import OutboundRepoDep
from app.routers.product import ProductResponse
from app.routers.order import OrderResponse
from app.routers.buyer import BuyerResponse
from app.schemas import ApiResponse, BaseResponse, PageResponse, slice_page

router = APIRouter(prefix="/outbound", tags=["Outbound"])


class OutboundCreate(BaseModel):
    date: Date | datetime = Field(..., description="출고 일자")
    productId: int | None = Field(default=None, description="상품 ID")
    qty: int | None = Field(default=None, gt=0, description="출고 수량 (1개 이상)")
    type: str = Field(
        default="OTHER",
        description="출고 구분 (SALE: 주문출고 / OTHER: 기타출고)",
    )
    order: OrderResponse | None = Field(default=None, description="주문 정보 객체")
    
class OutboundUpdate(OutboundCreate):
    id: int = Field(..., description="수정할 출고 ID")


class OutboundResponse(BaseResponse):
    id: int
    date: datetime = Field(validation_alias="outbound_date")
    type: str 
    product: ProductResponse
    buyer: BuyerResponse | None = None
    qty: int = Field(validation_alias="outbound_qty")


# 출고 등록 (POST /outbound)
@router.post("", response_model=ApiResponse[OutboundResponse | list[OutboundResponse]])
def create_outbound(outbound_data: OutboundCreate, repo: OutboundRepoDep):
    try:
        # 주문 출고인 경우
        if outbound_data.type.upper() == "SALE":
            if not outbound_data.order:
                raise ValueError("주문 출고 시 order 정보가 필요합니다.")
            new_outbound = repo.ship_order(order_id=outbound_data.order.id)

        # 기타 출고인 경우
        else:
            if not outbound_data.productId or not outbound_data.qty:
                raise ValueError("기타 출고 시 productId와 qty가 필요합니다.")
            new_outbound = repo.register_other(data=outbound_data)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=new_outbound,
    )


# 출고목록 전체조회 (GET /outbound)
# 검색어 조회 (GET /outbound?keyword=검색어)
@router.get("", response_model=ApiResponse[list[OutboundResponse]])
def get_outbounds(
    repo: OutboundRepoDep,
    keyword: str | None = Query(
        default=None, description="상품명 또는 상품코드 검색"
    ),
):
    outbounds = repo.search(kw) if keyword and (kw := keyword.strip()) else repo.list()
    return ApiResponse(
        code=200,
        data=outbounds,
    )
# 출고 목록 전체 조회 및 검색어 페이징 (GET /outbound?page=페이지번호&size=페이지당개수&keyword=검색어)
@router.get("", response_model=ApiResponse[PageResponse[OutboundResponse]])
def get_outbounds(
    repo: OutboundRepoDep,
    keyword: str | None = Query(
        default=None, description="상품명 또는 상품코드 검색"
    ),
    page: int = Query(default=1, ge=1, description="페이지 번호 (1부터 시작)"),
    size: int = Query(default=10, ge=1, le=100, description="한 페이지당 개수 (1~100)"),
):
    if keyword and (kw := keyword.strip()):
        page_data = slice_page(repo.search(kw), page, size)
    else:
        page_data = repo.page(page=page, size=size)

    return ApiResponse(
        code=200,
        data=page_data,
    )
    
# 출고(단건) 조회 (GET /outbound/{outboundId})
@router.get("/{outboundId}", response_model=ApiResponse[OutboundResponse])
def get_outbound(outboundId: int, repo: OutboundRepoDep):
    outbound = repo.get(outboundId)
    if not outbound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="출고 내역을 찾을 수 없습니다.",
        )

    return ApiResponse(
        code=200,
        data=outbound,
    )


# 출고 수정 (PUT /outbound)
@router.put("", response_model=ApiResponse[OutboundResponse])
def update_outbound(outbound_data: OutboundUpdate, repo: OutboundRepoDep):
    if not repo.get(outbound_data.id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="수정할 출고 내역을 찾을 수 없습니다.",
        )
    try:
        updated_outbound = repo.change(outbound_id=outbound_data.id, data=outbound_data)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    return ApiResponse(
        code=200,
        data=updated_outbound,
    )


# 출고 삭제 (DELETE /outbound/{outboundId})
@router.delete("/{outboundId}", response_model=ApiResponse[None])
def delete_outbound(outboundId: int, repo: OutboundRepoDep):
    if not repo.get(outboundId):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="삭제할 출고 내역을 찾을 수 없습니다.",
        )

    try:
        repo.remove(outboundId)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    return ApiResponse(
        code=200,
        data=None,
    )
