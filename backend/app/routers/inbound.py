from datetime import date as Date, datetime

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.routers.deps import InboundRepoDep
from app.routers.product import ProductResponse
from app.routers.seller import SellerResponse
from app.schemas import ApiResponse, BaseResponse, PageResponse, slice_page, filter_by_date 

router = APIRouter(prefix="/inbound", tags=["Inbound"])


class InboundCreate(BaseModel):
    date: Date | datetime = Field(..., description="입고 일자")
    productId: int = Field(..., description="상품 ID")
    qty: int = Field(..., gt=0, description="입고 수량 (1개 이상)")
    sellerId: int = Field(..., description="매입처 ID")


class InboundUpdate(InboundCreate):
    id: int = Field(..., description="수정할 입고 ID")


class InboundResponse(BaseResponse):
    id: int
    date: datetime = Field(validation_alias="inbound_date")
    product: ProductResponse
    seller: SellerResponse | None = None
    qty: int = Field(validation_alias="inbound_qty")


# 입고 등록 (POST /inbound)
@router.post("", response_model=ApiResponse[InboundResponse])
def create_inbound(inbound_data: InboundCreate, repo: InboundRepoDep):
    try:
        new_inbound = repo.register(data=inbound_data)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=new_inbound,
    )


# 입고목록 전체조회 (GET /inbound)
# 검색어 조회 (GET /inbound?keyword=검색어)
# @router.get("", response_model=ApiResponse[list[InboundResponse]])
# def get_inbounds(
#     repo: InboundRepoDep,
#     keyword: str | None = Query(
#         default=None, description="상품명 또는 상품코드 검색"
#     ),
# ):
#     inbounds = repo.search(kw) if keyword and (kw := keyword.strip()) else repo.list()
#     return ApiResponse(
#         code=200,
#         data=inbounds,
#     )

# 입고 목록 전체 조회 및 검색어 페이징 (GET /inbound?page=페이지번호&size=페이지당개수&keyword=검색어)
@router.get("", response_model=ApiResponse[PageResponse[InboundResponse]])
def get_inbounds(
    repo: InboundRepoDep,
    keyword: str | None = Query(
        default=None, description="상품명 또는 상품코드 검색 (선택)"
    ),
    startDate: date | None = Query(default=None, description="조회 시작일 (YYYY-MM-DD)"),
    endDate: date | None = Query(default=None, description="조회 종료일 (YYYY-MM-DD)"),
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
    
# 입고(단건) 조회 (GET /inbound/{inboundId})
@router.get("/{inboundId}", response_model=ApiResponse[InboundResponse])
def get_inbound(inboundId: int, repo: InboundRepoDep):
    inbound = repo.get(inboundId)
    if not inbound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="입고 내역을 찾을 수 없습니다.",
        )

    return ApiResponse(
        code=200,
        data=inbound,
    )


# 입고 수정 (PUT /inbound)
@router.put("", response_model=ApiResponse[InboundResponse])
def update_inbound(inbound_data: InboundUpdate, repo: InboundRepoDep):
    if not repo.get(inbound_data.id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="수정할 입고 내역을 찾을 수 없습니다.",
        )
    try:
        updated_inbound = repo.change(inbound_id=inbound_data.id, data=inbound_data)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    return ApiResponse(
        code=200,
        data=updated_inbound,
    )


# 입고 삭제 (DELETE /inbound/{inboundId})
@router.delete("/{inboundId}", response_model=ApiResponse[None])
def delete_inbound(inboundId: int, repo: InboundRepoDep):
    if not repo.get(inboundId):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="삭제할 입고 내역을 찾을 수 없습니다.",
        )

    try:
        repo.remove(inboundId)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    return ApiResponse(
        code=200,
        data=None,
    )
