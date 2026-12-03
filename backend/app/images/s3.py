from app.images.uploader import ImageStorageError, ImageUploader


class S3ImageUploader(ImageUploader):
    def __init__(self, bucket: str, client=None, expires: int = 3600) -> None:
        if client is None:
            import boto3

            client = boto3.client("s3")
        self.bucket = bucket
        self.client = client
        self.expires = expires

    def _put(self, key: str, body: bytes, content_type: str) -> None:
        try:
            self.client.put_object(
                Bucket=self.bucket, Key=key, Body=body, ContentType=content_type
            )
        except Exception as e:
            raise ImageStorageError(
                "사진 저장소에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요."
            ) from e

    def url(self, key: str) -> str:
        try:
            return self.client.generate_presigned_url(
                "get_object",
                Params={"Bucket": self.bucket, "Key": key},
                ExpiresIn=self.expires,
            )
        except Exception as e:
            raise ImageStorageError("사진 주소 생성 실패") from e

    def delete(self, key: str) -> None:
        try:
            self.client.delete_object(Bucket=self.bucket, Key=key)
        except Exception as e:
            raise ImageStorageError("사진 삭제 실패") from e
