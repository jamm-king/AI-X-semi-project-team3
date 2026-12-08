from datetime import date
from fastapi import APIRouter, HTTPException, Query, status
from pydantic import Field, BaseModel

from app.schemas import ApiResponse, BaseResponse, PageResponse
from app.routers.deps import SellerRepoDep
from app.models.seller import Seller

router = APIRouter(prefix="/seller", tags=["Seller"])

# 매입처 응답
class SellerResponse(BaseResponse):
    id: int
    name: str
    manager: str | None = None
    email: str | None = None
    phone: str | None = None

# 매입처 입력
class SellerCreate(BaseModel):
    name: str = Field(..., max_length=100, description="매입처명")
    manager: str | None = Field(default=None, max_length=100, description="담당자명")
    email: str | None = Field(default=None, max_length=100, description="이메일")
    phone: str | None = Field(default=None, max_length=100, description="연락처")

# 매입처 수정
class SellerUpdate(SellerCreate):
    id: int = Field(..., description="수정할 매입처 ID")

# 매입처 등록(POST /seller)
@router.post("", response_model=ApiResponse[SellerResponse])
def create_seller(seller_data: SellerCreate, repo: SellerRepoDep):
    name = seller_data.name.strip()

    if repo.find_by_name(name):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="이미 등록된 매입처명입니다.",
        )

    seller_obj = Seller(
        name=name,
        manager=seller_data.manager,
        email=seller_data.email,
        phone=seller_data.phone,
    )
    new_seller = repo.add(seller_obj)

    return ApiResponse(code=200, data=new_seller)

# 매입처 전체조회 (GET /seller) - 페이징 처리
@router.get("", response_model=ApiResponse[PageResponse[SellerResponse]]) 
def get_sellers(
    repo: SellerRepoDep,  
    keyword: str | None = Query(default=None, description="업체명 또는 담당자 검색"),
    startDate: date | None = Query(default=None, description="등록 시작일 (YYYY-MM-DD)"),
    endDate: date | None = Query(default=None, description="등록 종료일 (YYYY-MM-DD)"),
    page: int = Query(default=1, ge=1, description="페이지 번호"),
    size: int = Query(default=10, ge=1, le=100, description="한 페이지당 개수"),
):
    kw = keyword.strip() if keyword else None
    page_data = repo.page_search(
        keyword=kw, start_date=startDate, end_date=endDate, page=page, size=size
    )
    return ApiResponse(
        code=200,
        data=page_data,
    )

# 매입처(단건) 조회 (GET /seller/{sellerId})
@router.get("/{sellerId}", response_model=ApiResponse[SellerResponse])
def get_seller(sellerId: int, repo: SellerRepoDep):
    seller = repo.get(sellerId)
    if not seller:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="매입처를 찾을 수 없습니다.",
        )

    return ApiResponse(
        code=200,
        data=seller,
    )

# 매입처 수정 (PUT /seller)
@router.put("", response_model=ApiResponse[SellerResponse])
def update_seller(seller_data: SellerUpdate, repo: SellerRepoDep):
    # id값에 해당되는 매입처
    existing_seller = repo.get(seller_data.id)
    if not existing_seller:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="수정할 매입처를 찾을 수 없습니다.",
        )

    new_name = seller_data.name.strip()
    # 새로운 매입처와 기존의 매입처와 다르면
    if new_name != existing_seller.name:
        # 새로운 매입처가 기존 전체 DB에 있는지 확인
        if repo.find_by_name(new_name):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="이미 사용 중인 매입처명입니다.",
            )
        # 기존 = 새롭게 입력한 것
        existing_seller.name = new_name

    existing_seller.manager = seller_data.manager
    existing_seller.email = seller_data.email
    existing_seller.phone = seller_data.phone

    updated_seller = repo.update(existing_seller)

    return ApiResponse(
        code=200,
        data=updated_seller,
    )


# 매입처 삭제 (DELETE /seller/{sellerId})
@router.delete("/{sellerId}", response_model=ApiResponse[None])
def delete_seller(sellerId: int, repo: SellerRepoDep):
    existing_seller = repo.get(sellerId)
    if not existing_seller:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="삭제할 매입처를 찾을 수 없습니다.",
        )
    try:
        repo.delete(sellerId)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=None,
    )
