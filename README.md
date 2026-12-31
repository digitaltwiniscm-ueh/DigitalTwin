# IoT Digital Twin — UEH Campus V

Hệ thống giám sát môi trường thông minh cho UEH Campus V: thu thập dữ liệu cảm biến, lọc nhiễu, dự báo chuỗi thời gian bằng **LSTM (t+1)**, phát hiện bất thường bằng **Autoencoder**, cấp REST API cho **Unity 3D**, cảnh báo & hỏi đáp qua **Telegram**, và giao diện web tĩnh trên **GitHub Pages**.

![Python](https://img.shields.io/badge/Python-3.11%2B-blue)
![PyTorch](https://img.shields.io/badge/PyTorch-CPU--only%20LSTM%20%7C%20Autoencoder-red)
![FastAPI](https://img.shields.io/badge/API-FastAPI-009688)
![Docker](https://img.shields.io/badge/Deployment-Docker%20Compose-2496ED)
![GitHub Pages](https://img.shields.io/badge/Frontend-GitHub%20Pages-222222)

---

## Kiến trúc tối giản mới

Đã loại bỏ **Hugging Face Space**, **Cloudflare Worker**, **nginx** và **supervisord**:

```mermaid
flowchart LR
    GS[Google Sheets CSV] --> BE["Backend (1 container FastAPI)<br/>APP_MODE=combined"]
    BE --> UNITY[Unity 3D Client]
    BE --> TG["Telegram Bot<br/>(gọi thẳng api.telegram.org)"]
    BE --> GROQ["Groq LLM (/ask)"]
    GP["GitHub Pages (docs/)<br/>index.html + control.html"] --> BE
    MQTT["HiveMQ Cloud (tùy chọn)"] --> MW["mqtt_worker.py"] --> SB[Supabase]
```

### Phân tách vai trò rõ ràng

| Thành phần | Nơi chạy | Nhiệm vụ |
|---|---|---|
| **Web Dashboard & Remote Control** (`docs/`) | **GitHub Pages** (miễn phí, không cần server) | Xem trạng thái `/health`, dự báo `t+1`, heatmap PNG, và bảng điều khiển Unity (`/command`) |
| **Backend duy nhất** (`api_server.py`) | **1 Docker container** (VPS / máy lab / Railway / Render) | Kéo & làm sạch CSV, chạy LSTM + Autoencoder, cấp REST API cho Unity & Web, chạy Telegram bot + cảnh báo định kỳ |
| **Streamlit Dashboard** (`app.py`, tùy chọn) | Local (`--profile streamlit`) | Phân tích sâu residual, rolling MAE/RMSE, Monte Carlo Dropout |
| **MQTT Worker** (`mqtt_worker.py`, tùy chọn) | `--profile mqtt` | Nhận dữ liệu từ HiveMQ Cloud và ghi vào Supabase (tách rời khỏi luồng CSV/LSTM) |

> **Tại sao bỏ được Cloudflare Worker?**  
> Trước đây phải qua Cloudflare Worker chỉ vì Hugging Face Space chặn/treo TLS tới `api.telegram.org`. Khi chạy trên VPS / Railway / Render / máy lab thông thường, backend gọi thẳng `https://api.telegram.org` — không cần proxy trung gian nữa.

---

## Chạy nhanh

### Cách 1: Docker Compose (khuyên dùng — 1 lệnh)

```bash
cp .env.example .env
# Điền TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, GROQ_API_KEY nếu dùng (để trống nếu chỉ chạy API)
docker compose up -d --build
```

- API: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`
- Unity Remote Control (phục vụ sẵn): `http://localhost:8000/control`

Các profile tùy chọn:

```bash
# Bật thêm MQTT worker (HiveMQ -> Supabase)
docker compose --profile mqtt up -d

# Bật thêm Streamlit dashboard phân tích model
docker compose --profile streamlit up -d
```

> **Dockerfile mới dùng PyTorch CPU-only** (`requirements-core.txt`) nên image nhỏ gọn hơn nhiều so với bản CUDA cũ, build nhanh và chạy tốt trên server RAM 1–2 GB.

### Cách 2: Chạy trực tiếp trên máy (dev)

```bash
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install -r requirements-core.txt
pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.4.0"

cp .env.example .env
uvicorn api_server:app --host 0.0.0.0 --port 8000
```

Nếu muốn chạy kèm `app.py` (Streamlit), cài `pip install -r requirements.txt` rồi chạy `streamlit run app.py --server.port 8503`.

---

## Bật GitHub Pages (Frontend tĩnh)

1. Vào **Settings → Pages** của repo `digitaltwiniscm-ueh/DigitalTwin`.
2. Ở mục **Build and deployment → Source**, chọn **GitHub Actions**.
3. Sau khi merge vào `main`, workflow [.github/workflows/pages.yml](.github/workflows/pages.yml) sẽ tự deploy thư mục `docs/`:
   - Dashboard: `https://digitaltwiniscm-ueh.github.io/DigitalTwin/`
   - Unity Remote Control: `https://digitaltwiniscm-ueh.github.io/DigitalTwin/control.html`
4. Mở trang web và dán URL HTTPS của backend vào ô **Backend API URL** (hoặc chia sẻ thẳng link `?api=https://your-backend-url`).

> **Lưu ý HTTPS (Mixed Content):** GitHub Pages chạy trên `https://`, nên trình duyệt chỉ cho gọi backend qua `https://...` (hoặc `http://127.0.0.1:8000` khi test máy cá nhân). Nếu deploy trên Railway / Render / Fly.io thì mặc định đã có HTTPS sẵn.

---

## REST API chính

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/` | Danh sách endpoint nhanh |
| `GET` | `/health` | Trạng thái service, model sẵn sàng, tuổi dữ liệu, cache rows, luồng fetch/Telegram |
| `GET` | `/latest` | Bản ghi cảm biến mới nhất đã làm sạch |
| `GET` | `/latest_hour` / `/latest_day` / `/latest_7_days` | Dữ liệu lịch sử gần đây |
| `GET` | `/predict/latest?module=M1` | Dự báo `t+1` mới nhất |
| `GET` | `/unity/predict?module=M1` | Payload gọn cho Unity 3D (`features[]`) |
| `GET` | `/unity/predict/all` | Payload dự báo tất cả module |
| `GET` | `/heatmap/{metric}` | Ảnh PNG heatmap (`temp`, `humid`, `co2`, `tvoc`) |
| `GET` / `POST` | `/command` | Nhận / gửi lệnh điều khiển view cho Unity |
| `GET` | `/control` | Giao diện Unity Remote Control (`docs/control.html`) |
| `POST` | `/retrain` | Huấn luyện lại LSTM ngay từ dữ liệu mới nhất |

Chi tiết tích hợp Unity: xem [unity_integration/UNITY_SETUP.md](unity_integration/UNITY_SETUP.md).

---

## Biến môi trường

Xem đầy đủ trong [.env.example](.env.example). Mọi tích hợp ngoài đều là **tùy chọn**:

- `CSV_URL`, `CHECKPOINT_PATH`: ghi đè nguồn CSV hoặc đường dẫn model checkpoint.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`: bật cảnh báo & bot Telegram (không cần `TELEGRAM_API_URL` trừ khi host chặn Telegram).
- `GROQ_API_KEY`: bật lệnh hỏi đáp `/ask` trên Telegram.
- `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`: ghi log cảnh báo/heartbeat (tùy chọn).
- `HIVEMQ_HOST`, `HIVEMQ_PORT`, `HIVEMQ_USER`, `HIVEMQ_PASS`: chỉ cần cho `mqtt_worker.py`.
- `HF_TOKEN`, `HF_ASSET_REPO`: tùy chọn cũ để tải ảnh `campus_3d*.png` / lưu video lên Hugging Face Dataset; để trống sẽ tự dùng grid fallback và lưu video local trong `artifacts/videos/`.

---

## Kiểm thử

```bash
pytest -v
```

Workflow [.github/workflows/ci.yml](.github/workflows/ci.yml) tự chạy bộ test API trên mỗi PR và lần push vào `main`.
