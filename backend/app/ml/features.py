from dataclasses import dataclass
from datetime import date, timedelta


CATEGORICAL_COLUMNS = ("상품코드", "카테고리", "브랜드")
UNKNOWN_CATEGORY = "__UNKNOWN__"


@dataclass(frozen=True)
class DemandHistory:
    product_code: str
    category: str | None
    brand: str | None
    week_start: date
    weekly_orders: tuple[float, float, float, float]
    previous_stock: int
    previous_outbound: int
    earlier_weekly_orders: tuple[float, ...] = ()


def get_week_start(target_date: date) -> date:
    return target_date - timedelta(days=target_date.weekday())


def build_features(
    history: DemandHistory, order_bounds: tuple[float, float]
) -> dict[str, str | int | float]:
    import pandas as pd

    lower, upper = order_bounds
    chronological = (*history.earlier_weekly_orders, *reversed(history.weekly_orders))
    orders = pd.Series(chronological, dtype=float).clip(lower=lower, upper=upper)
    lag4, lag3, lag2, lag1 = map(float, orders.iloc[-4:])
    window = orders.rolling(4)
    mean4 = float(window.mean().iloc[-1])
    mean2 = float(orders.rolling(2).mean().iloc[-1])
    return {
        "상품코드": history.product_code,
        "카테고리": history.category or UNKNOWN_CATEGORY,
        "브랜드": history.brand or UNKNOWN_CATEGORY,
        "월": history.week_start.month,
        "주차": history.week_start.isocalendar().week,
        "판매주문_lag1": lag1,
        "판매주문_lag2": lag2,
        "판매주문_lag3": lag3,
        "판매주문_lag4": lag4,
        "판매주문_roll4_mean": mean4,
        "판매주문_roll4_std": float(window.std().iloc[-1]),
        "판매주문_diff1": lag1 - lag2,
        "추세비율_2주_4주": mean2 / mean4 if mean4 > 0 else 1.0,
        "직전_주말_기말재고": history.previous_stock,
        "직전_주간_출고수량": history.previous_outbound,
        "직전_재고_출고비": (
            history.previous_stock / history.previous_outbound
            if history.previous_outbound > 0
            else 0.0
        ),
    }
