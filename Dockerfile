FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for OpenCV / EasyOCR
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r backend/requirements.txt

COPY backend/ ./backend/
COPY model/ ./model/

# Render injects $PORT automatically; Hugging Face Spaces defaults to 7860
ENV PORT=7860
EXPOSE 7860

CMD ["sh", "-c", "uvicorn backend.api:app --host 0.0.0.0 --port ${PORT:-7860}"]
