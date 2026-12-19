"""DEV ONLY stand-ins for Member 3's code (enabled with USE_STUBS=1). Simulated, not forecasts.
The rules mirror frontend/src/utils/fogClassifier.ts."""

warnings = ["SIMULATED weather (development stub). Not a forecast."]


def get_weather(points):
    out = []
    for p in points:
        hour = int(p["time"][11:13]) + int(p["time"][14:16]) / 60
        visibility = round(max(100, 150 + (hour - 5) * 300))
        out.append({"visibilityM": visibility, "isStale": False, "fallbackSignal": None,
                    "dataSource": "simulated-stub", "dataAgeMin": 0})
    return out


def classify(visibility, fallback=None, is_stale=False):
    if is_stale:
        return "unknown", None
    if visibility is not None:
        for limit, level, weight in ((200, "dense", 1.0), (500, "moderate", 0.7), (1000, "light", 0.3)):
            if visibility < limit:
                return level, weight
        return "clear", 0.0
    if fallback and fallback.get("used"):
        foggy = (fallback["humidityPct"] >= 95 and abs(fallback["tempC"] - fallback["dewPointC"]) <= 1
                 and fallback["windMs"] < 2)
        return ("moderate", 0.7) if foggy else ("light", 0.3)
    return "unknown", None


def route_metrics(segments, duration, prefs, penalty_min):
    severity = {"clear": 0, "light": 1, "moderate": 2, "unknown": 2, "dense": 3}
    fog = sum(s["travelMin"] * (s["fogWeight"] or 0) for s in segments)
    peak = max(range(len(segments)), key=lambda i: severity[segments[i]["level"]])
    penalised = fog + (penalty_min if prefs["includeMinorRoadPenalty"] else 0)
    max_weight = max(0.5 if s["fogWeight"] is None else s["fogWeight"] for s in segments)
    ratio = min(1, penalised / max(duration, 1))
    return {
        "fogMinutes": round(fog),
        "fogAdjustedMin": round(duration + prefs["alphaSlowdown"] * fog),
        "fogAvoidanceScore": max(0, min(100, round(100 * (1 - penalised / max(duration, 1))))),
        "compositeExposureScore": round((0.7 * ratio + 0.3 * max_weight) * 100),
        "peakSegmentLevel": segments[peak]["level"],
        "peakSegmentName": segments[peak]["segmentName"],
        "peakSegmentIndex": peak,
    }


def evaluate_advice(best_fog, coverage, prefs):
    confidence = "high" if coverage >= 90 else "medium" if coverage >= 75 else "low"
    stop = best_fog is None or coverage < prefs["minCoveragePct"] or best_fog > prefs["maxExposureMinutes"]
    return ("postpone_or_reassess" if stop else "proceed_with_care"), confidence
