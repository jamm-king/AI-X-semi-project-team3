from datetime import date as Date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import AliasChoices, AliasPath, BaseModel, Field

from app.routers.deps import OutboundRepoDep
from app.routers.product import ProductResponse
from app.routers.buyer import BuyerResponse
from app.schemas import ApiResponse, BaseResponse, PageResponse

router = APIRouter(prefix="/outbound", tags=["Outbound"])


class SaleItem(BaseModel):
    productId: int = Field(gt=0, strict=True)
    qty: int = Field(ge=0, strict=True)


class SaleOutboundCreate(BaseModel):
    date: Date | datetime
    type: Literal["SALE"]
    orderId: int = Field(gt=0)
    items: list[SaleItem] = Field(default_factory=list)
    failedProductIds: list[Annotated[int, Field(gt=0, strict=True)]] = Field(default_factory=list)


class OtherOutboundCreate(BaseModel):
    date: Date | datetime
    type: Literal["OTHER"] = "OTHER"
    productId: int = Field(gt=0)
    qty: int = Field(gt=0)


class OutboundUpdate(BaseModel):
    id: int = Field(gt=0)
    date: Date | datetime
    type: Literal["SALE", "OTHER"]
    productId: int = Field(gt=0)
    qty: int = Field(gt=0)


class OutboundResponse(BaseResponse):
    id: int
    date: datetime = Field(validation_alias="outbound_date")
    type: str 
    product: ProductResponse
    buyer: BuyerResponse | None = Field(
        default=None,
        validation_alias=AliasChoices("buyer", AliasPath("item", "order", "buyer")),
    )
    qty: int = Field(validation_alias="outbound_qty")


# 출고 등록 (POST /outbound)
@router.post("", response_model=ApiResponse[OutboundResponse | list[OutboundResponse]])
def create_outbound(outbound_data: SaleOutboundCreate | OtherOutboundCreate, repo: OutboundRepoDep):
    try:
        if isinstance(outbound_data, SaleOutboundCreate):
            quantities = {item.productId: item.qty for item in outbound_data.items}
            failed = set(outbound_data.failedProductIds)
            if len(quantities) != len(outbound_data.items) or len(failed) != len(outbound_data.failedProductIds):
                raise ValueError("같은 상품을 두 번 지정할 수 없습니다.")
            new_outbound = repo.ship_order(
                order_id=outbound_data.orderId,
                date=outbound_data.date,
                quantities=quantities,
                failed_product_ids=failed,
            )
        else:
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

# 출고 목록 전체 조회 및 검색어 페이징 
@router.get("", response_model=ApiResponse[PageResponse[OutboundResponse]])
def get_outbounds(
    repo: OutboundRepoDep,
    keyword: str | None = Query(default=None, description="상품명 또는 상품코드 검색"),
    startDate: Date | None = Query(default=None, description="조회 시작일 (YYYY-MM-DD)"),
    endDate: Date | None = Query(default=None, description="조회 종료일 (YYYY-MM-DD)"),
    page: int = Query(default=1, ge=1, description="페이지 번호 (1부터 시작)"),
    size: int = Query(default=10, ge=1, le=100, description="한 페이지당 개수 (1~100)"),
):
    kw = keyword.strip() if keyword else None
    page_data = repo.page_search(
        keyword=kw, start_date=startDate, end_date=endDate, page=page, size=size
    )
        
    return ApiResponse(code=200, data=page_data)
    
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
