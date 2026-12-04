from fastapi import FastAPI
from app.routers import api_router  # 👈 __init__.py에서 묶어둔 통합 라우터만 가져옴!

app = FastAPI()

# 모든 도메인 라우터(auth, product, order 등) 한 방에 등록!
app.include_router(api_router)
