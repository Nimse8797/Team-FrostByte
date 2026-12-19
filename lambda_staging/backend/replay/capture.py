"""
capture.py - one-time download of real historical-forecast weather for every route
sample point, saved as JSON so replay is deterministic.
Run from the repo root:  python -m backend.replay.capture

Scenario "simulateGaps" blanks visibility for the middle part of the corridor (some
points keep only humidity/dew-point/wind so the fallback proxy fires). Those gaps are
SIMULATED and are listed in the file under "simulatedGaps".
"""
import json
import os
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

from backend.routing.provider import fixture_routes
from backend.routing.sampling import segment_route
from validation.metar_validation import _get          # download helper with retries

from .scenarios import SCENARIOS, bucket_key, build_request

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
VARS = "visibility,relative_humidity_2m,temperature_2m,dew_point_2m,wind_speed_10m"
BATCH = 10
PAUSE_SEC = 3
PROXY = {"rh": 97.0, "temp": 8.0, "dew": 7.5, "wind": 1.0}     # values that make the proxy fire


def sample_buckets(request):
    o, d = request["origin"], request["destination"]
    keys = set()
    for r in fixture_routes((o["lat"], o["lng"]), (d["lat"], d["lng"])):
        for s in segment_route(r["path"], r["distanceKm"], r["durationMin"]):
            keys.add(bucket_key(*s["samplePoint"]))
    return sorted(keys)


def fetch_points(keys, date):
    day = datetime.strptime(date, "%Y-%m-%d")
    first = (day - timedelta(days=1)).replace(hour=21)       # UTC, covers 02:30 IST on
    last = day.replace(hour=6)
    points = {}
    for n in range(0, len(keys), BATCH):
        chunk = keys[n:n + BATCH]
        params = {
            "latitude": ",".join(k.split(",")[0] for k in chunk),
            "longitude": ",".join(k.split(",")[1] for k in chunk),
            "start_date": (day - timedelta(days=1)).strftime("%Y-%m-%d"), "end_date": date,
            "hourly": VARS, "wind_speed_unit": "ms", "timezone": "GMT",
        }
        data = json.loads(_get("https://historical-forecast-api.open-meteo.com/v1/forecast?" + urlencode(params)))
        items = data if isinstance(data, list) else [data]
        if len(items) != len(chunk):
            raise ValueError("Open-Meteo returned a different number of locations.")
        for key, item in zip(chunk, items):
            units = item.get("hourly_units", {})
            if units.get("visibility") != "m" or units.get("wind_speed_10m") != "m/s":
                raise ValueError(f"Unexpected units: {units}")
            h = item["hourly"]
            keep = [j for j, t in enumerate(h["time"])
                    if first <= datetime.strptime(t, "%Y-%m-%dT%H:%M") <= last]
            points[key] = {
                "times": [h["time"][j] for j in keep],                  # UTC
                "visibility": [h["visibility"][j] for j in keep],
                "rh": [h["relative_humidity_2m"][j] for j in keep],
                "temp": [h["temperature_2m"][j] for j in keep],
                "dew": [h["dew_point_2m"][j] for j in keep],
                "wind": [h["wind_speed_10m"][j] for j in keep],
            }
        time.sleep(PAUSE_SEC)
    return points


def apply_gaps(points):
    """Blank visibility in the middle 30% of points (by latitude). Returns their keys."""
    keys = sorted(points, key=lambda k: float(k.split(",")[0]))
    gap_keys = keys[int(len(keys) * 0.35):int(len(keys) * 0.65)]
    for n, k in enumerate(gap_keys):
        p, size = points[k], len(points[k]["times"])
        p["visibility"] = [None] * size
        use_proxy = n % 3 == 0                    # every third gap point can use the proxy
        for name in ("rh", "temp", "dew", "wind"):
            p[name] = [PROXY[name] if use_proxy else None] * size
    return gap_keys


def main():
    os.makedirs(DATA_DIR, exist_ok=True)
    for sid, sc in SCENARIOS.items():
        keys = sample_buckets(build_request(sc))
        points = fetch_points(keys, sc["date"])
        gaps = apply_gaps(points) if sc["simulateGaps"] else []
        out = {"scenarioId": sid, "date": sc["date"],
               "source": "Open-Meteo historical-forecast-api (saved)",
               "capturedAtUtc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
               "simulatedGaps": gaps, "points": points}
        with open(os.path.join(DATA_DIR, sid + ".json"), "w", encoding="utf-8") as f:
            json.dump(out, f)
        print(f"{sid}: {len(points)} points saved, {len(gaps)} simulated gaps")


if __name__ == "__main__":
    main()