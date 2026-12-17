"""
metar_validation.py - checks how good the forecast visibility was, by comparing
Open-Meteo's historical forecast with real airport METAR observations
(VIDP = Delhi, VIAG = Agra).

Run:  python -m validation.metar_validation
Output: validation/validation_report.json  (goes into the Validation tab)

The "low-visibility event" threshold is fixed BEFORE calculating anything.
"""

import csv
import io
import json
import time
from bisect import bisect_left
from datetime import datetime, timedelta, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

# ---- Settings (decided before running) ----
STATIONS = {"VIDP": (28.5665, 77.1031), "VIAG": (27.1558, 77.9609)}
START, END = "2025-12-01", "2026-01-31"     # winter fog season (inclusive)
EVENT_THRESHOLD_M = 1000                    # below this = low-visibility event
MAX_OBS_GAP_MIN = 30                        # METAR must be within 30 min of forecast hour
FOG_HOURS_UTC = set(range(19, 24)) | set(range(0, 6))   # ~00:30-11:30 IST
MILES_TO_M = 1609.34
TIMEOUT_SEC = 60
RETRIES = 3                                 # waits 5s, 10s between tries
CHUNK_DAYS = 7                              # IEM drops long requests, so ask a week at a time
PAUSE_BETWEEN_REQUESTS_SEC = 3              # avoids the 429 rate limit
HEADERS = {"User-Agent": "FrostByte-hackathon/1.0 (student project)"}

BASE_LIMITATIONS = [
    "Airport METAR is a point observation and does not represent the whole highway.",
    "Forecast is taken at the airport coordinates, so road-to-airport distance is not tested.",
    f"Event threshold is a project choice (visibility < {EVENT_THRESHOLD_M} m), not an official standard.",
    "Only the fog-prone hours (about 00:30-11:30 IST) of one winter period are compared.",
    "METAR visibility is reported in coarse steps; hours with no METAR within 30 min are skipped.",
    "Small sample size; results are indicative, not a calibrated safety claim.",
]


def _get(url):
    """Download text with a User-Agent and retries (handles 429 and dropped connections)."""
    last_error = None
    for attempt in range(RETRIES):
        try:
            with urlopen(Request(url, headers=HEADERS), timeout=TIMEOUT_SEC) as resp:
                return resp.read().decode("utf-8", errors="replace")
        except (HTTPError, URLError, ConnectionError, TimeoutError) as e:
            last_error = e
            if attempt < RETRIES - 1:
                time.sleep(5 * 2 ** attempt)
    raise RuntimeError(f"request failed after {RETRIES} tries: {last_error}")


def _utc(text):
    return datetime.strptime(text, "%Y-%m-%d %H:%M").replace(tzinfo=timezone.utc)


