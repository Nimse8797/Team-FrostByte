"""run_replay(scenario_id) for POST /replay: the REAL planner and risk code,
fed with SAVED weather instead of live API calls."""
import json
import os
from datetime import datetime, timezone
from types import SimpleNamespace

from backend.api.planner import build_plan
from backend.api.validation import IST, BadRequest
from backend.risk import classify, evaluate_advice, route_metrics
from backend.risk.classifier import fallback_proxy
from backend.routing.provider import fixture_routes
from backend.weather.client import _parse_time

from .scenarios import SCENARIOS, bucket_key, build_request

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
MAX_HOUR_GAP_MIN = 90


def _unavailable(note):
    return {"visibilityM": None, "isStale": False, "fallbackSignal": None,
            "dataSource": "none", "dataAgeMin": None, "warning": note}


def _lookup(saved, pt):
    entry = saved.get(bucket_key(pt["lat"], pt["lng"]))
    if entry is None:
        return _unavailable("No saved weather for this point.")
    times, p = entry
    arrival = _parse_time(pt["time"])
    gaps = [abs((t - arrival).total_seconds()) / 60 for t in times]
    i = min(range(len(gaps)), key=gaps.__getitem__)
    if gaps[i] > MAX_HOUR_GAP_MIN:
        return _unavailable("No saved forecast hour near the arrival time.")
    if p["visibility"][i] is not None:
        return {"visibilityM": p["visibility"][i], "isStale": False, "fallbackSignal": None,
                "dataSource": "historical-replay", "dataAgeMin": 0, "warning": None}
    signal = fallback_proxy(p["rh"][i], p["temp"][i], p["dew"][i], p["wind"][i])
    if signal:
        return {"visibilityM": None, "isStale": False, "fallbackSignal": signal,
                "dataSource": "open-meteofallback-proxy", "dataAgeMin": 0, "warning": None}
    return _unavailable("Visibility missing in saved data.")


def _make_weather(data):
    saved = {}
    for key, p in data["points"].items():
        times = [datetime.strptime(t, "%Y-%m-%dT%H:%M").replace(tzinfo=timezone.utc)
                 for t in p["times"]]
        saved[key] = (times, p)
    return lambda points: [_lookup(saved, pt) for pt in points]


def run_replay(scenario_id):
    sc = SCENARIOS.get(scenario_id)
    if sc is None:
        raise BadRequest(f"Unknown scenarioId. Use one of: {', '.join(SCENARIOS)}.")
    with open(os.path.join(DATA_DIR, scenario_id + ".json"), encoding="utf-8") as f:
        data = json.load(f)

    notes = [f"HISTORICAL REPLAY / DEMO DATA: saved Open-Meteo forecast for {sc['date']}, "
             "not live conditions."]
    if data["simulatedGaps"]:
        notes.append("Some visibility readings in this scenario are SIMULATED gaps "
                     "(missing-data test).")
    deps = SimpleNamespace(get_weather=_make_weather(data), classify=classify,
                           route_metrics=route_metrics, evaluate_advice=evaluate_advice,
                           warnings=notes)
    now = datetime.strptime(sc["date"] + " 04:00", "%Y-%m-%d %H:%M").replace(tzinfo=IST)
    plan = build_plan(
        build_request(sc), deps, now=now, check_dates=False,
        route_fn=lambda o, d: (fixture_routes(o, d), ["Routes come from saved fixtures."]),
    )
    plan["isHistoricalReplay"] = True
    plan["replayMeta"] = {
        "scenarioId": scenario_id,
        "title": f"{sc['date']} · Historical replay (saved forecast)",
        "dateLabel": f"{sc['date']} (Historical Replay)",
        "description": " ".join(notes),
        "expectedOutcome": plan["recommendation"]["explanation"],
    }
    return plan