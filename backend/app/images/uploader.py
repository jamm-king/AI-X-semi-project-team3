import uuid
from abc import ABC, abstractmethod
from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError

FORMATS = {"JPEG": "jpg", "PNG": "png", "GIF": "gif"}
CONTENT_TYPES = {"jpg": "image/jpeg", "png": "image/png", "gif": "image/gif"}
MAX_BYTES = 5 * 1024 * 1024
MAX_SIDE = 1600


class ImageError(ValueError):
    pass


class ImageStorageError(RuntimeError):
    pass


def prepare(data: bytes) -> tuple[bytes, str]:
    if not data:
        raise ImageError("빈 파일입니다.")
    if len(data) > MAX_BYTES:
        raise ImageError("사진은 5MB 까지 올릴 수 있습니다.")
    try:
        with Image.open(BytesIO(data)) as probe:
            probe.verify()
        image = Image.open(BytesIO(data))
        image.load()
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError):
        raise ImageError("jpeg · png · gif 사진만 올릴 수 있습니다.") from None

    fmt = image.format
    if fmt not in FORMATS:
        raise ImageError("jpeg · png · gif 사진만 올릴 수 있습니다.")
    ext = FORMATS[fmt]

    if max(image.size) <= MAX_SIDE or getattr(image, "is_animated", False):
        return data, ext

    image = ImageOps.exif_transpose(image)
    image.thumbnail((MAX_SIDE, MAX_SIDE))
    out = BytesIO()
    if fmt == "JPEG":
        if image.mode not in ("RGB", "L"):
            image = image.convert("RGB")
        image.save(out, "JPEG", quality=85)
    else:
        image.save(out, fmt)
    return out.getvalue(), ext


class ImageUploader(ABC):
    prefix = "products/"

    def upload(self, data: bytes) -> str:
        body, ext = prepare(data)
        key = f"{self.prefix}{uuid.uuid4().hex}.{ext}"
        self._put(key, body, CONTENT_TYPES[ext])
        return key

    @abstractmethod
    def _put(self, key: str, body: bytes, content_type: str) -> None: ...

    @abstractmethod
    def url(self, key: str) -> str: ...

    @abstractmethod
    def delete(self, key: str) -> None: ...
