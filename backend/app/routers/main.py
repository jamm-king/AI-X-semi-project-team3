from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.images import get_local_uploader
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

local_uploader = get_local_uploader()
if local_uploader is not None:
    local_uploader.root.mkdir(parents=True, exist_ok=True)
    app.mount(
        local_uploader.base_url.rstrip("/"),
        StaticFiles(directory=local_uploader.root),
        name="uploads",
    )
