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


def get_uploader() -> ImageUploader:
    if os.getenv("IMAGE_STORAGE", "local") == "s3":
        return S3ImageUploader(os.environ["IMAGE_BUCKET"])
    return LocalImageUploader(os.getenv("IMAGE_LOCAL_DIR", "./uploads"))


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
