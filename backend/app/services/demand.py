from collections.abc import Callable
from datetime import date, datetime, time, timedelta

from zoneinfo import ZoneInfo

from app.enums import OutboundType
from app.ml.features import DemandHistory, build_features, get_week_start
from app.ml.predictor import DemandModelError, DemandPredictor
from app.models import Demand, Product
from app.repositories import (
    DemandRepository,
    InboundRepository,
    OrderRepository,
    OutboundRepository,
    ProductRepository,
)
from app.repositories.base import NotFoundError


class DemandInputError(ValueError):
    pass


def business_today() -> date:
    return datetime.now(ZoneInfo("Asia/Seoul")).date()


class DemandService:
    def __init__(
        self,
        products: ProductRepository,
        orders: OrderRepository,
        inbounds: InboundRepository,
        outbounds: OutboundRepository,
        demands: DemandRepository,
        get_predictor: Callable[[], DemandPredictor],
    ):
        self.products = products
        self.orders = orders
        self.inbounds = inbounds
        self.outbounds = outbounds
        self.demands = demands
        self.get_predictor = get_predictor

    def predict(
        self, product_id: int, target_date: date, *, as_of: date | None = None
    ) -> Demand:
        product = self.products.get(product_id)
        if product is None:
            raise NotFoundError("존재하지 않는 상품입니다.")

        week_start = get_week_start(target_date)
        if week_start < date.min + timedelta(weeks=4):
            raise DemandInputError("직전 4주를 집계할 수 없는 날짜입니다.")
        today = as_of or business_today()
        last_allowed = today + timedelta(days=1) if today.weekday() == 6 else today
        if week_start > last_allowed:
            raise DemandInputError("직전 주차 실적이 아직 없는 주는 예측할 수 없습니다.")
        predictor = self.get_predictor()
        bounds = predictor.order_bounds.get(product.product_code)
        if bounds is None:
            raise DemandInputError("학습 데이터에 상품별 주문량 기준이 없는 상품입니다.")

        history = self._build_history(product, week_start)
        prediction = predictor.predict(build_features(history, bounds))
        return Demand(
            product_id=product_id,
            date=datetime.combine(week_start, time.min),
            demand_qty=max(0, round(prediction)),
        )

    def get_or_predict_for_week(
        self, product_ids: set[int], week_start: date
    ) -> tuple[list[Demand], list[tuple[int, date, str]]]:
        if not product_ids:
            return [], []

        cached = {}
        for row in self.demands.list_in_period(week_start, week_start, product_ids=product_ids):
            cached.setdefault(row.product_id, row)
        results, unavailable = [], []
        model_failure: str | None = None
        for product_id in sorted(product_ids):
            saved = cached.get(product_id)
            if saved is not None:
                results.append(saved)
            elif model_failure is not None:
                unavailable.append((product_id, week_start, model_failure))
            else:
                try:
                    forecast = self.predict(product_id, week_start)
                    results.append(self.demands.save_if_absent(forecast))
                except (DemandInputError, NotFoundError) as exc:
                    unavailable.append((product_id, week_start, str(exc)))
                except DemandModelError as exc:
                    model_failure = str(exc)
                    unavailable.append((product_id, week_start, model_failure))
        return results, unavailable

    def _build_history(self, product: Product, week_start: date) -> DemandHistory:
        first_week = week_start - timedelta(weeks=4)
        previous_sunday = week_start - timedelta(days=1)
        first_order = self.orders.first_order_date(product.id, first_week + timedelta(days=6))
        if first_order is None:
            raise DemandInputError("예측에 필요한 직전 4주 주문 이력이 부족합니다.")

        first_recorded_week = get_week_start(first_order)
        totals = self.orders.weekly_totals(product.id, first_recorded_week, previous_sunday)
        earlier_weeks = (first_week - first_recorded_week).days // 7
        return DemandHistory(
            product_code=product.product_code,
            category=product.category,
            brand=self._resolve_brand(product.id, previous_sunday),
            week_start=week_start,
            weekly_orders=(
                totals.get(week_start - timedelta(weeks=1), 0),
                totals.get(week_start - timedelta(weeks=2), 0),
                totals.get(week_start - timedelta(weeks=3), 0),
                totals.get(first_week, 0),
            ),
            earlier_weekly_orders=tuple(
                totals.get(first_recorded_week + timedelta(weeks=offset), 0)
                for offset in range(earlier_weeks)
            ),
            previous_stock=self._calculate_stock(product, week_start),
            previous_outbound=self.outbounds.sum_qty(
                product.id, week_start - timedelta(weeks=1), previous_sunday,
                outbound_type=OutboundType.SALE,
            ),
        )

    def _calculate_stock(self, product: Product, week_start: date) -> int:
        stock = (
            product.product_qty
            - self.inbounds.sum_qty(product.id, week_start)
            + self.outbounds.sum_qty(product.id, week_start)
        )
        if stock < 0:
            raise DemandInputError("입출고 이력으로 직전 주말 재고를 복원할 수 없습니다.")
        return stock

    def _resolve_brand(self, product_id: int, end_date: date) -> str | None:
        prefix = "브랜드사_"
        brands = {
            name.removeprefix(prefix)
            for name in self.inbounds.list_seller_names(product_id, end_date)
            if name.startswith(prefix) and name != prefix
        }
        return next(iter(brands)) if len(brands) == 1 else None
