"""Names that backend/api/deps.py imports: classify, route_metrics, evaluate_advice.
Signatures match backend/api/stubs.py exactly."""

from .classifier import FOG_WEIGHTS, fallback_proxy, level_from_visibility

# Unknown counts as "moderate" for the peak segment, and as 0.5 weight in the
# guardrail. This is the cautious choice (the stub does the same).
SEVERITY = {"clear": 0, "light": 1, "moderate": 2, "unknown": 2, "dense": 3}


def classify(visibility, fallback=None, is_stale=False):
    """Returns (level, fogWeight)."""
    if is_stale:
        return "unknown", None
    if visibility is not None:
        level = level_from_visibility(visibility)
        return level, FOG_WEIGHTS[level]
    if fallback and fallback.get("used"):
        signal = fallback_proxy(
            fallback.get("humidityPct"), fallback.get("tempC"),
            fallback.get("dewPointC"), fallback.get("windMs"),
        )
        return ("moderate", 0.7) if signal else ("light", 0.3)
    return "unknown", None


def route_metrics(segments, duration, prefs, penalty_min):
    """segments need: travelMin, fogWeight, level, segmentName."""
    if not segments:
        return {
            "fogMinutes": 0, "fogAdjustedMin": round(duration), "fogAvoidanceScore": 0,
            "compositeExposureScore": 0, "peakSegmentLevel": "unknown",
            "peakSegmentName": None, "peakSegmentIndex": None,
        }
    fog = sum(s["travelMin"] * (s["fogWeight"] or 0) for s in segments)
    peak = max(range(len(segments)), key=lambda i: SEVERITY.get(segments[i]["level"], 2))
    penalty = penalty_min if prefs["includeMinorRoadPenalty"] else 0
    penalised = fog + penalty
    base = max(duration, 1)
    ratio = min(1, penalised / base)
    max_weight = max(0.5 if s["fogWeight"] is None else s["fogWeight"] for s in segments)
    return {
        "fogMinutes": round(fog),
        "fogAdjustedMin": round(duration + prefs["alphaSlowdown"] * fog),
        "fogAvoidanceScore": max(0, min(100, round(100 * (1 - penalised / base)))),
        "compositeExposureScore": round((0.7 * ratio + 0.3 * max_weight) * 100),
        "peakSegmentLevel": segments[peak]["level"],
        "peakSegmentName": segments[peak].get("segmentName"),
        "peakSegmentIndex": peak,
    }


def evaluate_advice(best_fog, coverage, prefs):
    """Returns (advice, confidence). Confidence uses coverage only (all we are given)."""
    confidence = "high" if coverage >= 90 else "medium" if coverage >= 75 else "low"
    stop = (
        best_fog is None
        or coverage < prefs["minCoveragePct"]
        or best_fog > prefs["maxExposureMinutes"]
    )
    return ("postpone_or_reassess" if stop else "proceed_with_care"), confidence