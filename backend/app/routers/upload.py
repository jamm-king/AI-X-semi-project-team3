from io import BytesIO  # 메모리에 올라온 바이트 데이터를 파일 객체처럼 다루기

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from starlette.concurrency import run_in_threadpool

from app.routers.deps import ProcessorDep  # DB저장 의존성 객체(엑셀 파싱)
from app.schemas import ApiResponse, BaseResponse

# 엑셀 데이터 및 상품 이미지 일괄 업로드
# /upload' 경로로 들어오는 요청을 처리하는 라우터 생성
router = APIRouter(prefix="/upload", tags=["Upload"])


# 응답스키마
# 엑셀 처리 중 특정 행(Row)에서 발생한 에러 담는 모델
class RowErrorResponse(BaseResponse):
    rowNo: int  # 에러가 발생한 엑셀 행 번호
    message: str  # 에러 메세지


# 엑셀 파일 1개에 대한 전체 처리 결과
class UploadResultResponse(BaseResponse):
    totalRows: int  # 엑셀 전제 행수
    savedRows: int  # 정상적으로 저장된 행수
    inbounds: int  # 처리된 입고 건수
    orders: int  # 처리된 주문건수(한번에 주문된 건수)
    orderProducts: int  # 처리된 주문 상품 건수(개별 상품 항목)
    outbounds: int  # 처리된 출고 건수
    newProducts: int  # 신규 상품(기존 DB에 없는 경우 등록)
    newSellers: int  # 신규 매입처(동일)
    newBuyers: int  # 신규 판매처(동일)
    newImages: int  # 신규 등록된 이미지 수(동일)
    errors: list[RowErrorResponse]  # 실패한 행들의 에러 목록


# 데이터파일과 이미지파일 업로드 처리결과를 함께 감싸는 최종 응답 데이터 모델
class BulkUploadResponse(BaseResponse):
    dataResult: UploadResultResponse | None = (
        None  # 데이터엑셀 업로드 안했거나 빈파일 : None
    )
    imageResult: UploadResultResponse | None = None  # 이미지업로드 처리결과


# 업로드 API 라우터
# 데이터 파일(dataFile) 및 이미지 엑셀 파일(imageFile) 일괄 업로드 (POST /upload)
@router.post("", response_model=ApiResponse[BulkUploadResponse])
async def upload_files(
    processor: ProcessorDep,  # 의존성 주입으로 전달 받은 엑셀 처리기(DB)
    dataFile: UploadFile | None = File(
        default=None, description="입출고/주문 데이터 엑셀 파일 업로드"
    ),
    imageFile: UploadFile | None = File(
        default=None, description="상품 이미지 엑셀 파일 업로드"
    ),
):
    # 파일객체가 존재하고 실제파일 이름이 있는지 확인
    has_data = bool(dataFile and dataFile.filename)
    has_image = bool(imageFile and imageFile.filename)

    # 둘다 파일 업로드가 되지 않았다면 400(잘못된요청) 에러 발생시켜 중단
    if not has_data and not has_image:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="업로드할 파일(데이터 파일 또는 이미지 파일)을 최소 1개 이상 선택해 주세요.",
        )

    # 데이터 파일을 읽어와 DB테이블과 매칭되서 저장되고 이미지 파일은 상풍명에 매칭되어 s3(로컬)저장 url은 DB에 저장
    data_result = None
    image_result = None

    try:
        # 1) 데이터 파일(dataFile) 먼저 처리 (신규 상품이 먼저 DB에 등록되어야 이미지 매칭 가능)
        if (
            has_data and dataFile is not None
        ):  # 정상업로드 및 파일객체 : None아니면(타입체커 : 경고없앰)
            data_bytes = await dataFile.read()  # 비동기로 읽어 바이트로 변환
            if data_bytes:  # 빈파일(0byte)가 아닐때 실행
                # raw_data_res: 데이터를 읽어 가공한 결과물 (주로 판다스 DataFrame이나 데이터 모델 객체:표(엑셀)형태 or 전용객체)
                raw_data_res = await run_in_threadpool(
                    processor.run,
                    file=BytesIO(
                        data_bytes
                    ),  # 바이트 데이터를 파일 형태로 만들어서 file에 담아 넘겨줌
                    file_name=dataFile.filename
                    or "data.xlsx",  # 파일이름은 원래 파일이름을 쓰고 없으면 data.xlsx 기본값
                )
                data_result = (
                    raw_data_res.to_dict()
                )  # 결과 객체를 { '열이름': 값 } 딕셔너리로

        # 2) 이미지 파일(imageFile) 나중 처리
        if has_image and imageFile is not None:
            image_bytes = await imageFile.read()
            if image_bytes:
                raw_image_res = await run_in_threadpool(
                    processor.load_images,
                    file=BytesIO(
                        image_bytes
                    ),  # 바이트 데이터를 가상 파일로 감싸서 넘겨줌
                    file_name=imageFile.filename or "images.xlsx",
                )
                image_result = raw_image_res.to_dict()

    except ValueError as e:  # 엑셀 양식 오류나 데이터 검증 실패 등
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
