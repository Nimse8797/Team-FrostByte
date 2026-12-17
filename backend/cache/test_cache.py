import json
from datetime import datetime, timezone

from backend.cache import weather
from backend.cache.dynamo import DynamoCache


class FakeTable:
    def __init__(self, item=None, fail_get=False, fail_put=False):
        self.item = item
        self.fail_get = fail_get
        self.fail_put = fail_put
        self.calls = []

    def get_item(self, **kwargs):
        self.calls.append(("get", kwargs))
        if self.fail_get:
            raise RuntimeError("DynamoDB unavailable")
        return {"Item": self.item} if self.item is not None else {}

    def put_item(self, **kwargs):
        self.calls.append(("put", kwargs))
        if self.fail_put:
            raise RuntimeError("DynamoDB unavailable")


def cached_item(payload, expires_at, now=1000):
    return {
        "pk": "key",
        "payload": json.dumps(payload),
        "cachedAt": now - 10,
        "expiresAt": expires_at,
        "ttl": int(expires_at),
    }


def make_cache(table, now=1000, ttl=1800):
    return DynamoCache(table_name="test-table", client=table, clock=lambda: now, ttl_seconds=ttl)


def test_cache_hit_returns_payload_without_loading():
    table = FakeTable(cached_item({"visibilityM": 600}, 1300))
    cache = make_cache(table)
    assert cache.get("key") == {"visibilityM": 600}
    assert [call[0] for call in table.calls] == ["get"]


def test_cache_miss_returns_none():
    table = FakeTable()
    cache = make_cache(table)
    assert cache.get("key") is None
    assert [call[0] for call in table.calls] == ["get"]


def test_expired_item_is_a_miss():
    table = FakeTable(cached_item({"visibilityM": 600}, 999))
    cache = make_cache(table)
    assert cache.get("key") is None


def test_dynamo_ttl_future_does_not_override_expired_at():
    item = cached_item({"visibilityM": 600}, 999)
    item["ttl"] = 999999
    cache = make_cache(FakeTable(item))
    assert cache.get("key") is None


def test_missing_expiry_is_a_miss():
    item = cached_item({"visibilityM": 600}, 1300)
    del item["expiresAt"]
    cache = make_cache(FakeTable(item))
    assert cache.get("key") is None


def test_expired_item_triggers_fresh_load():
    table = FakeTable(cached_item({"visibilityM": 600}, 999))
    cache = make_cache(table)
    assert cache.get_or_load("key", lambda: {"visibilityM": 900}) == {"visibilityM": 900}
    assert [call[0] for call in table.calls] == ["get", "put"]


def test_get_error_is_treated_as_miss():
    table = FakeTable(fail_get=True)
    cache = make_cache(table)
    assert cache.get("key") is None
    assert cache.get_or_load("key", lambda: {"fresh": True}) == {"fresh": True}


def test_put_error_does_not_break_caller():
    table = FakeTable(fail_put=True)
    cache = make_cache(table)
    cache.put("key", {"visibilityM": 600})
    assert [call[0] for call in table.calls] == ["put"]


def test_malformed_payload_is_a_miss():
    item = cached_item({"visibilityM": 600}, 1300)
    item["payload"] = "not-json"
    cache = make_cache(FakeTable(item))
    assert cache.get("key") is None


def test_ttl_is_clamped_to_safe_maximum():
    table = FakeTable()
    cache = make_cache(table, ttl=999999)
    cache.put("key", {"visibilityM": 600})
    written = table.calls[0][1]["Item"]
    assert written["expiresAt"] - written["cachedAt"] == 180 * 60
    assert written["ttl"] == int(written["expiresAt"])


def test_put_never_writes_python_floats():
    table = FakeTable()
    cache = make_cache(table, now=1000.75, ttl=60)
    cache.put("key", {"visibilityM": 600})
    written = table.calls[0][1]["Item"]
    assert isinstance(written["cachedAt"], int)
    assert isinstance(written["expiresAt"], int)
    assert isinstance(written["ttl"], int)


def test_weather_hit_returns_datetime_records(monkeypatch):
    times = [datetime(2026, 12, 19, 4, 0, tzinfo=timezone.utc)]
    payload = weather._encode({"times": times, "vars": {"visibility": [600]}, "fetched_at": 990})
    table = FakeTable(cached_item(payload, 1300))
    monkeypatch.setattr(weather, "cache", make_cache(table))
    monkeypatch.setattr(weather, "_ORIGINAL_FETCH", lambda lat, lon: {"error": "should not be called"})
    record = weather.cached_fetch_hourly(27.18, 78.02)
    assert record["times"] == times
    assert record["vars"] == {"visibility": [600]}
    assert record["fetched_at"] == 990


def test_weather_errors_are_not_cached(monkeypatch):
    table = FakeTable()
    monkeypatch.setattr(weather, "cache", make_cache(table))
    monkeypatch.setattr(weather, "_ORIGINAL_FETCH", lambda lat, lon: {"error": "Weather API failed"})
    assert weather.cached_fetch_hourly(27.18, 78.02) == {"error": "Weather API failed"}
    assert [call[0] for call in table.calls] == ["get"]
