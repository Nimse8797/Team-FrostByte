# Trip engine (`backend/api`, `backend/routing`)

`POST /plan` answers one question: *which departure time and route give the lowest predicted fog exposure, or should the traveller postpone?*

## How `/plan` works

1. **Validate the request** (`api/validation.py`). Coordinates must lie inside the Delhi–Agra area (26.5–29.5 °N, 76–79 °E). Timestamps need an explicit offset (the UI sends `+05:30`). The departure window may span at most 8 hours, the step is 15 to 120 minutes, and the start must be between 24 hours ago and 7 days ahead. Between 3 and 8 departure times are compared. Bad input returns HTTP 400 with `{"error", "message"}`.
2. **Get route alternatives** (`routing/provider.py`). One Amazon Location (GeoRoutes `CalculateRoutes`, region `ap-south-1`) call returns the fastest route plus up to two alternatives, with road names for each stretch.
3. **Name the corridors from Amazon's own road data, not from guesses.** For the default Connaught Place to Agra trip, `r1` is the route with at least 50 % of its length labelled *Yamuna Expressway*, and `r2` is the alternative with under 20 % (the NH-19 / AH1 route). If Amazon does not report the expressway, routes are called "Route 1" and "Route 2". Other origin and destination pairs always use the generic names.
4. **Split each route into segments of about 10 km** (`routing/sampling.py`). Travel time is shared in proportion to distance, so it is an average-speed assumption, not live traffic. Each segment is evaluated at the time the traveller is expected to reach its midpoint, for every departure time.
5. **Fetch weather** for every (segment, arrival time) pair in one batched call to `backend/weather` (Member 3), which classifies visibility and scores exposure.
6. **Rank and advise.** Routes are ranked by predicted fog minutes, then by duration. A route whose weather coverage is below the configured minimum is ranked last, so missing data is never treated as clear. If the best eligible option exceeds the exposure threshold, or coverage is too low, no route is recommended and the advice is `postpone_or_reassess`. If every departure ties, the explanation says so instead of implying the earliest slot is better.

## Measured on the deployed API (20 Dec 2026 forecast)

| | Distance | Duration | Notes |
|---|---|---|---|
| `r1` Yamuna Expressway (NE-2) | 212.7 km | 163 min | 153.8 km labelled Yamuna Expressway by Amazon |
| `r2` NH-19 (Old Mathura Road) | 207.8 km | 178 min | alternative with almost no expressway |

- Weather coverage 100 %, no warnings.
- First request after idle took about 16 s (cold start and uncached weather). Repeat requests took 3 to 4 s.
- An earlier version forced routes through hand-picked via-points. OpenStreetMap showed they sat on district roads, not the expressway, so they were removed.

## Run locally

```bash
ROUTE_PROVIDER=fixture python -m backend.run_local   # saved routes, real weather
python -m pytest -q backend
```
On Windows Command Prompt use `set ROUTE_PROVIDER=fixture` first. `fixture` mode serves saved routes for the default trip only and shows a warning that routing is not live.

## Deployment note

The Lambda package is `lambda_staging/`, a mirror of `backend/` without tests. After changing `backend/`, copy the changes into `lambda_staging/backend/` before `sam build`.

## Limitations

- Segment travel time is distance-proportional, with no live traffic.
- The vehicle type changes travel time by a fixed factor (cab and car 1.0, SUV 0.98, bus 1.15). These factors are assumptions.
- The NH-19 route carries a fixed 12-minute minor-road penalty taken from the corridor data. It is an assumption, applied only when the request enables it (off by default in the UI).
- Live routing results are not cached, so each `/plan` request makes one Amazon Location call.
- Only the default Delhi–Agra pair gets the Yamuna Expressway and NH-19 names.
- Fog levels are a project heuristic, not a road-safety standard. No route is ever labelled "safe", and conditions may change.

## Other endpoints

- `POST /voice` (P2): Amazon Polly (voice Aditi, Hindi or Indian English) turns a short trip summary (up to 600 characters) into MP3 audio, returned as base64. It speaks text built by the frontend from the computed `/plan` result; it adds no new facts.