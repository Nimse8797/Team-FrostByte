"""PlanRequest validation. Mirrors validatePlanRequest() in frontend/src/services/api.ts."""
from datetime import datetime, timedelta, timezone
from math import isfinite

IST = timezone(timedelta(hours=5, minutes=30))
MODES = {"car": 1.0, "cab": 1.0, "suv": 0.98, "bus": 1.15}
BOUNDS = (26.5, 29.5, 76.0, 79.0)  # Delhi–Agra box: lat min/max, lng min/max


class BadRequest(Exception):
    pass


def _num(value, name, lo, hi):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not isfinite(value) or not lo <= value <= hi:
        raise BadRequest(f"{name} must be a number between {lo} and {hi}.")
    return float(value)


def _time(value, name):
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        raise BadRequest(f"{name} must be an ISO-8601 timestamp.")
    if dt.tzinfo is None:
        raise BadRequest(f"{name} must include an offset such as +05:30.")
    return dt.astimezone(IST)


def validate(body, now):
    """now=None skips the past/future checks (used for replay)."""
    if not isinstance(body, dict):
        raise BadRequest("Body must be a JSON object.")
    try:
        o, d, w, p = body["origin"], body["destination"], body["departureWindow"], body["preferences"]
        lat0, lat1, lng0, lng1 = BOUNDS
        points = [(_num(x["lat"], f"{n}.lat", lat0, lat1), _num(x["lng"], f"{n}.lng", lng0, lng1))
                  for n, x in (("origin", o), ("destination", d))]
        start = _time(w["startIso"], "startIso")
        end = _time(w["endIso"], "endIso")
        step = int(_num(w["stepMinutes"], "stepMinutes", 15, 120))
        prefs = {
            "maxExposureMinutes": _num(p["maxExposureMinutes"], "maxExposureMinutes", 5, 180),
            "minCoveragePct": _num(p["minCoveragePct"], "minCoveragePct", 0, 100),
            "alphaSlowdown": _num(p["alphaSlowdown"], "alphaSlowdown", 0, 2),
            "includeMinorRoadPenalty": bool(p["includeMinorRoadPenalty"]),
        }
        mode = body["mode"]
    except (KeyError, TypeError) as exc:
        raise BadRequest(f"Missing or malformed field: {exc}")
    if mode not in MODES:
        raise BadRequest("mode must be car, cab, suv or bus.")
    if points[0] == points[1]:
        raise BadRequest("Origin and destination must differ.")
    if end < start or end - start > timedelta(hours=8):
        raise BadRequest("Departure window must end after it starts and span at most 8 hours.")
    if now is not None:
        if start < now - timedelta(hours=24):
            raise BadRequest("Departure window is in the past.")
        if end > now + timedelta(days=7):
            raise BadRequest("Departure window is beyond the 7-day forecast horizon.")

    departures, t = [], start
    while t <= end and len(departures) < 8:
        departures.append(t)
        t += timedelta(minutes=step)
    while len(departures) < 3:  # P0: compare at least 3 departure times
        departures.append(departures[-1] + timedelta(minutes=step))
    return {"origin": points[0], "destination": points[1], "departures": departures,
            "mode": mode, "preferences": prefs}
