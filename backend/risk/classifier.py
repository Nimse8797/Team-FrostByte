"""
classifier.py - turns raw weather numbers into a fog level for ONE route point.

Rules (from the shared contract):
  visibility < 200 m      -> "dense"     weight 1.0
  200 - 499 m             -> "moderate"  weight 0.7
  500 - 999 m             -> "light"     weight 0.3
  1000 m or more          -> "clear"     weight 0.0
  missing / stale / bad   -> "unknown"   weight None (NEVER treated as clear)
"""

import math

# Tunable settings
MAX_DATA_AGE_MIN = 180        # older than this = stale -> unknown
FALLBACK_LEVEL = "moderate"      # cautious level when only the humidity proxy fires
FALLBACK_HUMIDITY_MIN = 95    # %
FALLBACK_DEW_GAP_MAX = 1.0    # deg C
FALLBACK_WIND_MAX = 2.0       # m/s

FOG_WEIGHTS = {
    "dense": 1.0,
    "moderate": 0.7,
    "light": 0.3,
    "clear": 0.0,
    "unknown": None,
}


def _is_number(value):
    """True only for real numbers (not None, not NaN, not text)."""
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and not math.isnan(value)
    )


def level_from_visibility(visibility_m):
    """Visibility in metres -> level name. Bad input -> 'unknown'."""
    if not _is_number(visibility_m) or visibility_m < 0:
        return "unknown"
    if visibility_m < 200:
        return "dense"
    if visibility_m < 500:
        return "moderate"
    if visibility_m < 1000:
        return "light"
    return "clear"


def fallback_proxy(humidity_pct, temp_c, dew_point_c, wind_ms):
    """
    Used ONLY when direct visibility is missing.
    Fires if: humidity >= 95%, |temp - dew point| <= 1 C, wind < 2 m/s.
    Returns the fallbackSignal dict, or None if the rule does not fire
    (or any input is missing).
    """
    inputs = (humidity_pct, temp_c, dew_point_c, wind_ms)
    if not all(_is_number(x) for x in inputs):
        return None

    fires = (
        humidity_pct >= FALLBACK_HUMIDITY_MIN
        and abs(temp_c - dew_point_c) <= FALLBACK_DEW_GAP_MAX
        and wind_ms < FALLBACK_WIND_MAX
    )
    if not fires:
        return None

    return {
        "used": True,
        "humidityPct": humidity_pct,
        "tempC": temp_c,
        "dewPointC": dew_point_c,
        "windMs": wind_ms,
        "note": "Estimated from humidity/dew point/wind, not measured visibility.",
    }


def classify_point(
    visibility_m=None,
    humidity_pct=None,
    temp_c=None,
    dew_point_c=None,
    wind_ms=None,
    data_age_min=None,
):
    """
    Main function. Returns the segment weather fields:
      visibilityM, level, fogWeight, dataSource, fallbackSignal
    """
    # 1. Stale data is treated as missing (never silently reused).
    is_stale = _is_number(data_age_min) and data_age_min > MAX_DATA_AGE_MIN
    if is_stale:
        visibility_m = None
        humidity_pct = temp_c = dew_point_c = wind_ms = None

    # 2. Direct visibility available -> use it.
    level = level_from_visibility(visibility_m)
    if level != "unknown":
        return {
            "visibilityM": visibility_m,
            "level": level,
            "fogWeight": FOG_WEIGHTS[level],
            "dataSource": "open-meteo",
            "fallbackSignal": None,
        }

    # 3. No visibility -> try the cautious proxy.
    signal = fallback_proxy(humidity_pct, temp_c, dew_point_c, wind_ms)
    if signal is not None:
        return {
            "visibilityM": None,  # proxy is NOT a measurement
            "level": FALLBACK_LEVEL,
            "fogWeight": FOG_WEIGHTS[FALLBACK_LEVEL],
            "dataSource": "open-meteofallback-proxy",
            "fallbackSignal": signal,
        }

    # 4. Nothing usable -> unknown (not clear).
    return {
        "visibilityM": None,
        "level": "unknown",
        "fogWeight": None,
        "dataSource": "none",
        "fallbackSignal": None,
    }