lerfrom datetime import date, datetime

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.routers.deps import OutboundRepoDep
from app.routers.product import ProductResponse
from app.routers.buyer import BuyerResponse
from app.schemas import ApiResponse, BaseResponse

router = APIRouter(prefix="/outbound", tags=["Outbound"])


class OutboundCreate(BaseModel):
    date: date | datetime = Field(..., description="출고 일자")
    productId: int = Field(..., description="상품 ID")
    qty: int = Field(..., gt=0, description="출고 수량 (1개 이상)")


class OutboundUpdate(OutboundCreate):
    id: int = Field(..., description="수정할 출고 ID")


class OutboundResponse(BaseResponse):
    id: int
    date: datetime = Field(validation_alias="outbound_date")
    # type: 
    product: ProductResponse
    buyer: BuyerResponse | None = None
    qty: int = Field(validation_alias="outbound_qty")


# 출고 등록 (POST /outbound)
@router.post("", response_model=ApiResponse[OutboundResponse])
def create_outbound(outbound_data: OutboundCreate, repo: OutboundRepoDep):
    try:
        new_outbound = repo.register(data=outbound_data)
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
        default=None, description="상품명 또는 상품코드 검색 (선택)"
    ),
):
    outbounds = repo.search(kw) if keyword and (kw := keyword.strip()) else repo.list()
    return ApiResponse(
        code=200,
        data=outbounds,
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
