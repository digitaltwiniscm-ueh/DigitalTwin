---
title: DigitalTwin Backend
emoji: 🏫
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# DigitalTwin Backend (FastAPI + PyTorch + Telegram)

Single-process backend running on Hugging Face Space (Docker, port `7860`).

- Frontend dashboard & Unity remote control are hosted on **GitHub Pages**:
  https://digitaltwiniscm-ueh.github.io/DigitalTwin/
- API docs: `/docs`
- Health check: `/health`
- Unity prediction endpoint: `/unity/predict?module=M1`

Configure Space **Secrets** (Settings -> Variables and secrets):
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`
- `TELEGRAM_API_URL` (your Cloudflare Worker URL, e.g. `https://<worker>.<subdomain>.workers.dev`)
- `GROQ_API_KEY` (optional, for `/ask`)
- `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (optional logging)
- `CSV_URL` (optional override)
