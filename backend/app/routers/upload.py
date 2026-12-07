from io import BytesIO # 메모리에 올라온 바이트 데이터를 파일 객체처럼 다루기

from fastapi import APIRouter, File, HTTPException, UploadFile, status

from app.routers.deps import ProcessorDep # DB저장 의존성 객체(엑셀 파싱)
from app.schemas import ApiResponse, BaseResponse

# 엑셀 데이터 및 상품 이미지 일괄 업로드
# /upload' 경로로 들어오는 요청을 처리하는 라우터 생성
router = APIRouter(prefix="/upload", tags=["Upload"])

# 응답스키마
# 엑셀 처리 중 특정 행(Row)에서 발생한 에러 담는 모델
class RowErrorResponse(BaseResponse):
    rowNo: int
    message: str

class UploadResultResponse(BaseResponse):
    totalRows: int
    savedRows: int
    inbounds: int
    orders: int
    orderProducts: int
    outbounds: int
    newProducts: int
    newSellers: int
    newBuyers: int
    newImages: int
    errors: list[RowErrorResponse]

class BulkUploadResponse(BaseResponse):
    dataResult: UploadResultResponse | None = None
    imageResult: UploadResultResponse | None = None

# ==================== 2. 업로드 API 라우터 ====================
# 데이터 파일(dataFile) 및 이미지 엑셀 파일(imageFile) 일괄 업로드 (POST /upload)
@router.post("", response_model=ApiResponse[BulkUploadResponse])
async def upload_files(
    processor: ProcessorDep,
    imageFile: UploadFile | None = File(
        default=None, description="상품 이미지 엑셀 파일 (선택)"
    ),
    dataFile: UploadFile | None = File(
        default=None, description="입출고/주문 데이터 엑셀 파일 (선택)"
    ),
):
    has_image = bool(imageFile and imageFile.filename)
    has_data = bool(dataFile and dataFile.filename)

    if not has_image and not has_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="업로드할 파일(이미지 파일 또는 데이터 파일)을 최소 1개 이상 선택해 주세요.",
        )

    data_result = None
    image_result = None

    try:
        # 1) 데이터 파일(dataFile) 먼저 처리 (신규 상품이 먼저 DB에 등록되어야 이미지 매칭 가능)
        if has_data and dataFile is not None:
            data_bytes = await dataFile.read()
            if data_bytes:
                raw_data_res = processor.run(
                    file=BytesIO(data_bytes),
                    file_name=dataFile.filename or "data.xlsx",
                )
                data_result = raw_data_res.to_dict()

        # 2) 이미지 파일(imageFile) 나중 처리
        if has_image and imageFile is not None:
            image_bytes = await imageFile.read()
            if image_bytes:
                raw_image_res = processor.load_images(
                    file=BytesIO(image_bytes),
                    file_name=imageFile.filename or "images.xlsx",
                )
                image_result = raw_image_res.to_dict()

    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    return ApiResponse(
        code=200,
        data=BulkUploadResponse(
            dataResult=data_result,
            imageResult=image_result,
        ),
    )
