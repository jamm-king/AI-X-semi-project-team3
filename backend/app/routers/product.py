from datetime import date
from typing import Annotated
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field

from app.models import Product
from app.schemas import ApiResponse, BaseResponse, PageResponse
from app.services import ProductImageService
from app.routers.deps import ProductRepoDep

# 상품
router = APIRouter(prefix="/product", tags=["Product"])

# 응답스키마
class ProductResponse(BaseResponse):
    id: int
    image: str | None = None
    code: str = Field(validation_alias="product_code")
    name: str
    category: str | None = None
    qty: int = Field(validation_alias="product_qty")


# 상품 등록/수정 요청(버튼 클릭시 : FormData로 백앤드 전송 : 텍스트 입력값)
class ProductCreate(BaseModel):
    code: str | None = Field(default=None, max_length=100, description="상품코드")
    name: str = Field(max_length=100, description="상품명")
    category: str | None = Field(default=None, max_length=50, description="카테고리")


# 상품수정
class ProductUpdate(ProductCreate):
    # 필수 값 (값을 안 넣으면 에러 발생)
    id: int = Field(..., description="수정할 상품 ID")


# ProductRepository의 결과를 다시 ProductImageService에 넘겨 객체생성
def get_image_service(repo: ProductRepoDep) -> ProductImageService:
    return ProductImageService(products=repo)


# FastAPI가 알아서 DB 연결 -> 유저 확인 -> Repo 생성 -> Service 생성까지 한 번에 해줌
ImageServiceDep = Annotated[ProductImageService, Depends(get_image_service)]


# DB에서 가져온 Product 객체에  도메인/경로를 붙여서 진짜 URL을 만들어 반환함
def to_product_response(
    product: Product,
    image_service: ProductImageService,
) -> ProductResponse:
    # DB 모델인 product 객체안 데이터를 ProductResponse 객체(res)로 복사 및 변환
    res = ProductResponse.model_validate(product)
    # ProductImageService.image_url에서 만들어 놓은 image_url을 res.image에 넣어줌
    res.image = image_service.image_url(product)
    return res


# 상품 등록 (POST /product)
@router.post("", response_model=ApiResponse[ProductResponse])
async def create_product(
    product_data: Annotated[ProductCreate, Form()],
    image_service: ImageServiceDep,
    image: UploadFile | None = File(default=None, description="상품 이미지 파일"),
):
    repo = image_service.products
    # 상품코드가 있으면 공백 제거, 없으면 None(자동생성으로)
    code = product_data.code.strip() if product_data.code else None

    # 상품코드를 직접 입력한 경우
    if code:
        if repo.find_by_code(code):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="이미 존재하는 상품 코드입니다.",
            )
    # 상품코드를 입력하지 않은 경우(자동생성)
    else:
        code = repo.next_code()

    product_obj = Product(
        product_code=code,
        product_qty=0,  # 기본값 0
        name=product_data.name,
        category=product_data.category,
        image=None,  # 이미지 URL은 나중에 Service에서 처리
    )
    file_bytes = await image.read() if image and image.filename else None
    try:
        new_product = image_service.create(product=product_obj, data=file_bytes)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=to_product_response(new_product, image_service),
    )

# 상품목록 전체조회 (GET /product)
# @router.get("", response_model=ApiResponse[list[ProductResponse]])
# def get_products(image_service: ImageServiceDep):
#     products = image_service.products.list()
#     result = [to_product_response(product, image_service) for product in products]
#     return ApiResponse(
#         code=200,
#         data=result,
#     )

# 판매처 전체조회 (GET /product) - 페이징 처리
@router.get("", response_model=ApiResponse[PageResponse[ProductResponse]])
def get_products(
    image_service: ImageServiceDep,
    keyword: str | None = Query(default=None, description="상품명/코드/카테고리 검색"),
    startDate: date | None = Query(default=None, description="등록 시작일 (YYYY-MM-DD)"),
    endDate: date | None = Query(default=None, description="등록 종료일 (YYYY-MM-DD)"),
    page: int = Query(default=1, ge=1, description="페이지 번호"),
    size: int = Query(default=10, ge=1, le=100, description="한 페이지당 개수"),
):
    kw = keyword.strip() if keyword else None
    page_data = image_service.products.page_search(
        keyword=kw, start_date=startDate, end_date=endDate, page=page, size=size
    )
    return ApiResponse(
        code=200,
        data=PageResponse(
            items=[to_product_response(p, image_service) for p in page_data.items],
            total=page_data.total,
            page=page_data.page,
            size=page_data.size,
        ),
    )

# 상품(단건) 조회 (GET /product/{productId})
@router.get("/{productId}", response_model=ApiResponse[ProductResponse])
def get_product(productId: int, image_service: ImageServiceDep):
    product = image_service.products.get(productId)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="상품을 찾을 수 없습니다.",
        )

    return ApiResponse(
        code=200,
        data=to_product_response(product, image_service),
    )

# 상품 수정 (PUT /product) - 텍스트만 수정도 가능하고, 이미지까지 한 번에 수정도 가능!
@router.put("", response_model=ApiResponse[ProductResponse])
async def update_product(
    product_data: Annotated[ProductUpdate, Form()],
    image_service: ImageServiceDep,
    image: UploadFile | None = File(
        default=None, description="새 이미지 파일(변경 시에만 첨부)"
    ),
):
    repo = image_service.products
    # 수정할 주문이 실제로 있는지 먼저 확인 (404 처리)
    existing_product = repo.get(product_data.id)
    if not existing_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="수정할 상품을 찾을 수 없습니다.",
        )

    # 상품 코드 중복 체크 및 변경
    if product_data.code:
        new_code = product_data.code.strip()
        # 기존과 다른 새로운 상품 코드로 바꿨을 때만 중복 검사
        if new_code != existing_product.product_code:
            if repo.find_by_code(new_code):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="이미 사용 중인 상품 코드입니다.",
                )
            existing_product.product_code = new_code

    # 텍스트 정보 업데이트
    existing_product.name = product_data.name
    existing_product.category = product_data.category
    try:
        updated_product = repo.update(existing_product)

        # 새 이미지가 함께 첨부된 경우 이미지까지 한 번에 교체
        if image and image.filename:
            file_bytes = await image.read()
            if file_bytes:
                # 어떤 상품인지(product_id)와 새 이미지 데이터(data)를 전달하여 교체
                updated_product = image_service.replace(
                    product_id=updated_product.id,
                    data=file_bytes,
                )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=to_product_response(updated_product, image_service),
    )


# 상품 이미지만 별도 수정/교체 (PATCH /product/{productId}/image)
@router.patch("/{productId}/image", response_model=ApiResponse[ProductResponse])
async def update_product_image(
    productId: int,
    image_service: ImageServiceDep,
    image: UploadFile = File(..., description="새로 등록/교체할 상품 이미지 파일"),
):
    file_bytes = await image.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="빈 이미지 파일은 업로드할 수 없습니다.",
        )

    try:
        updated_product = image_service.replace(product_id=productId, data=file_bytes)
    except LookupError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=to_product_response(updated_product, image_service),
    )


# 상품 삭제 (DELETE /product/{productId})
@router.delete("/{productId}", response_model=ApiResponse[None])
def delete_product(productId: int, repo: ProductRepoDep):
    existing_product = repo.get(productId)
    if not existing_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="삭제할 상품을 찾을 수 없습니다.",
        )

    try:
        repo.delete(productId)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=None,
    )
