import os
import shutil
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Product # DB확인
from app.repositories import ProductRepository
from app.schemas import ApiResponse, BaseResponse
from auth import get_current_user

router = APIRouter(prefix="/product", tags=["Product"])

# 로컬이미지 저장폴더
UPLOAD_DIR = "uploads/products"
# 파일 업로드 허용 확장자 제한
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif"}

# 응답스키마
class ProductResponse(BaseResponse):
    id: int
    image: str | None
    code: str = Field(validation_alias="product_code")
    name: str
    category: str
    qty: int = Field(validation_alias="product_qty")

# 상품요청(등록버튼 클릭시 : FormData로 백앤드 전송 : 텍스트 입력값)/수정
class ProductCreate(BaseModel):
    code: str | None = Field(default=None, max_length=100, description="상품코드")
    name: str = Field(max_length=100, description="상품명")
    category: str = Field(max_length=50, description="카테고리")

# 상품수정
class ProductUpdate(ProductCreate):
    id: int = Field(..., description="수정할 상품 ID")
    

# 의존성 주입(DB 연결(session)과 현재 로그인한 사용자 id값만 반환)    
def get_product_repo(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
) -> ProductRepository:
    return ProductRepository(session=db, user_id=current_user.id)

ProductRepoDep = Annotated[ProductRepository, Depends(get_product_repo)]

# 전달받은 이미지 파일 있으면 실행(로컬에 저장하고 경로 반환)
def save_image_locally(file: UploadFile) -> str:
    
    # 원본 파일명에서 확장자 추출 후 소문자로 변환
    ext = os.path.splitext(file.filename)[1].lower() if file.filename else ""
    
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400, 
            detail="jpg, png, gif 형식의 이미지 파일만 업로드할 수 있습니다."
        )

    # 저장 폴더가 없으면 자동 생성
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    
    # 파일명 중복 방지를 위해 UUID + 원본 확장자 사용 (예: a1b2c3d4.png)
    unique_filename = f"{uuid.uuid4().hex}{ext}"
    # 파일경로
    file_path = os.path.join(UPLOAD_DIR, unique_filename)

    # file_path에 이진(바이너리)데이터 파일 저장
    with open(file_path, "wb") as buffer:
        # 임시로 들고 있는 원본이미지 데이터를 조각(청크) 단위로 읽어와서 buffer(실제파일)에 저장
        shutil.copyfileobj(file.file, buffer)

    # DB에 저장하고 프론트엔드에서 접근할 경로 반환
    return f"/uploads/products/{unique_filename}"


# 상품 등록 (POST /product)
@router.post("", response_model=ApiResponse[ProductResponse])
def create_product(
    product_data: Annotated[ProductCreate, Form()],
    product_repo: ProductRepoDep,
    image: UploadFile | None = File(default=None, description="상품 이미지 파일"),
):  
    # 상품코드가 있으면 공백 제거, 없으면 None(자동생성으로)
    code = product_data.code.strip() if product_data.code else None
    
    # 상품코드를 직접 입력한 경우
    if code:
        if product_repo.find_by_code(code):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="이미 존재하는 상품 코드입니다.",
            )
    # 상품코드를 입력하지 않은 경우(자동생성)
    else:
        code = product_repo.next_code()
     
    # 상품이미지 저장 안할 수도 있으므로 image_url 초기값 None으로 설정   
    image_url = None
    # 상품이미지 파일이 전달되었고(임시이미지), 파일명이 존재하면
    if image and image.filename:
        # 로컬에 저장하고 경로 반환
        image_url = save_image_locally(image)
    
    #DB 모델(Product) 객체 생성    
    product_obj = Product(
        product_code=code,
        product_qty=0,  # 기본값 0
        name=product_data.name,
        category=product_data.category,
        image=image_url,
    )
    new_product = product_repo.add(product_obj)
    
    return ApiResponse(
        code=200,
        data=new_product,
    )

# 상품목록 전체조회 (GET /product)
@router.get("", response_model=ApiResponse[list[ProductResponse]])
def get_products(product_repo: ProductRepoDep):
    products = product_repo.list()
    return ApiResponse(
        code=200,
        data=products,
    )
    
# 상품 상세(단건) 조회 (GET /product/{productId})
@router.get("/{productId}", response_model=ApiResponse[ProductResponse])
def get_product(productId: int, product_repo: ProductRepoDep):
    product = product_repo.get(productId)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="상품을 찾을 수 없습니다.",
        )

    return ApiResponse(
        code=200,
        data=product,
    )
        
# 상품 수정 (PUT /product)
@router.put("", response_model=ApiResponse[ProductResponse])
def update_product(
    product_data: Annotated[ProductUpdate, Form()],
    product_repo: ProductRepoDep,
    image: UploadFile | None = File(default=None, description="새 이미지 파일(변경 시에만 첨부)"),
):
    existing_product = product_repo.get(product_data.id)
    if not existing_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="수정할 상품을 찾을 수 없습니다.",
        )

    if product_data.code:
        new_code = product_data.code.strip()
        if new_code != existing_product.product_code:
            if product_repo.find_by_code(new_code):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="이미 사용 중인 상품 코드입니다.",
                )
            existing_product.product_code = new_code

    existing_product.name = product_data.name
    existing_product.category = product_data.category

    if image and image.filename:
        if existing_product.image:
            old_file_path = existing_product.image.lstrip("/")
            if os.path.exists(old_file_path):
                os.remove(old_file_path)

        existing_product.image = save_image_locally(image)

    updated_product = product_repo.update(existing_product)

    return ApiResponse(
        code=200,
        data=updated_product,
    )


# 상품 삭제 (DELETE /product/{productId})
@router.delete("/{productId}", response_model=ApiResponse[None])
def delete_product(productId: int, product_repo: ProductRepoDep):
    existing_product = product_repo.get(productId)
    if not existing_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="삭제할 상품을 찾을 수 없습니다.",
        )

    if existing_product.image:
        file_path = existing_product.image.lstrip("/")
        if os.path.exists(file_path):
            os.remove(file_path)

    product_repo.delete(productId)

    return ApiResponse(
        code=200,
        data=None,
    )