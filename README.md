# IoT Digital Twin — UEH Campus V

Hệ thống giám sát môi trường **thuần cloud 100%** cho UEH Campus V: thu thập dữ liệu cảm biến, lọc nhiễu, dự báo chuỗi thời gian bằng **LSTM (t+1)**, phát hiện bất thường bằng **Autoencoder**, cấp REST API cho **Unity 3D**, cảnh báo & hỏi đáp qua **Telegram**, và giao diện web tĩnh trên **GitHub Pages**.

![Python](https://img.shields.io/badge/Python-3.11%2B-blue)
![PyTorch](https://img.shields.io/badge/PyTorch-CPU--only%20LSTM%20%7C%20Autoencoder-red)
![FastAPI](https://img.shields.io/badge/API-FastAPI-009688)
![Hugging Face Spaces](https://img.shields.io/badge/Backend-HF%20Space%20(16GB%20RAM)-yellow)
![GitHub Pages](https://img.shields.io/badge/Frontend-GitHub%20Pages-222222)

---

## Kiến trúc thuần cloud (tối giản)

```mermaid
flowchart LR
    GS[Google Sheets CSV] --> HF["Hugging Face Space (Docker, port 7860)<br/>1 process uvicorn + PyTorch CPU-only"]
    HF --> UNITY[Unity 3D Client]
    HF --> CF["Cloudflare Worker<br/>(proxy api.telegram.org)"] --> TG[Telegram Bot]
    HF --> GROQ["Groq LLM (/ask)"]
    GP["GitHub Pages (docs/)<br/>index.html + control.html"] --> HF
    MQTT["HiveMQ Cloud (tùy chọn)"] --> MW["mqtt_worker.py"] --> SB[Supabase]
```

### Phân tách vai trò rõ ràng

| Thành phần | Nơi chạy | Nhiệm vụ |
|---|---|---|
| **Web Dashboard & Remote Control** (`docs/`) | **GitHub Pages** (free, không sleep) | Hiển thị `/health`, dự báo `t+1`, heatmap PNG, và bảng điều khiển Unity (`/command`) |
| **Backend duy nhất** (`api_server.py`) | **Hugging Face Space (Docker, 16 GB RAM free)** | Kéo & làm sạch CSV, chạy LSTM + Autoencoder, cấp REST API cho Unity & Web, chạy Telegram bot + cảnh báo |
| **Telegram Proxy** | **Cloudflare Worker** (`deploy/cloudflare-telegram-proxy.js`) | Chuyển tiếp tới `api.telegram.org` để tránh HF Space/AWS chặn hoặc treo TLS |
| **Streamlit / MQTT** | Tùy chọn (`docker-compose.yml` profile) | Không chạy mặc định trên HF Space để giữ container siêu gọn |

> **Gọn hơn bản cũ như thế nào?**  
> Không còn `nginx`, không còn `supervisord`, không còn nhồi Streamlit vào chung container HF Space — chỉ chạy **1 process `uvicorn`** trên cổng `7860` với **PyTorch CPU-only**.

---

## Đường dẫn live (Frontend — GitHub Pages)

- **Dashboard:** https://digitaltwiniscm-ueh.github.io/DigitalTwin/
- **Unity Remote Control:** https://digitaltwiniscm-ueh.github.io/DigitalTwin/control.html

Truyền `?api=https://<your-space>.hf.space` trên URL để chia sẻ link đã gắn sẵn backend cho cả team.

---

## Triển khai Cloud mới (3 bước)

### 1. Deploy Cloudflare Worker (proxy Telegram — 1 phút)
1. Vào [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages → Create Worker**.
2. Dán toàn bộ nội dung file [deploy/cloudflare-telegram-proxy.js](deploy/cloudflare-telegram-proxy.js) rồi bấm **Deploy**.
3. Lưu lại URL dạng `https://<worker>.<subdomain>.workers.dev`.
   *(Khuyên thêm env var `ALLOWED_BOT_PREFIX` = `/bot<token_id>:` trên Cloudflare để chỉ bot của bạn dùng được proxy này.)*

### 2. Tạo Hugging Face Space (Backend — miễn phí 16 GB RAM)
1. Tạo Space mới trên [huggingface.co/new-space](https://huggingface.co/new-space): chọn **SDK = Docker** (Blank), Visibility = Public.
2. Vào **Space Settings → Variables and secrets**, thêm các Secrets:
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
   - `TELEGRAM_API_URL` = URL Cloudflare Worker ở bước 1
   - `GROQ_API_KEY` *(tùy chọn, cho lệnh `/ask`)*
   - `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` *(tùy chọn, ghi log)*
   - `CSV_URL` *(tùy chọn, nếu muốn đổi Google Sheets)*
3. Vào **GitHub Repo → Settings → Secrets and variables → Actions**:
   - **Secrets:** thêm `HF_TOKEN` (token Hugging Face có quyền `Write`).
   - **Variables:** thêm `HF_SPACE_ID` (dạng `<hf-username>/<space-name>`).
4. Chạy tab **Actions → Sync Backend to Hugging Face Space → Run workflow** (sau này mỗi khi push code lên `main` sẽ tự sync, kèm `deploy/hf-space-README.md` tự động!).

### 3. Kết nối Frontend & Unity vào Space mới
- Lấy URL Space dạng `https://<hf-username>-<space-name>.hf.space`.
- Mở GitHub Pages, dán URL vào ô **Backend API URL** (hoặc set `DEFAULT_CLOUD_API_URL` trong `docs/index.html` & `docs/control.html` để mặc định sẵn cho mọi người).
- Trên Unity (`UnityInferenceClient.cs`), set `Api Base Url` = URL HTTPS của Space. Xem chi tiết tại [unity_integration/UNITY_SETUP.md](unity_integration/UNITY_SETUP.md).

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

---

## Chạy test / dev (tùy chọn)

```bash
pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.4.0"
pip install -r requirements-core.txt pytest httpx
pytest -v
```

Hoặc chạy thử bằng Docker: `docker compose up -d --build` (cổng `7860`).
