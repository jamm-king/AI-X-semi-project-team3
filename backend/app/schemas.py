from datetime import date, datetime 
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
    items: list[T]  # 현재 페이지 데이터 목록
    total: int      # 전체 데이터 개수
    page: int       # 요청 페이지 번호
    size: int       # 한 페이지당 데이터 개수

# 전체 데이터리스트(items)에서 특정 페이지 해당 부분만 잘라내어 PageResponse객체로 감싸 반환
def slice_page(items: list, page: int, size: int) -> PageResponse:
    start = (page - 1) * size  # 시작 인덱스 계산(1page:0, 2page:size 10이면 10)
    return PageResponse(
        items=items[start : start + size], # 필요한 개수만큼 잘라냄(ex : item[0,10],item[10,20] 내용)
        total=len(items), # 잘라내기 전 원본 전체 길이
        page=page, # 현재 페이지(ex:1, 2)
        size=size, # 한페이지당 몇 개씩 보여줄지(ex:10)
    )
  
# # 날짜 범위 필터링 함수  
# # 겍체리스트(items)에서 특정 날짜 속성을 기준으로 start_date와 end_date 사이에 있는 데이터 걸러냄
# def filter_by_date(
#     items: list, # 전체 데이터 목록
#     date_attr: str, # 특정 날짜 속성(date_attr-작성일, 수정일등)
#     start_date: date | None, # 시작날짜
#     end_date: date | None, # 종료날짜 
# ) -> list:
#     if not start_date and not end_date: # 모두 없으면 필터링 필요 없음(데이터만 반환)
#         return items 

#     result = []
#     for item in items:
#         raw_dt = getattr(item, date_attr, None) #item 객체에서 date_attr에 적힌 이름의 속성 값을 꺼내옴
#         if raw_dt is None: # date_attr 속성
#             continue
#         # datetime이면 date(연-월-일)로 변환해서 비교
#         item_date = raw_dt.date() if isinstance(raw_dt, datetime) else raw_dt
#         if start_date and item_date < start_date:
#             continue
#         if end_date and item_date > end_date:
#             continue
#         result.append(item)
#     return result
