from datetime import date as Date, datetime, timedelta
from fastapi import APIRouter, HTTPException, Query
from app.ml.features import get_week_start
from app.routers.buyer import BuyerResponse
from app.routers.deps import (
    BuyerRepoDep,
    DemandServiceDep,
    InboundRepoDep,
    OrderRepoDep,
    OutboundRepoDep,
    SellerRepoDep,
)
from app.routers.inbound import InboundResponse
from app.routers.outbound import OutboundResponse
from app.routers.order import OrderResponse
from app.routers.buyer import BuyerResponse
from app.routers.seller import SellerResponse
from app.routers.product import ImageServiceDep, ProductResponse, to_product_response
from app.routers.seller import SellerResponse
from app.schemas import ApiResponse, BaseResponse
from app.services.demand import business_today

router = APIRouter(tags=["Dashboard"])

# 수요 예측 단건 응답
class DemandResponse(BaseResponse): 
    product: ProductResponse    # 연관된 상품 정보 1개
    date: datetime              # 수요예측 기준 일시
    demandQty: int
    receivedOrderQty: int
    
class StockMovement(BaseResponse):
    date: Date
    inbound: int = 0
    outbound: int = 0


class UnavailableForecast(BaseResponse):
    productId: int
    weekStart: Date
    reason: str


# 대시보드 메인 조회
class DashboardResponse(BaseResponse): 
    actualEndDate: Date
    forecastWeekStart: Date
    forecastWeekEnd: Date
    products: list[ProductResponse] # 필터링된 상품목록 
    productOptions: list[ProductResponse]
    stockMovements: list[StockMovement]
    unavailableForecasts: list[UnavailableForecast]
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
    buyers: list[BuyerResponse]
    sellers: list[SellerResponse]

    
@router.get("/dashboard", response_model=ApiResponse[DashboardResponse])
def get_dashboard(
    image_service: ImageServiceDep,
    buyer_repo: BuyerRepoDep,
    seller_repo: SellerRepoDep,
    inbound_repo: InboundRepoDep,
    outbound_repo: OutboundRepoDep,
    order_repo: OrderRepoDep,
    demand_service: DemandServiceDep,
    productId: int | None = Query(default=None, gt=0),
    buyerId: int | None = Query(default=None, gt=0),
    sellerId: int | None = Query(default=None, gt=0),
    startDate: Date | None = None,
):
    today = business_today()
    default_start = today - timedelta(days=29)
    start = startDate or default_start
    if start > today:
        raise HTTPException(status_code=422, detail="시작일은 오늘 이후일 수 없습니다.")

    raw_products = image_service.products.list()
    products = {p.id: to_product_response(p, image_service) for p in raw_products}
    candidates = set(products) if productId is None else {productId}.intersection(products)
    if sellerId is not None:
        candidates.intersection_update({
            row.product_id
            for row in inbound_repo.list_for_dashboard(candidates, start, today)
            if row.seller_id == sellerId
        })
    if buyerId is not None:
        candidates.intersection_update({
            row.product_id
            for row in outbound_repo.list_for_dashboard(candidates, start, today)
            if row.item is not None and row.item.order.buyer_id == buyerId
        })

    selected = (
        order_repo.top_product_ids(candidates, today - timedelta(days=27), today)
        if productId is None else sorted(candidates)
    )
    selected_ids = set(selected)
    inbounds, outbounds = [], []
    movements: dict[Date, StockMovement] = {}
    if selected_ids and start <= today:
        for row in inbound_repo.list_for_dashboard(selected_ids, start, today):
            day = row.inbound_date.date()
            movements.setdefault(day, StockMovement(date=day)).inbound += row.inbound_qty
            if sellerId is None or row.seller_id == sellerId:
                inbounds.append(row)
        for row in outbound_repo.list_for_dashboard(selected_ids, start, today):
            day = row.outbound_date.date()
            movements.setdefault(day, StockMovement(date=day)).outbound += row.outbound_qty
            if (
                buyerId is None or (row.item is not None and row.item.order.buyer_id == buyerId)
            ):
                outbounds.append(OutboundResponse(
                    id=row.id,
                    outbound_date=row.outbound_date,
                    type=row.type,
                    product=products[row.product_id],
                    buyer=row.item.order.buyer if row.item is not None else None,
                    outbound_qty=row.outbound_qty,
                ))

    week_start = get_week_start(today)
    demands, unavailable = demand_service.get_or_predict_for_week(selected_ids, week_start)
    forecast_ids = {row.product_id for row in demands}
    received = order_repo.totals_by_product(forecast_ids, week_start, today) if forecast_ids else {}
    return ApiResponse(data=DashboardResponse(
        actualEndDate=today,
        forecastWeekStart=week_start,
        forecastWeekEnd=week_start + timedelta(days=6),
        products=[products[item] for item in selected],
        productOptions=list(products.values()),
        buyers=buyer_repo.list(),
        sellers=seller_repo.list(),
        inbounds=inbounds,
        outbounds=outbounds,
        stockMovements=list(movements.values()),
        demands=[
            DemandResponse(
                product=products[row.product_id],
                date=row.date,
                demandQty=row.demand_qty,
                receivedOrderQty=received.get(row.product_id, 0),
            )
            for row in demands
        ],
        unavailableForecasts=[
            UnavailableForecast(productId=item, weekStart=week, reason=reason)
            for item, week, reason in unavailable
        ],
    ))


# 상단 통합 검색 (GET /search?keyword=검색어)
@router.get("/search", response_model=ApiResponse[SearchResponse])
def search_all(
    image_service: ImageServiceDep,
    inbound_repo: InboundRepoDep,
    outbound_repo: OutboundRepoDep,
    buyer_repo: BuyerRepoDep,
    seller_repo: SellerRepoDep,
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
        for p in image_service.products.page_search(kw).items  # 검색어와 일치하는 상품을 찾아 와서 
    ]
    # 입고 내역 검색
    inbounds = inbound_repo.page_search(kw, size=5).items # 검색어 관련된 입고 목록 가져옴

    # 출고 내역 검색
    outbounds = outbound_repo.page_search(kw, size=5).items # 검색어 관련 출고 목록 가져옴
    
    buyers = buyer_repo.page_search(kw, size=5).items
    
    sellers = seller_repo.page_search(kw, size=5).items
    
    return ApiResponse(
        code=200,
        data=SearchResponse(  # 위에서 찾은 3가지 리스트를 묶음
            products=products,
            inbounds=inbounds,
            outbounds=outbounds,
            buyers=buyers,
            sellers=sellers
        ),
    )
