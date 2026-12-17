from backend.risk.classifier import classify_point, fallback_proxy, level_from_visibility
from backend.risk.exposure import score_route, decide_advice


def seg(level, weight, minutes=30, source="open-meteo"):
    return {"level": level, "fogWeight": weight, "minutes": minutes, "dataSource": source}


def test_visibility_band_edges():
    cases = [(0, "dense"), (199.9, "dense"), (200, "moderate"), (499, "moderate"),
             (500, "light"), (999, "light"), (1000, "clear"), (20000, "clear")]
    for vis, expected in cases:
        assert level_from_visibility(vis) == expected


def test_bad_visibility_is_unknown():
    for bad in (None, -5, float("nan"), "abc", True):
        assert level_from_visibility(bad) == "unknown"
    assert classify_point(None)["fogWeight"] is None


def test_fallback_fires_only_when_all_conditions_met():
    assert fallback_proxy(95, 10, 9.0, 1.9) is not None      # exactly on the limits
    assert fallback_proxy(94, 10, 9.5, 1.0) is None          # humidity too low
    assert fallback_proxy(96, 10, 8.5, 1.0) is None          # dew gap too big
    assert fallback_proxy(96, 10, 9.5, 2.0) is None          # wind not < 2
    assert fallback_proxy(96, None, 9.5, 1.0) is None        # missing input


def test_stale_data_is_unknown():
    r = classify_point(2000, data_age_min=500)
    assert r["level"] == "unknown" and r["visibilityM"] is None


def test_direct_visibility_beats_fallback():
    r = classify_point(5000, 99, 10, 10, 0.5)
    assert r["level"] == "clear" and r["dataSource"] == "open-meteo"


def test_fog_minutes_and_score_bounds():
    r = score_route([seg("dense", 1.0), seg("light", 0.3), seg("clear", 0.0)], 90, 12)
    assert r["fogMinutes"] == 39.0
    assert r["fogAdjustedMin"] == 105.6
    assert r["fogAvoidanceScore"] == 56.7
    assert score_route([seg("dense", 1.0)] * 3, 90)["fogAvoidanceScore"] == 0
    assert score_route([seg("clear", 0.0)] * 3, 90)["fogAvoidanceScore"] == 100


def test_unknown_not_counted_as_clear():
    r = score_route([seg("dense", 1.0), seg("unknown", None)], 60, 12)
    assert r["weatherCoveragePct"] == 50.0
    assert r["confidence"] == "low"


def test_peak_segment_guardrail():
    segs = [seg("clear", 0.0), {**seg("dense", 1.0), "name": "Mathura bypass"}, seg("clear", 0.0)]
    r = score_route(segs, 90, 12)
    assert r["peakSegmentLevel"] == "dense"
    assert r["peakSegmentIndex"] == 1
    assert r["peakSegmentName"] == "Mathura bypass"
    assert r["compositeExposureScore"] == 53.3   # 0.7*33.3 + 0.3*100


def test_even_split_when_minutes_missing():
    segs = [{"level": "dense", "fogWeight": 1.0}, {"level": "clear", "fogWeight": 0.0}]
    assert score_route(segs, 60)["fogMinutes"] == 30.0


def test_empty_segments_do_not_crash():
    r = score_route([], 60)
    assert r["peakSegmentLevel"] == "unknown" and r["confidence"] == "low"


def test_postpone_when_all_options_poor():
    bad = score_route([seg("dense", 1.0)] * 3, 90, 12)
    assert decide_advice([bad, bad])["advice"] == "postpone_or_reassess"


def test_proceed_when_one_option_good():
    bad = score_route([seg("dense", 1.0)] * 3, 90, 12)
    good = score_route([seg("clear", 0.0)] * 3, 90, 12)
    assert decide_advice([bad, good])["advice"] == "proceed_with_care"


def test_postpone_when_coverage_low():
    thin = score_route([seg("clear", 0.0), seg("unknown", None, 60)], 90, 12)
    assert decide_advice([thin])["advice"] == "postpone_or_reassess"