"""get_weather(points) for backend/api/deps.py.
points: [{lat, lng, time}] -> one dict per point, same order."""

from concurrent.futures import ThreadPoolExecutor

from backend.risk.classifier import MAX_DATA_AGE_MIN

from . import client


def _unavailable(warning):
    return {
        "visibilityM": None, "isStale": False, "fallbackSignal": None,
        "dataSource": "none", "dataAgeMin": None, "warning": warning,
    }


def _bucket(p):
    return (round(p["lat"], 2), round(p["lng"], 2))     # ~1 km, same as client cache


def get_weather(points):
    # 1. One forecast request per ~1 km location (de-duplicated), fetched in parallel.
    first = {}
    for p in points:
        try:
            client._check_point(p["lat"], p["lng"])
            first.setdefault(_bucket(p), p)
        except (ValueError, KeyError, TypeError):
            continue                                    # reported per point below
    records = {}
    if first:
        keys = list(first)
        with ThreadPoolExecutor(max_workers=8) as pool:
            fetched = pool.map(lambda k: client.fetch_hourly(first[k]["lat"], first[k]["lng"]), keys)
            records = dict(zip(keys, fetched))

    # 2. Match each point to the forecast hour at its own arrival time.
    out = []
    for p in points:
        try:
            r = client.weather_for_point(p["lat"], p["lng"], p["time"],
                                         record=records.get(_bucket(p)))
        except (ValueError, KeyError, TypeError) as e:
            out.append(_unavailable(str(e)))            # bad point never crashes the plan
            continue
        age = r["dataAgeMin"]
        out.append({
            "visibilityM": r["visibilityM"],
            "isStale": age is not None and age > MAX_DATA_AGE_MIN,
            "fallbackSignal": r["fallbackSignal"],
            "dataSource": r["dataSource"],
            "dataAgeMin": age,
            "warning": r["warning"],
        })
    return out