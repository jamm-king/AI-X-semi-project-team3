import json
from math import isfinite
from pathlib import Path

from app.ml.features import CATEGORICAL_COLUMNS


class DemandModelError(RuntimeError):
    pass


class DemandPredictor:
    def __init__(self, model_path: Path, encoder_path: Path, bounds_path: Path):
        try:
            import joblib

            self.model = joblib.load(model_path)
            self.encoder = joblib.load(encoder_path)
            self.order_bounds = {
                code: (float(lower), float(upper))
                for code, (lower, upper) in json.loads(
                    bounds_path.read_text(encoding="utf-8")
                ).items()
            }
            self.columns = list(self.model.feature_names_in_)
            if tuple(self.encoder.feature_names_in_) != CATEGORICAL_COLUMNS:
                raise ValueError("수요 예측 인코더의 입력 항목이 학습 시 사용한 항목과 일치하지 않습니다.")
            if self.encoder.handle_unknown != "ignore":
                raise ValueError("수요 예측 인코더가 학습에 없던 범주를 무시하도록 설정되어 있지 않습니다.")
            if set(self.order_bounds) != set(self.encoder.categories_[0]):
                raise ValueError("상품별 주문량 하한·상한이 설정된 상품 목록이 학습에 사용한 상품 목록과 일치하지 않습니다.")
            if any(
                not (isfinite(lower) and isfinite(upper) and lower <= upper)
                for lower, upper in self.order_bounds.values()
            ):
                raise ValueError("상품별 주문량의 하한 또는 상한이 유효하지 않습니다.")
        except Exception as exc:
            raise DemandModelError("수요 예측 모델 파일을 불러올 수 없습니다.") from exc

    def predict(self, features: dict[str, str | int | float]) -> float:
        try:
            prediction = float(self.model.predict(self._transform(features))[0])
            if not isfinite(prediction):
                raise ValueError("수요 예측 결과가 유한한 숫자가 아닙니다.")
            return prediction
        except Exception as exc:
            raise DemandModelError("수요 예측 모델을 실행할 수 없습니다.") from exc

    def _transform(self, features: dict[str, str | int | float]):
        import pandas as pd

        frame = pd.DataFrame([features])
        categories = list(CATEGORICAL_COLUMNS)
        encoded = self.encoder.transform(frame[categories])
        combined = pd.concat([frame.drop(columns=categories), encoded], axis=1)
        if not combined.columns.is_unique or set(combined.columns) != set(self.columns):
            raise ValueError("수요 예측 모델의 입력 항목이 학습 시 사용한 항목과 일치하지 않습니다.")
        return combined.loc[:, self.columns]
