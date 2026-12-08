from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import api_router  

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"], # 추후 변경
    allow_credentials=True, # 쿠키허용
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)