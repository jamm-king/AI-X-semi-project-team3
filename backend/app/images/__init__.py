import os

from app.images.local import LocalImageUploader
from app.images.s3 import S3ImageUploader
from app.images.uploader import (
    MAX_BYTES,
    MAX_SIDE,
    ImageError,
    ImageStorageError,
    ImageUploader,
)


def get_local_uploader() -> LocalImageUploader | None:
    if os.getenv("IMAGE_STORAGE", "local") == "s3":
        return None
    return LocalImageUploader(os.getenv("IMAGE_LOCAL_DIR", "./uploads"))


def get_uploader() -> ImageUploader:
    local_uploader = get_local_uploader()
    if local_uploader is not None:
        return local_uploader
    return S3ImageUploader(os.environ["IMAGE_BUCKET"])


__all__ = [
    "MAX_BYTES",
    "MAX_SIDE",
    "ImageError",
    "ImageStorageError",
    "ImageUploader",
    "LocalImageUploader",
    "S3ImageUploader",
    "get_uploader",
]
