from fastapi import APIRouter

from app.routers import auth, buyer, inbound, order, outbound, product, seller, upload, dashboard, simulation

# 모든 라우터를 하나로 묶는 통합 라우터
api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(product.router)
api_router.include_router(order.router)
api_router.include_router(buyer.router)
api_router.include_router(seller.router)
api_router.include_router(inbound.router)
api_router.include_router(outbound.router)
api_router.include_router(upload.router)
api_router.include_router(dashboard.router)
api_router.include_router(simulation.router)
