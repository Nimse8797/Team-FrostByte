"""Lambda entry point for API Gateway HTTP API: backend.api.handler.lambda_handler"""
import json
import logging
from datetime import datetime

from backend.routing.provider import RoutingError

from . import deps
from .planner import build_plan, iso
from .validation import IST, BadRequest

log = logging.getLogger()
log.setLevel(logging.INFO)
VERSION = "0.1.0"


def reply(status, body):
    return {"statusCode": status, "headers": {"Content-Type": "application/json"},
            "body": json.dumps(body, ensure_ascii=False)}


def fail(status, error, message):
    return reply(status, {"error": error, "message": message})


def lambda_handler(event, context):
    method = event.get("requestContext", {}).get("http", {}).get("method", "")
    path = event.get("rawPath", "").rstrip("/")
    try:
        if method == "GET" and path.endswith("/health"):
            return reply(200, {"status": "ok", "version": VERSION, "service": "fogwindow-api",
                               "timestamp": iso(datetime.now(IST))})
        if method == "POST" and path.endswith("/plan"):
            body = json.loads(event.get("body") or "")
            return reply(200, build_plan(body, deps.load()))
        if method == "POST" and path.endswith("/replay"):
            return fail(501, "NOT_IMPLEMENTED", "Replay needs the saved weather dataset from backend/replay.")
        return fail(404, "NOT_FOUND", "Unknown endpoint.")
    except (json.JSONDecodeError, BadRequest) as exc:
        return fail(400, "VALIDATION_ERROR", str(exc))
    except RoutingError as exc:
        log.exception("routing failed")
        return fail(502, "ROUTING_ERROR", str(exc))
    except ImportError:
        log.exception("weather/risk modules missing")
        return fail(503, "DEPENDENCY_MISSING", "Weather/risk modules are not deployed.")
    except Exception:
        log.exception("unhandled")
        return fail(500, "INTERNAL_ERROR", "Trip planning failed.")
