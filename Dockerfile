# One image for Render: the built web app plus the API that serves it, on one address.
# Prices come from backend/data/snapshot.db.gz (python -m app.snapshot), committed with each deploy.

FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
# ffmpeg turns the spoken answer (MP3) into OGG/Opus, which WhatsApp shows as a voice note (language/tts.py)
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
RUN gunzip data/snapshot.db.gz
COPY --from=web /web/dist /app/frontend/dist
# MALLOC_ARENA_MAX: glibc keeps a memory arena per thread and rarely gives it back; 2 keeps RSS near what's in use
ENV DB_PATH=data/snapshot.db PYTHONUNBUFFERED=1 MALLOC_ARENA_MAX=2
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
