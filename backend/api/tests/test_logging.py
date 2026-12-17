import json
import logging
from types import SimpleNamespace

import backend.replay
from backend.api import handler


def make_event(method, path, body=None):
    return {
        "requestContext": {"http": {"method": method}},
        "rawPath": path,
        "body": json.dumps(body) if body is not None else "",
    }


def test_health_logs_status(caplog):
    caplog.set_level(logging.INFO)
    response = handler.lambda_handler(make_event("GET", "/health"), None)
    assert response["statusCode"] == 200
    assert "endpoint=health" in caplog.text
    assert "status=200" in caplog.text
    assert "duration_ms=" in caplog.text


def test_plan_logs_status(monkeypatch, caplog):
    caplog.set_level(logging.INFO)
    monkeypatch.setattr(handler, "deps", SimpleNamespace(load=lambda: SimpleNamespace(warnings=[])))
    monkeypatch.setattr(handler, "build_plan", lambda body, deps: {"results": []})
    response = handler.lambda_handler(make_event("POST", "/plan", {"mode": "car"}), None)
    assert response["statusCode"] == 200
    assert "endpoint=plan" in caplog.text
    assert "status=200" in caplog.text


def test_replay_logs_status(monkeypatch, caplog):
    caplog.set_level(logging.INFO)
    monkeypatch.setattr(backend.replay, "run_replay", lambda scenario_id: {"results": []})
    response = handler.lambda_handler(make_event("POST", "/replay", {"scenarioId": "test"}), None)
    assert response["statusCode"] == 200
    assert "endpoint=replay" in caplog.text
    assert "status=200" in caplog.text


def test_error_logs_do_not_expose_secrets(monkeypatch, caplog):
    caplog.set_level(logging.ERROR)
    monkeypatch.setattr(handler, "deps", SimpleNamespace(load=lambda: SimpleNamespace(warnings=[])))

    def boom(body, deps):
        raise RuntimeError("AWS_SECRET_ACCESS_KEY=hunter2 api_key=abc123")

    monkeypatch.setattr(handler, "build_plan", boom)
    response = handler.lambda_handler(make_event("POST", "/plan", {"mode": "car"}), None)
    assert response["statusCode"] == 500
    assert "hunter2" not in caplog.text
    assert "abc123" not in caplog.text
    assert "RuntimeError" in caplog.text
    assert "endpoint=plan" in caplog.text
