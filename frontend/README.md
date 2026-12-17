# FogWindow Frontend (Member 2)

React + TypeScript + Vite + Tailwind CSS frontend for **FogWindow (Winter SafeRoute)** — a time-aware departure-window and route fog exposure advisor for the Delhi–Agra corridor.

## Features Implemented
- **Trip Planner**: Origin/destination corridor selector, travel mode, departure-window intervals (30m/60m), configurable exposure/coverage thresholds, and assumed slowdown factor (`α`).
- **Interactive Segmented Map (Leaflet)**: Color-coded highway segments (`Dense`, `Moderate`, `Light`, `Clear`, `Unknown`) evaluated at each segment's estimated arrival time, peak-segment halo, segment inspection tooltips, and toggleable METAR reference airports (`VIDP`, `VIAG`).
- **Departure-Window Comparison (Recharts)**: Grouped bar chart and interactive time-slot pills comparing `Fog Exposure (min)` and `Fog Avoidance Score (0–100)` against the configured threshold.
- **Route Cards & Peak-Segment Guardrail**: Baseline duration, assumed fog-adjusted estimate, composite score (70% duration-weighted + 30% peak segment), and minor-road penalty.
- **Postpone / Reassess Banner**: Never forces a recommendation when all options exceed the threshold or weather coverage is insufficient.
- **Historical Replay (`POST /replay`)**: Clearly labelled `"Historical replay / demo data"` scenarios (`28 Dec Clearing`, `04 Jan Postpone`, `11 Jan Sparse Feed`).
- **Forecast Validation View**: Precision, recall, false-alarm rate, miss rate, coverage, station breakdowns, and explicit limitations against airport METARs.
- **QA & Live API Switcher**: Supports `Mock Contract` mode out of the box and `Live AWS API` (`GET /health`, `POST /plan`, `POST /replay`) with simulated `loading`, `empty`, `partial`, and `error` states.

## Local Development

```bash
npm install
npm run dev
```

## Build & Unit Tests

```bash
npm test
npm run build
```

## Environment Variables

Copy `.env.example` to `.env.local` (never commit secrets):

```bash
VITE_API_BASE_URL=https://your-api-gateway-url.execute-api.ap-south-1.amazonaws.com
```
