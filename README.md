---
title: IoT Digital Twin Dashboard
emoji: 🏭
colorFrom: indigo
colorTo: blue
sdk: docker
app_file: app.py
pinned: false
---

# IoT Digital Twin — Campus Environmental Monitoring

An AI-enabled environmental monitoring system developed for UEH Campus V. The project brings together sensor-data ingestion, data-quality controls, multivariate time-series forecasting, anomaly detection, a monitoring dashboard, and operational interfaces.

The system exposes forecasts through a REST API for external clients, including a Unity 3D Digital Twin interface.

[Open the Hugging Face Space](https://huggingface.co/spaces/Nhatminh1234/IoT-DigitalTwin-Backend)

![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![PyTorch](https://img.shields.io/badge/PyTorch-LSTM%20%7C%20Autoencoder-red)
![FastAPI](https://img.shields.io/badge/API-FastAPI-009688)
![Streamlit](https://img.shields.io/badge/Dashboard-Streamlit-FF4B4B)
![Docker](https://img.shields.io/badge/Deployment-Docker-2496ED)
![Hugging Face Spaces](https://img.shields.io/badge/Hosted%20on-Hugging%20Face-yellow)

---

## At a glance

- **Telemetry ingestion:** Retrieves sensor readings from a Google Sheets CSV source, normalizes heterogeneous columns, and aligns readings into a multivariate time series.
- **Data quality:** Screens flatline-like sensor behavior and statistical spikes before repairing missing values.
- **Forecasting:** Uses a differenced multivariate LSTM for one-step-ahead sensor prediction.
- **Model monitoring:** Evaluates historical predictions with residual diagnostics, rolling error metrics, and Monte Carlo Dropout-based uncertainty estimates.
- **Anomaly detection:** Adds an autoencoder-based reconstruction-error detector with feature-level attribution.
- **Operational interfaces:** Provides a Streamlit dashboard, FastAPI endpoints, a Telegram bot, and a Unity REST client.
- **Additional ingestion path:** Includes a separate HiveMQ MQTT worker that batches sensor records into Supabase.

## System architecture

The primary forecasting and dashboard path currently uses Google Sheets as its source. The MQTT-to-Supabase worker is a separate ingestion path and is not wired into the LSTM inference data source.

```mermaid
flowchart TD
    A[Google Sheets CSV] --> B[DataFetcher]
    B --> C[Schema normalization]
    C --> D[DataQualityGate]
    D --> E[Clean multivariate time series]
    E --> F[InferenceAPIService]

    F --> G[LSTM forecaster]
    F --> H[Autoencoder anomaly detector]
    F --> I[Rule-based sensor checks]
    F --> J[Cached sensor context]

    G --> K[FastAPI REST endpoints]
    H --> L[Anomaly alerts]
    I --> L
    J --> M[Telegram assistant]
    M --> N[Groq LLM]

    K --> O[Unity 3D client]
    K --> P[External API clients]
    E --> Q[Streamlit dashboard]

    R[HiveMQ Cloud] --> S[MQTT worker]
    S --> T[Supabase]
```

### Main components

| Component | Implementation | Responsibility |
|---|---|---|
| Data ingestion | `DataFetcher` | Fetches the source CSV with retry-aware HTTP access, parses timestamps, normalizes sensor fields, and pivots device-level records into a wide time-series schema |
| Data quality | `DataQualityGate` | Detects low-variance flatline segments, removes z-score outliers, interpolates missing values, and reports cleaning actions |
| Forecasting | `DeepTimeSeriesPredictor` | Trains and serves a multivariate LSTM using first-order differencing and per-channel standardization |
| Model evaluation | `ModelEvaluator` | Aligns historical predictions with observations and computes residual, rolling-error, and uncertainty-interval diagnostics |
| Anomaly detection | `AnomalyDetector` | Scores sensor windows using autoencoder reconstruction error and reports the channels contributing most to the error |
| API service | `InferenceAPIService` + FastAPI | Coordinates background data refresh, model readiness, predictions, alerting, and REST responses |
| Dashboard | Streamlit + Plotly | Displays sensor forecasts, historical evaluation, model-health diagnostics, and prediction logs |
| AI assistant | Telegram Bot API + Groq | Answers operational questions using summaries and time-windowed context from the cleaned sensor data |
| Unity integration | C# REST client | Polls the prediction endpoint and maps feature-level forecasts into Unity UI elements |
| MQTT ingestion | HiveMQ + Supabase | Runs as a separate worker that validates, queues, and batch-upserts MQTT readings |

---

## Forecasting and model evaluation

### LSTM forecaster

The forecasting pipeline is designed for multivariate sensor time series:

1. Validate and align incoming channels with the fitted feature schema.
2. Apply first-order differencing to reduce sensitivity to changing absolute levels.
3. Standardize each channel using statistics fitted during training.
4. Build fixed-length historical windows for LSTM training and inference.
5. Predict the next time step in difference space, then reconstruct the prediction in the original sensor units.

The deployed prediction endpoint returns a **one-step-ahead forecast**. It should not be interpreted as an autoregressive multi-step forecast.

### Historical evaluation and uncertainty

Historical evaluation uses delayed one-step predictions so that each prediction is formed from preceding observations. Monte Carlo Dropout runs repeated stochastic forward passes to estimate predictive spread.

The dashboard surfaces:

- Actual versus predicted sensor trajectories
- Rolling MAE and RMSE diagnostics
- Residual distributions
- Prediction intervals derived from the estimated predictive standard deviation

These uncertainty estimates are model diagnostics, not a guarantee that intervals are statistically calibrated for every sensor or operating condition.

### Autoencoder anomaly detection

An optional autoencoder checkpoint provides a complementary anomaly signal:

- Normalize incoming sensor features using the stored training statistics.
- Compute reconstruction error over the input window.
- Compare the aggregate error with the stored anomaly threshold.
- Rank feature-level reconstruction errors to help identify which channels contribute most to the score.

The detector is initialized as a non-fatal component: the main API can continue operating if its checkpoint or metadata is unavailable.

---

## Data quality and operational monitoring

The data-quality stage applies deterministic preprocessing before model inference:

- **Flatline screening:** rolling-variance checks identify sensor values that remain unusually constant.
- **Spike filtering:** z-score screening marks extreme values for removal.
- **Missing-value repair:** linear interpolation fills recoverable gaps.
- **Schema validation:** invalid timestamps, insufficient data, and irrecoverable channels are handled before downstream inference.

The API service also coordinates rule-based sensor threshold checks, optional autoencoder alerts, Telegram notifications, operational reporting, and runtime health information.

---

## Interfaces

### Streamlit dashboard

The dashboard provides:

- Per-module sensor forecasts
- Historical actual-versus-predicted charts
- Model-health and error diagnostics
- Prediction history and logs
- Automatic refresh of the displayed data

### FastAPI

The REST API is used by the Unity client and other external consumers.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service health, data freshness, and model-readiness information |
| `GET` | `/latest` | Latest cleaned sensor readings |
| `GET` | `/latest_hour` | Recent sensor history |
| `GET` | `/latest_day` | Daily sensor history |
| `GET` | `/latest_7_days` | Extended sensor history |
| `GET` | `/predict/latest?module=M1` | Latest one-step forecast, optionally filtered by module |
| `GET` | `/unity/predict?module=M1` | Feature-level prediction payload for a Unity client |
| `GET` | `/unity/predict/all` | Grouped Unity prediction payload |
| `GET` | `/heatmap/{metric}` | Spatial heatmap image for a supported sensor metric |
| `POST` | `/retrain` | Trigger model retraining from the latest available data |

Interactive API documentation is available at `/docs` when the API is running locally.

### Unity 3D integration

The Unity integration uses HTTP REST rather than a direct MQTT connection.

- `UnityInferenceClient.cs` requests predictions from `/unity/predict`.
- The polling interval and module selection are configurable in the Unity Inspector.
- `UnityInferenceUIBinder.cs` maps the returned feature values and forecast timestamps to TextMeshPro UI fields.

See [Unity Integration Setup](unity_integration/UNITY_SETUP.md) for scene configuration.

### Telegram assistant

The Telegram bot supports sensor-status, charting, comparison, ranking, prediction, and natural-language question workflows.

The `/ask` assistant:

1. Detects the query intent (for example, current status, recent trend, or daily overview).
2. Selects a relevant time window and, when specified, a particular sensor module.
3. Builds a compact context containing pre-computed status information and recent sensor readings.
4. Sends the context and question to Groq's `llama-3.3-70b-versatile` model.
5. Uses a semantic cache to avoid repeating equivalent recent requests.

The assistant is grounded in the available sensor context; it is not a general-purpose RAG system over an external knowledge base.

---

## Data-source boundaries

There are two distinct ingestion paths in this repository:

| Path | Source | Destination | Current role |
|---|---|---|---|
| Forecasting and dashboard | Google Sheets CSV | DataFetcher → DataQualityGate → LSTM/API/dashboard | Primary source for the current forecasting and monitoring flow |
| MQTT ingestion | HiveMQ Cloud | `mqtt_worker.py` → Supabase `env_readings` | Separate ingestion worker; not currently used by the LSTM fetch pipeline |

Keeping these paths explicit avoids implying that the forecasting model is already consuming the MQTT/Supabase stream.

---

## Getting started

### Requirements

- Python 3.10+
- Git
- Internet access for the configured Google Sheets source and any enabled external services

### 1. Clone the repository

```bash
git clone https://github.com/nhatminh-115/IoT-DigitalTwin-Backend.git
cd IoT-DigitalTwin-Backend
```

### 2. Create an environment and install dependencies

```bash
python -m venv .venv
```

Activate the environment:

```powershell
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
```

```bash
# Linux / macOS
source .venv/bin/activate
```

Install packages:

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Configure optional integrations

Create a `.env` file in the repository root. Add only the credentials for services you intend to use.

```dotenv
# Telegram notifications and bot
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=

# Natural-language assistant
GROQ_API_KEY=

# Optional API logging
SUPABASE_URL=
SUPABASE_SERVICE_KEY=

# Optional MQTT-to-Supabase worker
HIVEMQ_HOST=
HIVEMQ_PORT=8883
HIVEMQ_USER=
HIVEMQ_PASS=
```

The Google Sheets CSV source is currently configured in `api_server.py` and `app.py`.

### 4. Run the API

```bash
uvicorn api_server:app --host 0.0.0.0 --port 8000
```

- API: `http://localhost:8000`
- Interactive docs: `http://localhost:8000/docs`
- Health: `http://localhost:8000/health`

### 5. Run the dashboard

In a separate terminal with the same environment activated:

```bash
streamlit run app.py --server.port 8503
```

Open `http://localhost:8503`.

### 6. Run the optional MQTT worker

Configure the HiveMQ and Supabase variables first, then run:

```bash
python mqtt_worker.py
```

### 7. Connect Unity

Follow [unity_integration/UNITY_SETUP.md](unity_integration/UNITY_SETUP.md), set the API base URL to the machine hosting FastAPI, and configure the Unity client to call:

```text
GET /unity/predict?module=M1
```

---

## Deployment

The repository includes a Docker-based deployment:

- `Dockerfile` builds the application image.
- `supervisord.conf` manages the Nginx, FastAPI API, background worker, Streamlit dashboard, and MQTT worker processes.
- `nginx.conf` routes incoming traffic to the relevant application services.
- `.github/workflows/hf_sync.yml` synchronizes selected application changes from the `main` branch to the Hugging Face Space.

The GitHub Actions workflow requires an `HF_TOKEN` repository secret. Documentation-only changes are excluded by the workflow's path filters.

---

## Repository structure

```text
.
├── api_server.py
├── app.py
├── mqtt_worker.py
├── Dockerfile
├── supervisord.conf
├── nginx.conf
├── requirements.txt
├── config/
│   └── outdoor_nodes.json
├── src/iot_digital_twin/
│   ├── data_fetcher.py
│   ├── data_quality_gate.py
│   ├── predictor.py
│   ├── model_evaluator.py
│   ├── anomaly_detector.py
│   ├── api_service.py
│   ├── llm_service.py
│   ├── viz_engine.py
│   ├── video_generator.py
│   ├── weather_client.py
│   └── worker_state.py
├── unity_integration/
│   ├── UnityInferenceClient.cs
│   ├── UnityInferenceUIBinder.cs
│   └── UNITY_SETUP.md
├── tests/
│   ├── conftest.py
│   └── test_api_endpoints.py
└── artifacts/
    ├── lstm_checkpoint.pt
    └── autoencoder_checkpoint.pt
```

---

## Implementation notes

- The primary model currently performs one-step-ahead prediction; multi-step recursive forecasting is not claimed here.
- Monte Carlo Dropout is used for historical predictive-spread estimation. Its intervals should be validated before being treated as calibrated operational confidence bounds.
- The autoencoder is an optional component loaded from its checkpoint and metadata files.
- The MQTT worker writes to Supabase independently of the current Google Sheets-based forecasting path.
- Sensor counts, record totals, date coverage, and evaluation scores are intentionally omitted from this overview because they can change as the underlying data and experiments evolve.

For implementation details, see the source modules and the Unity setup guide.
