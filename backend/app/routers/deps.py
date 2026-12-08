# 공통 의존성 파일
from typing import Annotated, TypeVar

from fastapi import Depends
from sqlalchemy.orm import Session

from app.uploads import FileProcessor
from app.db import get_db
from app.repositories.base import BaseRepository
from app.repositories.buyer import BuyerRepository
from app.repositories.inbound import InboundRepository
from app.repositories.order import OrderRepository
from app.repositories.outbound import OutboundRepository
from app.repositories.product import ProductRepository
from app.repositories.seller import SellerRepository
from app.routers.auth import get_current_user
from app.repositories.demand import DemandRepository  # 확인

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
DemandRepoDep = repo_dep(DemandRepository) # 확인