from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.images import get_local_uploader
from app.routers import api_router
from config import settings

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"], # 추후 변경
    allow_credentials=True, # 쿠키허용
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/healthz", include_in_schema=False)
def health_check():
    return {"status": "ok"}


app.include_router(api_router, prefix=settings.API_PREFIX)

local_uploader = get_local_uploader()
if local_uploader is not None:
    local_uploader.root.mkdir(parents=True, exist_ok=True)
    app.mount(
        local_uploader.base_url.rstrip("/"),
        StaticFiles(directory=local_uploader.root),
        name="uploads",
    )
