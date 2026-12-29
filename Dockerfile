FROM node:22-alpine AS frontend

WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
COPY --from=frontend /frontend/dist ./frontend/dist

#Indexe ChromaDB au build à partir des embeddings pré-calculés (data/embeddings.json) : démarrage rapide, sans clé API
RUN python ingest.py --from-cache

EXPOSE 8500

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8500}"]
