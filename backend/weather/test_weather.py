import time
from datetime import datetime, timezone

import pytest

import backend.weather.client as client


def fake_record(vis, rh=(50, 50, 50), temp=(15, 15, 15), dew=(5, 5, 5), wind=(3, 3, 3)):
    times = [datetime(2026, 12, 19, h, 0, tzinfo=timezone.utc) for h in (2, 3, 4)]
    return {
        "times": times,
        "fetched_at": time.time(),
        "vars": {
            "visibility": list(vis),
            "relative_humidity_2m": list(rh),
            "temperature_2m": list(temp),
            "dew_point_2m": list(dew),
            "wind_speed_10m": list(wind),
        },
    }


def use(monkeypatch, record):
    monkeypatch.setattr(client, "fetch_hourly", lambda lat, lon: record)


def test_arrival_matches_nearest_hour(monkeypatch):
    use(monkeypatch, fake_record([100, 600, 5000]))
    # 08:40 IST = 03:10 UTC -> nearest hour is 03:00 -> 600 m -> light
    r = client.weather_for_point(27.18, 78.02, "2026-12-19T08:40:00+05:30")
    assert r["level"] == "light" and r["visibilityM"] == 600


def test_outside_forecast_range_is_unknown(monkeypatch):
    use(monkeypatch, fake_record([100, 600, 5000]))
    r = client.weather_for_point(27.18, 78.02, "2026-12-19T09:00:00+00:00")
    assert r["level"] == "unknown" and r["warning"]


def test_proxy_used_when_visibility_missing(monkeypatch):
    use(monkeypatch, fake_record([None] * 3, rh=(97,) * 3, temp=(8.0,) * 3,
                                 dew=(7.5,) * 3, wind=(1.0,) * 3))
    r = client.weather_for_point(27.18, 78.02, "2026-12-19T03:00:00+00:00")
    assert r["dataSource"] == "open-meteofallback-proxy"
    assert r["visibilityM"] is None and r["fallbackSignal"]["used"] is True


def test_api_error_gives_unknown_with_warning(monkeypatch):
    use(monkeypatch, {"error": "Weather API failed: timeout"})
    r = client.weather_for_point(27.18, 78.02, "2026-12-19T03:00:00+00:00")
    assert r["level"] == "unknown" and "failed" in r["warning"]


def test_invalid_input_raises():
    with pytest.raises(ValueError):
        client.weather_for_point(999, 78.02, "2026-12-19T03:00:00+00:00")
    with pytest.raises(ValueError):
        client.weather_for_point(27.18, 78.02, "2026-12-19T03:00:00")   # no offset
    with pytest.raises(ValueError):
        client.weather_for_point(27.18, 78.02, "not-a-time")


def test_lead_hours():
    now = datetime(2026, 12, 19, 0, 0, tzinfo=timezone.utc)
    assert client.forecast_lead_hours("2026-12-19T05:30:00+05:30", now=now) == 0.0
    assert client.forecast_lead_hours("2026-12-19T12:00:00+00:00", now=now) == 12.0