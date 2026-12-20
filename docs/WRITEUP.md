# FogWindow (Winter SafeRoute) — Project Write-up

**Time-Aware Fog Exposure Planning for North India Winter Journeys**  
**Team FrostByte | AWS Winter Hacks (17–20 December 2026)**

| Item | Details |
| :--- | :--- |
| **Live Application** | https://main.d2dc5g49oqfqo8.amplifyapp.com |
| **GitHub Repository** | https://github.com/Nimse8797/Team-FrostByte |
| **Write-up PDF (Google Drive)** | https://drive.google.com/file/d/1vpOz0p_Xn41r8WXy5_et3TKgDmUoodwM/view?usp=sharing |
| **Region** | AWS `ap-south-1` (Mumbai) |

---

## 1. Problem and Solution

Early-morning winter journeys across North India (Delhi NCR, Agra, Mathura, Meerut, Aligarh, Haryana and NE Rajasthan) face severe radiation fog that shifts rapidly across sunrise hours and river floodplains. Standard map apps show only a static travel time and do not show whether leaving 60–90 minutes later would sharply reduce fog exposure.

FogWindow takes an origin, destination, vehicle type and departure window. It samples each route into road segments, estimates arrival time at each segment, fetches arrival-time forecast visibility, and compares departure windows and route alternatives side by side. It recommends `postpone_or_reassess` when every option remains poor or forecast coverage is insufficient.

The methodology is an explainable, deterministic visibility-band heuristic, not a black-box model or an official road-safety standard. FogWindow never labels a route "safe", shows fog-adjusted durations as assumed estimates (`α = 0.4` by default), and warns that conditions may change.

---

## 2. Key Features

- **Departure window optimization (`POST /plan`):** Ranks 3–8 departure slots and route alternatives by fog exposure minutes, duration and data confidence, with a Fog Avoidance Score (`0–100`) and a `70/30` worst-segment guardrail.
- **Interactive segment inspection:** Click any segment on the Leaflet (OpenStreetMap) map or timeline to see arrival visibility, coordinates, data source and age.
- **Flexible locations:** 27 North India hubs, Swap button, Nominatim search and custom coordinates within `26.5°–29.5°N, 76.0°–79.0°E`.
- **Uncertainty safeguards:** Missing or stale (over 180 min) readings are `Unknown`, never clear; a cautious humidity, dew-point and wind proxy is flagged as an estimate.
- **Historical Replay (`POST /replay`):** Three saved winter fog scenarios, badged `"Historical replay · Demo data"`.
- **Forecast validation:** Open-Meteo forecasts compared with real VIDP (Delhi) airport METAR observations.
- **WhatsApp and clipboard sharing:** One-click trip summary with fog minutes, score, confidence and a `"conditions may change"` notice.
- **Hindi audio (`POST /voice`):** Amazon Polly (`Aditi`, `hi-IN`) summaries with transcript fallback, hidden in Replay so demo data is never spoken as live weather.

---

## 3. Architecture and AWS Services

The stack is serverless on AWS: a React, TypeScript, Vite, Tailwind, Leaflet and Recharts frontend calls an API Gateway HTTP API that invokes a Python 3.12 Lambda, defined entirely in AWS SAM.

| AWS Service | Role in FogWindow |
| :--- | :--- |
| **AWS Amplify** | Hosts and auto-deploys the frontend from `main` over HTTPS; injects `VITE_API_BASE_URL` without committing keys. |
| **Amazon API Gateway (HTTP API)** | Exposes `GET /health`, `POST /plan`, `POST /replay` and `POST /voice` with CORS (`AllowedOrigins`). |
| **AWS Lambda (Python 3.12)** | `FrostByteFunction` (`256 MB`, `28 s` timeout): validates input, calls GeoRoutes and Open-Meteo, scores departure windows, runs replays, calls Polly. |
| **AWS SAM** | Defines the whole backend as repeatable infrastructure as code (`sam build` and `sam deploy`). |
| **Amazon Location (`GeoRoutes`)** | Real road routes plus up to two alternatives with distance, duration, geometry and road names. |
| **Amazon DynamoDB (TTL)** | Caches 1 km hourly weather lookups (`30 min` default TTL). Routes are not cached. |
| **Amazon Polly** | Hindi MP3 audio summaries from `POST /voice`. |
| **Amazon CloudWatch** | Structured logs (`14 days`) and three alarms: Errors, Throttles, Duration above `20 s`. |
| **AWS IAM** | Least-privilege Lambda role (`dynamodb:GetItem` and `PutItem`, `geo-routes:CalculateRoutes`, `polly:SynthesizeSpeech`) and a shared `FrostByte-Deployment-Role`. |

