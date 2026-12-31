FROM python:3.11-slim

WORKDIR /app
ENV PYTHONPATH=/app \
    PYTHONUNBUFFERED=1 \
    APP_MODE=combined \
    PORT=7860 \
    FORCE_IPV4=1

# Install CPU-only PyTorch first to keep the image small (~4x smaller than CUDA wheel)
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu "torch>=2.4.0"

COPY requirements-core.txt .
RUN pip install --no-cache-dir -r requirements-core.txt

COPY . .

# Hugging Face Spaces run containers as non-root (uid 1000); ensure artifacts dir is writable
RUN mkdir -p /app/artifacts/videos && chmod -R 777 /app/artifacts

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"7860\")}/health', timeout=4)" || exit 1

# Single lightweight FastAPI process (no nginx / supervisord / Streamlit)
CMD ["sh", "-c", "exec uvicorn api_server:app --host 0.0.0.0 --port ${PORT:-7860}"]
