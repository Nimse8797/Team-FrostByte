"""DynamoDB-backed weather fetch preserving the existing record shape."""
from datetime import datetime
from threading import Lock

from backend.weather import client, get_weather as _get_weather

from .dynamo import DynamoCache, make_key

cache = DynamoCache()
_ORIGINAL_FETCH = client.fetch_hourly
_lock = Lock()


def _key(lat, lon):
    return make_key("weather:v1", {
        "bucket": [round(lat, 2), round(lon, 2)],
        "url": client.API_URL,
        "vars": client.HOURLY_VARS,
        "forecastDays": client.FORECAST_DAYS,
    })


def _encode(record):
    return {
        "times": [t.isoformat() for t in record["times"]],
        "vars": record["vars"],
        "fetched_at": record["fetched_at"],
    }


def _decode(payload):
    return {
        "times": [datetime.fromisoformat(t) for t in payload["times"]],
        "vars": payload["vars"],
        "fetched_at": payload["fetched_at"],
    }


def cached_fetch_hourly(lat, lon):
    key = _key(lat, lon)
    hit = cache.get(key)
    if hit is not None:
        try:
            return _decode(hit)
        except (KeyError, TypeError, ValueError):
            pass
    record = _ORIGINAL_FETCH(lat, lon)
    if "error" not in record:
        cache.put(key, _encode(record))
    return record


def get_weather(points):
    if not cache.enabled:
        return _get_weather(points)
    with _lock:
        previous_fetch = client.fetch_hourly
        client.fetch_hourly = cached_fetch_hourly
        try:
            return _get_weather(points)
        finally:
            client.fetch_hourly = previous_fetch
