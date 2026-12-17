# FogWindow (Winter SafeRoute) — Team FrostByte

**AWS Winter Hacks (17–20 December 2026)**

Time-aware departure-window and route fog exposure advisor for the **Delhi–Agra** corridor. FogWindow compares route alternatives and departure times using forecast conditions at each road segment's estimated arrival time, quantifies predicted minutes spent in fog, clearly reports uncertainty, and recommends postponing when available choices exceed configured exposure or coverage thresholds.

> **Safety & Methodology Notice:** FogWindow uses a deterministic visibility-band heuristic, not an official road-safety standard. It never labels a route "safe" and treats fog-adjusted durations as assumed estimates rather than guaranteed ETAs.

## Repository Ownership (4-Member Split)

| Folder | Owner | Scope |
| :--- | :--- | :--- |
| [`frontend/`](./frontend) | **Member 2** | React + Vite + Tailwind + Leaflet + Recharts UI, mock contract, replay & validation views |
| `backend/api/`, `backend/routing/` | **Member 1** | Request validation, Amazon Location routing, sampling, ETA, `/plan` orchestration |
| `backend/weather/`, `backend/risk/`, `validation/` | **Member 3** | Open-Meteo client, classifier, exposure scoring, METAR validation, replay dataset |
| `infrastructure/`, `backend/cache/`, `tests/`, `docs/` | **Member 4** | AWS SAM template, API Gateway/Lambda/DynamoDB TTL cache, CloudWatch, E2E QA |

## Quick Start (Frontend)

```bash
cd frontend
npm install
npm test
npm run dev
```
