# FogWindow (Winter SafeRoute) — Team FrostByte

**AWS Winter Hacks | 17–20 December 2026**

**Live Application (AWS Amplify):** https://main.d2dc5g49oqfqo8.amplifyapp.com

FogWindow compares **when to leave** and **which route to take** on the **Delhi–Agra** winter corridor by evaluating forecast visibility at the estimated arrival time of each sampled road segment—and advises **postponing or reassessing later** when every option exceeds the configured fog-exposure or coverage threshold.

> **Safety & Methodology Notice:** FogWindow uses a deterministic visibility-band heuristic, not a trained ML model or official road-safety standard. It **never** labels any route `"safe"`, treats fog-adjusted durations as explicitly assumed estimates rather than guaranteed ETAs, and warns that forecast conditions may change rapidly.

---

## Architecture Overview

```text
React + Vite + Tailwind + Leaflet + Recharts (AWS Amplify)
   │
   ▼  HTTPS (GET /health, POST /plan, POST /replay)
Amazon API Gateway HTTP API (Prod stage, CORS configured)
   │
   ▼
Python 3.12 AWS Lambda (SAM: infrastructure/template.yaml)
   ├── Routing: Amazon Location GeoRoutes (CalculateRoutes, ap-south-1) + fixture fallback
   ├── Weather: Open-Meteo hourly forecast API (1 km location buckets, arrival-time matching)
   ├── Risk Engine: Deterministic visibility bands, fallback proxy, 70/30 peak guardrail
   ├── Replay: Deterministic saved historical-forecast scenarios (POST /replay)
   └── Cache & Monitoring: Amazon DynamoDB TTL table + CloudWatch logs & alarms
```

### Core API Endpoints
- **`GET /health`** — Service status, version, and IST timestamp.
- **`POST /plan`** — Validates origin/destination/departure window (`-24h` to `+7d`, 3–8 departure slots), fetches route alternatives and batched arrival-time weather, scores routes, and returns ranked options plus `proceed_with_care` or `postpone_or_reassess`.
- **`POST /replay`** — Loads saved historical foggy-morning datasets (`replay-2025-12-24-forecast-miss`, `replay-2025-12-29-dense`, `replay-2025-12-29-partial`), visibly labelled `Historical replay · Demo data`.

---

## Risk Logic & Data-Quality Safeguards

| Visibility | Level | Fog Weight |
| :--- | :--- | :--- |
| `< 200 m` | Dense | `1.0` |
| `200 – 499 m` | Moderate | `0.7` |
| `500 – 999 m` | Light | `0.3` |
| `>= 1,000 m` | Clear | `0.0` |
| Unavailable / stale (`> 180 min`) | Unknown | `null` (never imputed as clear; lowers confidence) |

- **Cautious fallback proxy:** When direct visibility is missing, `RH >= 95%`, `|T - Td| <= 1.0 °C`, and `wind < 2.0 m/s` (requested in `m/s`) flags a cautious proxy (`open-meteo-fallback-proxy`), explicitly labelled as an estimate rather than measured visibility.
- **Metrics:**
  - `fogMinutes` = sum of `segment travelMin × fogWeight`
  - `fogAdjustedMin` = `baseline duration + α × fogMinutes` (default `α = 0.4`, assumed slowdown)
  - **Fog Avoidance Score** (`0–100`, higher is better) = `100 × (1 − penalised fog minutes ÷ total route minutes)`
  - **Peak-segment guardrail:** Worst single segment displayed separately alongside a `70%` duration-weighted / `30%` peak-segment composite score.

---

## Forecast Validation & Limitations

Forecast visibility from Open-Meteo historical forecasts was validated against real **VIDP (Indira Gandhi Intl, Delhi)** airport METAR observations via Iowa Environmental Mesonet (`1 Dec 2025 – 31 Jan 2026`, fog-prone hours `~00:30–11:30 IST`, event threshold `< 1,000 m`, fixed before computation):

| Metric | VIDP Result (`682` paired hours) |
| :--- | :--- |
| **Precision** | `0.887` (`126` hits, `16` false alarms) |
| **Recall** | `0.366` (`218` misses) |
| **False-alarm rate** | `0.047` |
| **Miss rate** | `0.634` |
| **Sample coverage** | `100.0%` (`322` correct clear) |

**Key limitations:**
- **VIDP only:** **VIAG (Agra)** returned no METAR visibility reports from the source, so validation covers VIDP only.
- Airport METAR readings are point observations and do not represent visibility across open-highway or river-floodplain stretches.
- The forecast missed a substantial share of observed low-visibility hours (high miss rate `0.634`), which is why FogWindow avoids calling any route `"safe"` and surfaces confidence, coverage, and data age.

---

## Repository Structure & Documentation

