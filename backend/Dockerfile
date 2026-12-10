FROM python:3.13-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    API_PREFIX=/api \
    COOKIE_SECURE=false \
    IMAGE_STORAGE=s3 \
    AI_DIR=/app/ai

COPY requirements-db.txt ./
RUN python -m pip install --no-cache-dir -r requirements-db.txt

COPY config.py ./
COPY app/ ./app/
COPY ai/hgb_model.pkl ai/encoder.pkl ai/iqr_bounds.json ./ai/

EXPOSE 8000
CMD ["uvicorn", "app.routers.main:app", "--host", "0.0.0.0", "--port", "8000"]
