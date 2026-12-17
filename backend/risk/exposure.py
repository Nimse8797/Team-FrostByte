"""
exposure.py - turns a list of classified segments into route-level numbers.

Input segments need: level, fogWeight (None if unknown), minutes (travel time).
If "minutes" is missing, the route duration is split evenly.
"""

# Tunable settings
ALPHA = 0.4                   # slowdown per fog minute (an assumption, not measured)
PEAK_SHARE = 0.3              # 70% average exposure + 30% worst segment
EXPOSURE_THRESHOLD = 40       # composite score above this = poor option
MIN_COVERAGE_PCT = 60         # below this, data is too thin to compare

LEVEL_ORDER = ["clear", "light", "moderate", "dense"]  # worst is last


def _segment_minutes(segments, duration_min):
    """Travel minutes per segment (even split if not provided)."""
    even = duration_min / len(segments) if segments else 0
    return [s.get("minutes") if s.get("minutes") is not None else even for s in segments]


def _confidence(coverage_pct, lead_hours, fallback_share):
    """low / medium / high from coverage, forecast lead time, proxy usage."""
    if coverage_pct >= 90 and (lead_hours is not None and lead_hours <= 24):
        score = 2
    elif coverage_pct >= 70 and (lead_hours is None or lead_hours <= 72):
        score = 1
    else:
        score = 0
    if fallback_share > 0.3:          # lots of proxy data -> less trust
        score = max(0, score - 1)
    return ["low", "medium", "high"][score]


def score_route(segments, duration_min, forecast_lead_hours=None):
    """Returns the route fields the contract needs."""
    mins = _segment_minutes(segments, duration_min)
    total = sum(mins)

    fog_minutes = 0.0
    known_minutes = 0.0
    fallback_minutes = 0.0
    peak_idx, peak_weight = None, -1.0

    for i, (seg, m) in enumerate(zip(segments, mins)):
        w = seg.get("fogWeight")
        if w is None:                       # unknown: not counted as clear
            continue
        known_minutes += m
        fog_minutes += m * w
        if seg.get("dataSource") == "open-meteofallback-proxy":
            fallback_minutes += m
        if w > peak_weight:
            peak_weight, peak_idx = w, i

    coverage = 100 * known_minutes / total if total else 0
    fallback_share = fallback_minutes / known_minutes if known_minutes else 0

    # Fog Avoidance Score: higher is better, kept between 0 and 100
    avoidance = 100 * (1 - fog_minutes / total) if total else 0
    avoidance = max(0, min(100, avoidance))

    # Peak segment (worst single segment)
    if peak_idx is None:
        peak_level, peak_name = "unknown", None
    else:
        peak_level = segments[peak_idx].get("level", "unknown")
        peak_name = segments[peak_idx].get("name") or f"Segment {peak_idx + 1}"

    # Composite exposure: 0-100, HIGHER = MORE fog exposure (worse)
    avg_exposure = 100 * fog_minutes / total if total else 0
    peak_exposure = 100 * max(peak_weight, 0)
    composite = (1 - PEAK_SHARE) * avg_exposure + PEAK_SHARE * peak_exposure

    return {
        "fogMinutes": round(fog_minutes, 1),
        "fogAdjustedMin": round(duration_min + ALPHA * fog_minutes, 1),
        "fogAvoidanceScore": round(avoidance, 1),
        "peakSegmentLevel": peak_level,
        "peakSegmentName": peak_name,
        "peakSegmentIndex": peak_idx,
        "compositeExposureScore": round(composite, 1),
        "weatherCoveragePct": round(coverage, 1),
        "confidence": _confidence(coverage, forecast_lead_hours, fallback_share),
    }


def decide_advice(route_scores):
    """
    route_scores: list of score_route() results for ALL route/departure options.
    Returns {"advice": ..., "reason": ...}
    """
    usable = [r for r in route_scores if r["weatherCoveragePct"] >= MIN_COVERAGE_PCT]
    if not usable:
        return {
            "advice": "postpone_or_reassess",
            "reason": "Weather data coverage is too low to compare options reliably.",
        }
    if all(r["compositeExposureScore"] > EXPOSURE_THRESHOLD for r in usable):
        return {
            "advice": "postpone_or_reassess",
            "reason": "All options have high predicted fog exposure. Conditions may change; reassess later.",
        }
    return {
        "advice": "proceed_with_care",
        "reason": "Lower predicted fog exposure found. Conditions may change.",
    }