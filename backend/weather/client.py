"""
client.py - gets Open-Meteo hourly weather for a route point at its ARRIVAL time,
then classifies it using classifier.py.

Never crashes on API problems: returns level "unknown" with a warning instead.
Bad input (wrong coordinates / time) raises ValueError.
"""

import json
import time
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import urlopen

from backend.risk.classifier import classify_point

API_URL = "https://api.open-meteo.com/v1/forecast"
HOURLY_VARS = "visibility,relative_humidity_2m,temperature_2m,dew_point_2m,wind_speed_10m"
CACHE_TTL_SEC = 1800        # reuse a fetched forecast for 30 min
MAX_HOUR_GAP_MIN = 90       # nearest forecast hour must be this close to arrival
TIMEOUT_SEC = 8
FORECAST_DAYS = 7

_cache = {}                 # simple in-memory cache (Member 4 adds DynamoDB later)


def _check_point(lat, lon):
    ok = (
        isinstance(lat, (int, float)) and isinstance(lon, (int, float))
        and -90 <= lat <= 90 and -180 <= lon <= 180
    )
    if not ok:
        raise ValueError(f"Invalid coordinates: {lat}, {lon}")


def _parse_time(iso_text):
    """ISO time with offset (e.g. +05:30) -> UTC datetime. Offset is required."""
    try:
        t = datetime.fromisoformat(iso_text)
    except (TypeError, ValueError):
        raise ValueError(f"Invalid time: {iso_text}")
    if t.tzinfo is None:
        raise ValueError(f"Time needs a timezone offset: {iso_text}")
    return t.astimezone(timezone.utc)


def fetch_hourly(lat, lon):
    """
    Fetch (or reuse cached) hourly forecast. Times are requested in UTC so no
    timezone database is needed. Wind is requested in m/s.
    Returns a dict, or {"error": "..."} on failure (errors are not cached).
    """
    key = (round(lat, 2), round(lon, 2))        # ~1 km bucket, avoids duplicate calls
    hit = _cache.get(key)
    if hit and time.time() - hit["fetched_at"] < CACHE_TTL_SEC:
        return hit

    params = {
        "latitude": lat,
        "longitude": lon,
        "hourly": HOURLY_VARS,
        "wind_speed_unit": "ms",
        "timezone": "GMT",
        "forecast_days": FORECAST_DAYS,
    }
    url = API_URL + "?" + urlencode(params)

    data, last_error = None, None
    for _ in range(2):                           # one retry
        try:
            with urlopen(url, timeout=TIMEOUT_SEC) as resp:
                data = json.load(resp)
            break
        except (HTTPError, URLError, TimeoutError, ValueError) as e:
            last_error = str(e)
    if data is None:
        return {"error": f"Weather API failed: {last_error}"}

    # Verify units explicitly
    units = data.get("hourly_units", {})
    if units.get("visibility") != "m" or units.get("wind_speed_10m") != "m/s":
        return {"error": f"Unexpected units from API: {units}"}
    hourly = data.get("hourly")
    if not hourly or "time" not in hourly:
        return {"error": "Weather API returned no hourly data"}

    times = [
        datetime.strptime(t, "%Y-%m-%dT%H:%M").replace(tzinfo=timezone.utc)
        for t in hourly["time"]
    ]
    record = {"times": times, "vars": hourly, "fetched_at": time.time()}
    _cache[key] = record
    return record


def forecast_lead_hours(arrival_iso, now=None):
    """Hours from now until the traveller reaches the point."""
    now = now or datetime.now(timezone.utc)
    return round((_parse_time(arrival_iso) - now).total_seconds() / 3600, 1)


def weather_for_point(lat, lon, arrival_iso, record=None):
    """
    Weather + fog level for one point at its estimated arrival time.
    Returns: visibilityM, level, fogWeight, dataSource, fallbackSignal,
             dataAgeMin, validFor, warning
    """
    _check_point(lat, lon)
    arrival = _parse_time(arrival_iso)

    result = classify_point()                    # starts as "unknown"
    result.update({"dataAgeMin": None, "validFor": None, "warning": None})

    record = record or fetch_hourly(lat, lon)
    if "error" in record:
        result["warning"] = record["error"]
        return result

    # Find the forecast hour closest to arrival
    gaps = [abs((t - arrival).total_seconds()) / 60 for t in record["times"]]
    i = min(range(len(gaps)), key=gaps.__getitem__)
    if gaps[i] > MAX_HOUR_GAP_MIN:
        result["warning"] = "No forecast hour near the arrival time (outside forecast range)."
        return result

    v = record["vars"]
    age_min = round((time.time() - record["fetched_at"]) / 60)
    result = classify_point(
        visibility_m=v["visibility"][i],
        humidity_pct=v["relative_humidity_2m"][i],
        temp_c=v["temperature_2m"][i],
        dew_point_c=v["dew_point_2m"][i],
        wind_ms=v["wind_speed_10m"][i],
        data_age_min=age_min,
    )
    result.update({
        "dataAgeMin": age_min,
        "validFor": record["times"][i].isoformat(),
        "warning": None,
    })
    return result