from datetime import date as Date, timedelta

from fastapi import APIRouter, HTTPException, Query

from app.ml.features import get_week_start
from app.ml.predictor import DemandModelError
from app.routers.deps import DemandServiceDep
from app.schemas import ApiResponse, BaseResponse
from app.services.demand import DemandInputError, business_today

router = APIRouter(prefix="/simulation", tags=["Simulation"])


class StockDay(BaseResponse):
    date: Date
    stock: int


class SimulationResponse(BaseResponse):
    today: Date
    forecastStartDate: Date
    forecastEndDate: Date
    currentQty: int
    history: list[StockDay]
    newDemandQty: int | None
    pendingQty: int
    dailyWeights: list[int]
    forecastUnavailable: str | None = None


@router.get("", response_model=ApiResponse[SimulationResponse])
def get_simulation(
    service: DemandServiceDep,
    productId: int = Query(gt=0),
    startDate: Date = Query(),
):
    today = business_today()
    if startDate > today:
        raise HTTPException(422, "조회 시작일은 오늘 이하여야 합니다.")
    product = service.products.get(productId)
    if product is None:
        raise HTTPException(404, "존재하지 않는 상품입니다.")

    sunday = today.weekday() == 6
    week = get_week_start(today) + timedelta(weeks=int(sunday))
    end = week + timedelta(days=6)
    forecast_start = max(today, week)

    changes: dict[Date, int] = {}
    for row in service.inbounds.list_for_dashboard({productId}, startDate, today):
        day = row.inbound_date.date()
        changes[day] = changes.get(day, 0) + row.inbound_qty
    for row in service.outbounds.list_for_dashboard({productId}, startDate, today):
        day = row.outbound_date.date()
        changes[day] = changes.get(day, 0) - row.outbound_qty

    stock = product.product_qty
    history = []
    day = today
    while day > startDate:
        stock -= changes.get(day, 0)
        day -= timedelta(days=1)
        history.append(StockDay(date=day, stock=stock))

    orders = service.orders
    pending = orders.pending_qty(productId, end)
    received = orders.totals_by_product({productId}, week, end).get(productId, 0)
    weights = [0] * 7
    for day, qty in orders.daily_order_totals(
        productId, week - timedelta(weeks=4), min(today - timedelta(days=1), week - timedelta(days=1)),
    ).items():
        weights[day.weekday()] += qty

    unavailable = None
    new_demand = None
    try:
        demand = service.predict(productId, week, as_of=today)
        new_demand = max(0, demand.demand_qty - received)
    except (DemandInputError, DemandModelError) as exc:
        unavailable = str(exc)

    return ApiResponse(data=SimulationResponse(
        today=today,
        forecastStartDate=forecast_start,
        forecastEndDate=end,
        currentQty=product.product_qty,
        history=list(reversed(history)),
        newDemandQty=new_demand,
        pendingQty=pending,
        dailyWeights=weights,
        forecastUnavailable=unavailable,
    ))