def _metar_window(station, first_day, last_day_exclusive):
    """One short IEM request. Returns a list of (utc_time, visibility_m)."""
    params = [
        ("station", station), ("data", "vsby"),
        ("year1", first_day.year), ("month1", first_day.month), ("day1", first_day.day),
        ("year2", last_day_exclusive.year), ("month2", last_day_exclusive.month),
        ("day2", last_day_exclusive.day),
        ("tz", "Etc/UTC"), ("format", "onlycomma"), ("latlon", "no"),
        ("missing", "M"), ("trace", "T"), ("direct", "no"),
    ]
    text = _get("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + urlencode(params))
    rows = []
    for r in csv.DictReader(io.StringIO(text)):
        try:
            rows.append((_utc(r["valid"]), float(r["vsby"]) * MILES_TO_M))
        except (KeyError, ValueError):
            continue                          # "M" (missing) or bad row
    return rows


def fetch_metar(station):
    """
    METAR for the whole period, downloaded in CHUNK_DAYS pieces.
    Returns (sorted rows, failed_chunk_count). Raises only if EVERY chunk failed.
    """
    day = datetime.strptime(START, "%Y-%m-%d")
    end_excl = datetime.strptime(END, "%Y-%m-%d") + timedelta(days=1)
    rows, failed, total_chunks, last_error = {}, 0, 0, None
    while day < end_excl:
        nxt = min(day + timedelta(days=CHUNK_DAYS), end_excl)
        total_chunks += 1
        try:
            for t, v in _metar_window(station, day, nxt):
                rows[t] = v                   # dict removes duplicate timestamps
        except RuntimeError as e:
            failed += 1
            last_error = e
        time.sleep(PAUSE_BETWEEN_REQUESTS_SEC)
        day = nxt
    if failed == total_chunks:
        raise RuntimeError(f"all METAR requests failed: {last_error}")
    return sorted(rows.items()), failed


def fetch_forecast(lat, lon):
    """Returns {utc_hour: visibility_m or None} from Open-Meteo historical forecasts."""
    params = {
        "latitude": lat, "longitude": lon, "start_date": START, "end_date": END,
        "hourly": "visibility", "timezone": "GMT",
    }
    data = json.loads(_get("https://historical-forecast-api.open-meteo.com/v1/forecast?" + urlencode(params)))
    if data.get("hourly_units", {}).get("visibility") != "m":
        raise ValueError(f"Unexpected visibility units: {data.get('hourly_units')}")
    times = [datetime.strptime(t, "%Y-%m-%dT%H:%M").replace(tzinfo=timezone.utc)
             for t in data["hourly"]["time"]]
    return dict(zip(times, data["hourly"]["visibility"]))


def pair_up(forecast, obs):
    """
    Match each fog-hour forecast with the nearest METAR (within 30 min).
    Returns (pairs, total_hours). total_hours counts every fog-hour in the period.
    """
    obs_times = [t for t, _ in obs]
    pairs, total = [], 0
    for hour, fvis in sorted(forecast.items()):
        if hour.hour not in FOG_HOURS_UTC:
            continue
        total += 1
        if fvis is None or not obs_times:
            continue                           # forecast missing
        i = bisect_left(obs_times, hour)
        best = None
        for j in (i - 1, i):
            if 0 <= j < len(obs):
                gap = abs((obs_times[j] - hour).total_seconds()) / 60
                if gap <= MAX_OBS_GAP_MIN and (best is None or gap < best[0]):
                    best = (gap, obs[j][1])
        if best is None:
            continue                           # no METAR close enough
        pairs.append({"forecastM": fvis, "observedM": best[1], "gapMin": best[0], "time": hour})
    return pairs, total


def _ratio(a, b):
    return round(a / b, 3) if b else None


def compute_metrics(pairs, total_hours):
    """Confusion matrix + rates. Event = visibility < EVENT_THRESHOLD_M."""
    tp = fp = fn = tn = 0
    for p in pairs:
        predicted = p["forecastM"] < EVENT_THRESHOLD_M
        observed = p["observedM"] < EVENT_THRESHOLD_M
        if predicted and observed:
            tp += 1
        elif predicted:
            fp += 1
        elif observed:
            fn += 1
        else:
            tn += 1
    return {
        "precision": _ratio(tp, tp + fp),
        "recall": _ratio(tp, tp + fn),
        "falseAlarmRate": _ratio(fp, fp + tn),
        "missRate": _ratio(fn, fn + tp),
        "coveragePct": round(100 * len(pairs) / total_hours, 1) if total_hours else 0.0,
        "sampleCount": len(pairs),
        "counts": {"truePositive": tp, "falsePositive": fp,
                   "falseNegative": fn, "trueNegative": tn},
    }


def run():
    all_pairs, all_total, by_station = [], 0, {}
    limitations = list(BASE_LIMITATIONS)
    for station, (lat, lon) in STATIONS.items():
        print(f"Downloading {station} ...", flush=True)
        try:
            obs, failed_chunks = fetch_metar(station)
            pairs, total = pair_up(fetch_forecast(lat, lon), obs)
        except Exception as e:                       # keep going if one station fails
            by_station[station] = {"error": str(e), "sampleCount": 0}
            limitations.append(f"{station}: data download failed, so it is not included.")
            continue
        by_station[station] = compute_metrics(pairs, total)
        by_station[station]["metarReports"] = len(obs)
        by_station[station]["failedMetarChunks"] = failed_chunks
        if not obs:
            # Station returned nothing: leave it OUT of the totals so coverage is not diluted.
            by_station[station]["note"] = "No METAR visibility data returned for this station."
            limitations.append(
                f"{station}: no METAR visibility data available from the source, "
                "so the corridor is validated at the other station only."
            )
            continue
        all_pairs += pairs
        all_total += total

    overall = compute_metrics(all_pairs, all_total)
    report = {
        "precision": overall["precision"],
        "recall": overall["recall"],
        "falseAlarmRate": overall["falseAlarmRate"],
        "missRate": overall["missRate"],
        "coveragePct": overall["coveragePct"],
        "sampleCount": overall["sampleCount"],
        "counts": overall["counts"],
        "stationsRequested": len(STATIONS),
        "stationsWithData": sum(1 for s in by_station.values() if s.get("sampleCount", 0) > 0),
        "byStation": by_station,
        "eventThresholdM": EVENT_THRESHOLD_M,
        "period": {"start": START, "end": END},
        "limitations": limitations,
    }
    with open("validation/validation_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    return report


if __name__ == "__main__":
    r = run()
    print("samples:", r["sampleCount"], "| stations with data:", r["stationsWithData"], "/", r["stationsRequested"])
    print("counts:", r["counts"])
    print("precision:", r["precision"], "recall:", r["recall"])
    print("falseAlarmRate:", r["falseAlarmRate"], "missRate:", r["missRate"], "coveragePct:", r["coveragePct"])
    for name, s in r["byStation"].items():
        print(name, "->", s.get("error") or s.get("note") or
              f"{s['sampleCount']} samples, {s['metarReports']} METAR reports, {s['failedMetarChunks']} failed chunks")