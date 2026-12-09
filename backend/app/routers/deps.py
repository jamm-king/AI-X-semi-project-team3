from functools import lru_cache
from threading import Lock
from typing import Annotated, TypeVar

from fastapi import Depends
from sqlalchemy.orm import Session

from app.uploads import FileProcessor
from app.db import get_db
from app.ml.predictor import DemandPredictor
from app.repositories.base import BaseRepository
from app.repositories.buyer import BuyerRepository
from app.repositories.demand import DemandRepository
from app.repositories.inbound import InboundRepository
from app.repositories.order import OrderRepository
from app.repositories.outbound import OutboundRepository
from app.repositories.product import ProductRepository
from app.repositories.seller import SellerRepository
from app.routers.auth import get_current_user
from app.services.demand import DemandService
from config import settings

RepoT = TypeVar("RepoT", bound=BaseRepository)


# 어떤 Repository 클래스든 넣으면 자동으로 (db, user_id)를 채워서 만들어 줌
def repo_dep(repo_cls: type[RepoT]):
    def _get_repo(
        db: Session = Depends(get_db),
        current_user=Depends(get_current_user),
    ) -> RepoT:
        return repo_cls(session=db, user_id=current_user.id)

    return Annotated[repo_cls, Depends(_get_repo)]


# 별칭등록
ProductRepoDep = repo_dep(ProductRepository)
OrderRepoDep = repo_dep(OrderRepository)
BuyerRepoDep = repo_dep(BuyerRepository)
SellerRepoDep = repo_dep(SellerRepository)
InboundRepoDep = repo_dep(InboundRepository)
OutboundRepoDep = repo_dep(OutboundRepository)
ProcessorDep = repo_dep(FileProcessor)
DemandRepoDep = repo_dep(DemandRepository)


_predictor_lock = Lock()


@lru_cache(maxsize=1)
def _load_predictor() -> DemandPredictor:
    ai_dir = settings.AI_DIR
    return DemandPredictor(
        ai_dir / "hgb_model.pkl",
        ai_dir / "encoder.pkl",
        ai_dir / "iqr_bounds.json",
    )


def _get_predictor() -> DemandPredictor:
    with _predictor_lock:
        return _load_predictor()


def get_demand_service(
    products: ProductRepoDep,
    orders: OrderRepoDep,
    inbounds: InboundRepoDep,
    outbounds: OutboundRepoDep,
    demands: DemandRepoDep,
) -> DemandService:
    return DemandService(products, orders, inbounds, outbounds, demands, _get_predictor)


DemandServiceDep = Annotated[DemandService, Depends(get_demand_service)]
