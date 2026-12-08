from datetime import date
from fastapi import APIRouter, HTTPException, Query, status
from pydantic import Field, BaseModel

from app.schemas import ApiResponse, BaseResponse, PageResponse
from app.routers.deps import BuyerRepoDep
from app.models.buyer import Buyer

router = APIRouter(prefix="/buyer", tags=["Buyer"])

# 판매처 응답
class BuyerResponse(BaseResponse):
    id: int
    name: str
    manager: str | None = None
    email: str | None = None
    phone: str | None = None


# 판매처 입력
class BuyerCreate(BaseModel):
    name: str = Field(..., max_length=100, description="판매처명")
    manager: str | None = Field(default=None, max_length=100, description="담당자명")
    email: str | None = Field(default=None, max_length=100, description="이메일")
    phone: str | None = Field(default=None, max_length=100, description="연락처")


# 판매처 수정
class BuyerUpdate(BuyerCreate):
    id: int = Field(..., description="수정할 판매처 ID")


# 판매처 등록(POST /buyer)
@router.post("", response_model=ApiResponse[BuyerResponse])
def create_buyer(buyer_data: BuyerCreate, repo: BuyerRepoDep):
    name = buyer_data.name.strip()

    if repo.find_by_name(name):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="이미 등록된 판매처명입니다.",
        )

    buyer_obj = Buyer(
        name=name,
        manager=buyer_data.manager,
        email=buyer_data.email,
        phone=buyer_data.phone,
    )
    new_buyer = repo.add(buyer_obj)

    return ApiResponse(code=200, data=new_buyer)

# 판매처 전체조회 (GET /buyer) - 페이징 처리
@router.get("", response_model=ApiResponse[PageResponse[BuyerResponse]]) 
def get_buyers(
    repo: BuyerRepoDep,  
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
    

# 판매처(단건) 조회 (GET /buyer/{buyerId})
@router.get("/{buyerId}", response_model=ApiResponse[BuyerResponse])
def get_buyer(buyerId: int, repo: BuyerRepoDep):
    buyer = repo.get(buyerId)
    if not buyer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="판매처를 찾을 수 없습니다.",
        )

    return ApiResponse(
        code=200,
        data=buyer,
    )


# 판매처 수정 (PUT /buyer)
@router.put("", response_model=ApiResponse[BuyerResponse])
def update_buyer(buyer_data: BuyerUpdate, repo: BuyerRepoDep):
    # id값에 해당되는 판매처
    existing_buyer = repo.get(buyer_data.id)
    if not existing_buyer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="수정할 판매처를 찾을 수 없습니다.",
        )

    new_name = buyer_data.name.strip()
    # 새로운 판매처와 기존의 판매처와 다르면
    if new_name != existing_buyer.name:
        # 새로운 판매처가 기존 전체 DB에 있는지 확인
        if repo.find_by_name(new_name):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="이미 사용 중인 판매처명입니다.",
            )
        # 기존 = 새롭게 입력한 것
        existing_buyer.name = new_name

    existing_buyer.manager = buyer_data.manager
    existing_buyer.email = buyer_data.email
    existing_buyer.phone = buyer_data.phone

    updated_buyer = repo.update(existing_buyer)

    return ApiResponse(
        code=200,
        data=updated_buyer,
    )


# 판매처 삭제 (DELETE /buyer/{buyerId})
@router.delete("/{buyerId}", response_model=ApiResponse[None])
def delete_buyer(buyerId: int, repo: BuyerRepoDep):
    existing_buyer = repo.get(buyerId)
    if not existing_buyer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="삭제할 판매처를 찾을 수 없습니다.",
        )
    try:
        repo.delete(buyerId)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=None,
    )