| Path | Owner | Description & Docs |
| :--- | :--- | :--- |
| [`frontend/`](./frontend) | **Member 2** | React + TypeScript + Vite + Tailwind + Leaflet + Recharts UI ([`frontend/README.md`](./frontend/README.md)) |
| [`backend/api/`](./backend/api), [`backend/routing/`](./backend/routing) | **Member 1** | Request validation, Amazon Location GeoRoutes, sampling, `/plan` orchestration ([`backend/README.md`](./backend/README.md)) |
| [`backend/weather/`](./backend/weather), [`backend/risk/`](./backend/risk), [`backend/replay/`](./backend/replay), [`validation/`](./validation) | **Member 3** | Open-Meteo client, classifier, exposure scoring, replay scenarios, METAR validation ([`validation/README.md`](./validation/README.md)) |
| [`infrastructure/`](./infrastructure), [`backend/cache/`](./backend/cache), [`lambda_staging/`](./lambda_staging) | **Member 4** | AWS SAM template (`template.yaml`, `samconfig.toml`), DynamoDB TTL cache, CloudWatch logging & alarms |

---

## Local Development & Verification

### 1. Run All Automated Tests
```bash
# Backend, cache, risk, weather & replay tests (50 tests)
python -m pytest -q

# Frontend unit tests (17 tests) and production build
cd frontend
npm install
npm test
npm run build
```

### 2. Run Locally (Full Stack)
Terminal 1 — Local Lambda HTTP server (saved fixture routes + live Open-Meteo weather):
```powershell
$env:ROUTE_PROVIDER="fixture"
python -m backend.run_local
```

Terminal 2 — Frontend dev server:
```powershell
cd frontend
npm run dev
```
Open `http://localhost:5173`. Without `VITE_API_BASE_URL` set, the UI starts in **Mock Contract** mode; switch to **Live AWS API** via the bottom-left settings button (`http://127.0.0.1:8000`) to hit the local Python server.

---

## AWS Deployment (SAM + Amplify)

### Backend (`infrastructure/template.yaml`)
> Note: `FrostByteFunction` packages from [`lambda_staging/`](./lambda_staging) (a mirror of `backend/` without tests). Sync any `backend/` edits into `lambda_staging/backend/` before building.

```bash
sam build --template-file infrastructure/template.yaml
sam deploy --config-file infrastructure/samconfig.toml
```
- Creates API Gateway HTTP API (`Prod` stage), Lambda (`python3.12`), DynamoDB TTL cache (`FrostByteCacheTable`), CloudWatch log group (`14` days), and `Errors` / `Throttles` / `Duration > 20s` alarms.
- Pass `AllowedOrigins` including both the Amplify URL and `http://localhost:5173` (already set as default in `infrastructure/samconfig.toml`).
- Append `/Prod` to the API Gateway invoke URL when configuring `VITE_API_BASE_URL`.

### Frontend (AWS Amplify)
- Region: `ap-south-1`, Branch: `main`, Monorepo root: `frontend`, Build command: `npm ci && npm run build`, Output directory: `dist`.
- Public env variable: `VITE_API_BASE_URL=https://<api-id>.execute-api.ap-south-1.amazonaws.com/Prod` (automatically enables **Live AWS API** mode on initial load). Never commit secrets or `.env.local`.

---

## What Is Implemented vs. Simulated vs. Future Work
- **Genuinely implemented:** Live Amazon Location `geo-routes` routing, batched arrival-time Open-Meteo visibility lookups, deterministic visibility classification & fallback proxy, peak-segment guardrail, postpone logic, DynamoDB TTL caching, CloudWatch alarms/logging, real `VIDP` METAR validation, and interactive segmented map + departure charts.
- **Simulated / historical:** `POST /replay` uses saved historical Open-Meteo forecasts (with simulated visibility gaps in `replay-2025-12-29-partial`), visibly labelled as historical demo data; `fixture` routing mode is a saved fallback when live routing is disabled; travel slowdown (`α=0.4`) and optional minor-road penalty (`12 min`, off by default) are explicit assumptions rather than live traffic.
- **Future work:** Live traffic / highway sensor feeds, additional METAR/highway station coverage beyond VIDP, optional Amazon Bedrock explanation refinement, and Hindi audio summaries via Amazon Polly.

---

## Data Attribution
- **Weather forecasts:** Weather data by [Open-Meteo.com](https://open-meteo.com/), licensed under **CC BY 4.0** (visibility values classified into fog bands by FogWindow).
- **Airport observations:** METAR visibility observations via the [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/), Iowa State University.
- **Routing:** Amazon Location Service (`geo-routes`).
- **Map tiles:** &copy; OpenStreetMap contributors (`https://tile.openstreetmap.org/`).
