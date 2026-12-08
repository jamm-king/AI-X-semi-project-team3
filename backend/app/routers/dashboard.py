from datetime import date as Date, datetime
from fastapi import APIRouter, Query
from pydantic import Field

from app.routers.buyer import BuyerResponse
from app.routers.deps import BuyerRepoDep, DemandRepoDep, InboundRepoDep, OutboundRepoDep, SellerRepoDep
from app.routers.inbound import InboundResponse
from app.routers.outbound import OutboundResponse
from app.routers.product import ImageServiceDep, ProductResponse, to_product_response
from app.routers.seller import SellerResponse
from app.schemas import ApiResponse, BaseResponse

router = APIRouter(tags=["Dashboard"])

# 수요 예측 단건 응답
class DemandResponse(BaseResponse): 
    product: ProductResponse    # 연관된 상품 정보 1개
    date: datetime              # 수요예측 기준 일시
    demandQty: int = Field(validation_alias="demand_qty") # 예측 수량
    
# 대시보드 메인 조회
class DashboardResponse(BaseResponse): 
    products: list[ProductResponse] # 필터링된 상품목록 
    buyers: list[BuyerResponse]
    sellers: list[SellerResponse]
    inbounds: list[InboundResponse] # 필터링된 입고내역
    outbounds: list[OutboundResponse] # 필터링 된 출고내역
    demands: list[DemandResponse] # 필터링된 수요 예측 목록
    
# 상단 통합검색
class SearchResponse(BaseResponse):
    products: list[ProductResponse] # 검색어와 일치하는 상품목록
    inbounds: list[InboundResponse] # 검색어와 일치하는 입고 내역 목록
    outbounds: list[OutboundResponse] # 검색어와 일치하는 출고 내역 목록
    