---

## 4. Validation and Limitations

Open-Meteo forecast visibility was checked against VIDP METAR reports (Iowa Environmental Mesonet), using `682` paired hours (`00:30–11:30 IST`, `1 Dec 2025 – 31 Jan 2026`) and a threshold of under `1,000 m`: precision `0.887` (`126` hits, `16` false alarms), recall `0.366` (`218` misses), false-alarm rate `0.047`, miss rate `0.634`.

- **VIDP only:** Agra (`VIAG`) returned no METAR visibility reports, so validation covers Delhi only.
- **Point versus highway fog:** Airport stations do not capture localized canal and floodplain fog along expressways.
- **High miss rate:** Forecasts miss many low-visibility hours, so FogWindow never calls a route `"safe"` and surfaces coverage, data age and postpone advisories.
- **Cold start:** The first cold or uncached `/plan` request can take about `16 s`; repeat requests served from the DynamoDB weather cache take about `3–4 s`.

---

## 5. Implemented, Simulated and Future Work

- **Implemented:** All services above running live, real GeoRoutes routing, live Open-Meteo lookup with arrival-time matching, real VIDP validation, and 80 passing automated tests (`54` Python, `26` frontend Vitest).
- **Simulated:** Historical Replay (saved forecasts, synthetic gaps in the partial scenario); offline Mock Contract mode; fixture Delhi–Agra routing fallback; tunable assumptions `α = 0.4` and an optional `12 min` minor-road penalty.
- **Future work:** Live traffic and CCTV or IoT visibility sensors, multi-station METAR calibration, wider geographic bounds, and optional Amazon Bedrock explanations.

---

## 6. Team Contributions and AI Tools

| Member | Contribution | AI Tools |
| :--- | :--- | :--- |
| **Member 1: Rohit (`RohitPatil1205`)** | Backend core and routing (`backend/api/`, `backend/routing/`): validation, geometry sampling, arrival-time ETAs, departure-window orchestration and ranking. Backend tests, live GeoRoutes debugging, live redeployments of the routing fix and voice release, live routing verification against Amazon road data, `tests/smoke_test.py`, `backend/README.md`. | Claude |
| **Member 2: Vaishnavi Nimse** | Frontend (`frontend/`): Trip Planner, comparison chart, map with Segment Inspector, Replay and Validation views, Mock/Live switcher (`26` tests). Hindi voiceover (`POST /voice`, Polly, Play/Stop player, replay safeguards, `4` Python tests). WhatsApp and clipboard sharing, 27-hub location picker with search.Amplify hosting. Production debugging (IST dates, Amplify live mode, map tiles, timeouts) and root `README.md`. | Antigravity; Google Stitch (UI); Claude |
| **Member 3: Shriya Amilkanthwar** | Weather client (Open-Meteo, 1 km buckets, stale-data safeguards), deterministic risk and exposure engine (bands, proxy, Avoidance Score, 70/30 guardrail, postpone logic), Replay scenarios, VIDP METAR validation study, and QA reviews that caught the date-drift, timeout, tile and replay-voice issues. | Claude; ChatGPT |
| **Member 4: Siddhi More** | AWS SAM infrastructure (API Gateway, Lambda, DynamoDB, CloudWatch alarms), DynamoDB weather cache and logging tests, least-privilege IAM, deployment role,  and SAM stack deployments. | OpenCode; ChatGPT |

---

## 7. Data Attribution

Weather forecasts: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Airport METAR observations: [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/), Iowa State University. Maps and place search: &copy; OpenStreetMap contributors (tiles and Nominatim). AWS services: Amazon Location Service, Amazon Polly, AWS Amplify, Amazon API Gateway, AWS Lambda, Amazon DynamoDB and Amazon CloudWatch.
