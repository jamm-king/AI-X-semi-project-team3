from pathlib import Path

from app.images.uploader import ImageStorageError, ImageUploader


class LocalImageUploader(ImageUploader):
    def __init__(self, root: Path | str, base_url: str = "/uploads/") -> None:
        self.root = Path(root)
        self.base_url = base_url

    def _put(self, key: str, body: bytes, content_type: str) -> None:
        path = self.root / key
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(body)
        except OSError as e:
            raise ImageStorageError("사진을 저장하지 못했습니다.") from e

    def url(self, key: str) -> str:
        return self.base_url + key

    def delete(self, key: str) -> None:
        try:
            (self.root / key).unlink(missing_ok=True)
        except OSError as e:
            raise ImageStorageError("사진을 지우지 못했습니다.") from e