# 대시보드 조회 (GET /dashboard)
@router.get("/dashboard", response_model=ApiResponse[DashboardResponse])
def get_dashboard(
    image_service: ImageServiceDep, # create, replace, image_url
    buyer_repo: BuyerRepoDep,
    seller_repo: SellerRepoDep,
    inbound_repo: InboundRepoDep,
    outbound_repo: OutboundRepoDep,
    demand_repo: DemandRepoDep,
    productId: int | None = Query(default=None, description="상품별 필터 ID"),
    buyerId: int | None = Query(default=None, description="매출처(판매처) ID"),
    sellerId: int | None = Query(default=None, description="매입처(공급처) 필터 ID"), 
    startDate: Date | None = Query(default=None, description="조회 시작일 (YYYY-MM-DD)"),
    endDate: Date | None = Query(default=None, description="조회 종료일 (YYYY-MM-DD)"),
):
    # 드롭다운용 전체 판매처 / 매입처 목록 조회
    buyers = buyer_repo.list()
    sellers = seller_repo.list()
    
    # 상품 목록 조회 
    raw_products = image_service.products.list() # 상품리스트 다 가져옴(스토리지 경로 포함 : ex: images/apple.jpg)
    if productId is not None: 
        raw_products = [p for p in raw_products if p.id == productId] # 특정 상품 ID가 지정된 경우 해당 상품만 넘김
    products = [to_product_response(p, image_service) for p in raw_products] # 내가 만든 완성된 url로 반환 호출: ex: http://~~

    # 2. 입고 내역 조회 및 필터링 
    inbounds = inbound_repo.list() # 입고내역 리스트 전체
    if productId is not None:
        inbounds = [i for i in inbounds if i.product_id == productId] # 해당상품 입고내역 다 가져옴 
    if sellerId is not None:
        inbounds = [i for i in inbounds if i.seller_id == sellerId]
    elif buyerId is not None:
        inbounds = []
    if startDate:
        inbounds = [i for i in inbounds if i.inbound_date.date() >= startDate] # 시작날짜보다 같거나 큰 날짜
    if endDate:
        inbounds = [i for i in inbounds if i.inbound_date.date() <= endDate] # 종료날짜보다 같거나 작은 날짜

    # 출고 내역 조회 및 필터링
    outbounds = outbound_repo.list() # 출고내역 리스트 전체
    if productId is not None:
        outbounds = [o for o in outbounds if o.product_id == productId] # 해당 상품 출고내역 모두 가져옴
    # 출고o, 주문상세항목 item, 주문서 order, 판매처(구매자) buyer_id
    if buyerId is not None: # 판매처 조회(구매자)
        outbounds = [ 
            o for o in outbounds # 모든 출고건 하나씩 가져옴
            if getattr(o, "item", None) # 그 출고건에 연결된 상품 정보가 존재하고
            and getattr(o.item, "order", None) # 그 상품에 연결된 주문 정보가 존재하고
            and o.item.order.buyer_id == buyerId # 그 주문 판매처(구매자)가 조회한 구매자와 일치하는 걸 가져옴
        ]
    elif sellerId is not None:
        outbounds = []
    if startDate: # 시작 종료일 필터링
        outbounds = [o for o in outbounds if o.outbound_date.date() >= startDate]
    if endDate:
        outbounds = [o for o in outbounds if o.outbound_date.date() <= endDate]

    # 수요 예측 내역 조회 및 필터링 (DemandRepository)
    demands = (
        demand_repo.list_by_product(productId) # 해당 상품 ID와 일치하는 수요 예측 가져옴
        if productId is not None 
        else demand_repo.list() # 없으면 모든 상품 수요 예측 데이터 전부 가져옴
    )
    # 시작일 이후 데이터만 골라 필터(startDate:Data타입, d.date:datetime or Data타입)
    if startDate: # 시작일 파라매터 입력햇을때만
        demands = [
            d for d in demands
            #isinstance(d.date, datetime)확인 : 맞으면 순수 data만 
            if (d.date.date() if isinstance(d.date, datetime) else d.date) >= startDate 
        ]
    if endDate: # 종료일 파라매터 입력햇을때만
        demands = [
            d for d in demands
            if (d.date.date() if isinstance(d.date, datetime) else d.date) <= endDate
        ]

    return ApiResponse(
        code=200,
        data=DashboardResponse(
            products=products, # 상품목록
            buyers=buyers,
            sellers=sellers,
            inbounds=inbounds, # 입고내역 목록
            outbounds=outbounds, # 츨고내역 목록
            demands=demands,     # 수요예측 목록
        ),
    )


# 상단 통합 검색 (GET /search?keyword=검색어)
@router.get("/search", response_model=ApiResponse[SearchResponse])
def search_all(
    image_service: ImageServiceDep,
    inbound_repo: InboundRepoDep,
    outbound_repo: OutboundRepoDep,
    keyword: str = Query(..., min_length=1, description="상품명/코드/입출고 통합 검색어"), # 최소 1글자 이상 입력
):
    # 입력된 키워드를 기준으로 상품, 입고 내역, 출고 내역을 동시에 검색하여 반환합니다.
    kw = keyword.strip()

    if not kw: # 빈 검색어 방어 (DB 조회 전에 먼저 실행 & 빈 리스트 반환)
        return ApiResponse(
            code=200,
            data=SearchResponse(
                products=[],
                inbounds=[],
                outbounds=[],
            ),
        )
        
    # 상품 검색
    products = [
        to_product_response(p, image_service)  # 이미지 URL등 포함된 응답객체로 변환된 상품 리스트를 만듬
        for p in image_service.products.search(kw)  # 검색어와 일치하는 상품을 찾아 와서 
    ]
    # 입고 내역 검색
    inbounds = inbound_repo.search(kw) # 검색어 관련된 입고 목록 가져옴

    # 출고 내역 검색
    outbounds = outbound_repo.search(kw) # 검색어 관련 출고 목록 가져옴
    
    return ApiResponse(
        code=200,
        data=SearchResponse(  # 위에서 찾은 3가지 리스트를 묶음
            products=products,
            inbounds=inbounds,
            outbounds=outbounds,
        ),
    )