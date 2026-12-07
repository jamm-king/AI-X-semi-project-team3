from typing import Generic, TypeVar
from pydantic import BaseModel, ConfigDict

# 클래스 스키마 - 제네릭하게 사용
T = TypeVar("T")

# FastAPI가 이를 JSON으로 바꿀 수 있도록 객체 속성을 읽어오는 기능을 켜둔 기본 틀
class BaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

# 요청 시 {"data": ...} 형태로 받기 위한 공통 틀
class DataRequest(BaseModel, Generic[T]):
    data: T

# 응답 시 {"code": 200, "data": ...} 형태로 내보내기 위한 공통 틀
class ApiResponse(BaseModel, Generic[T]):
    code: int = 200
    data: T | None = None

class PageResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    size: int
    
def slice_page(items: list, page: int, size: int) -> PageResponse:
    start = (page - 1) * size
    return PageResponse(
        items=items[start : start + size],
        total=len(items),
        page=page,
        size=size,
    )
