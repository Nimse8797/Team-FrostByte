"""Lambda entry point for API Gateway HTTP API: backend.api.handler.lambda_handler"""
import json
import logging
import time
from datetime import datetime

from backend.routing.provider import RoutingError

from . import deps
from .planner import build_plan, iso
from .validation import IST, BadRequest
from .voice import VoiceSynthesisError, synthesize_voice

log = logging.getLogger()
log.setLevel(logging.INFO)
VERSION = "0.1.0"


def reply(status, body):
    return {"statusCode": status, "headers": {"Content-Type": "application/json"},
            "body": json.dumps(body, ensure_ascii=False)}


def fail(status, error, message):
    return reply(status, {"error": error, "message": message})


def _elapsed_ms(started):
    return int((time.monotonic() - started) * 1000)


def _log_request(endpoint, method, status, started):
    log.info("request endpoint=%s method=%s status=%s duration_ms=%d",
             endpoint, method, status, _elapsed_ms(started))


def _log_failure(endpoint, method, status, exc, started):
    log.error("request_failed endpoint=%s method=%s status=%s error=%s duration_ms=%d",
              endpoint, method, status, type(exc).__name__, _elapsed_ms(started))


def lambda_handler(event, context):
    started = time.monotonic()
    method = event.get("requestContext", {}).get("http", {}).get("method", "")
    path = event.get("rawPath", "").rstrip("/")
    endpoint = path.rsplit("/", 1)[-1] or "root"
    try:
        if method == "GET" and path.endswith("/health"):
            response = reply(200, {"status": "ok", "version": VERSION, "service": "fogwindow-api",
                                   "timestamp": iso(datetime.now(IST))})
        elif method == "POST" and path.endswith("/plan"):
            body = json.loads(event.get("body") or "")
            response = reply(200, build_plan(body, deps.load()))
        elif method == "POST" and path.endswith("/replay"):
            from backend.replay import run_replay

            body = json.loads(event.get("body") or "")
            if not isinstance(body, dict) or not body.get("scenarioId"):
                raise BadRequest("scenarioId is required.")
            response = reply(200, run_replay(body["scenarioId"]))
        elif method == "POST" and path.endswith("/voice"):
            body = json.loads(event.get("body") or "")
            response = reply(200, synthesize_voice(body))
        else:
            response = fail(404, "NOT_FOUND", "Unknown endpoint.")
        _log_request(endpoint, method, response["statusCode"], started)
        return response
    except (json.JSONDecodeError, BadRequest) as exc:
        response = fail(400, "VALIDATION_ERROR", str(exc))
        _log_failure(endpoint, method, 400, exc, started)
        return response
    except RoutingError as exc:
        response = fail(502, "ROUTING_ERROR", str(exc))
        _log_failure(endpoint, method, 502, exc, started)
        return response
    except VoiceSynthesisError as exc:
        response = fail(502, "VOICE_ERROR", str(exc))
        _log_failure(endpoint, method, 502, exc, started)
        return response
    except ImportError as exc:
        response = fail(503, "DEPENDENCY_MISSING", "Weather/risk modules are not deployed.")
        _log_failure(endpoint, method, 503, exc, started)
        return response
    except Exception as exc:
        response = fail(500, "INTERNAL_ERROR", "Trip planning failed.")
        _log_failure(endpoint, method, 500, exc, started)
        return response
