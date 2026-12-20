"""Smoke test for a deployed FogWindow API (needs only Python 3).

    python tests/smoke_test.py https://<id>.execute-api.ap-south-1.amazonaws.com/Prod

Checks /health, /plan, the three /replay scenarios and /voice. Exit code 0 means all passed.
The first /plan after a quiet period can take ~16 s (cold start, uncached weather)."""
import base64
import json
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
REPLAYS = ["replay-2025-12-24-forecast-miss", "replay-2025-12-29-dense", "replay-2025-12-29-partial"]
failures = []


def call(base, method, path, body=None, timeout=40):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(base + path, data=data, method=method,
                                 headers={"Content-Type": "application/json"})
    start = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read().decode() or "{}"), time.time() - start
    except urllib.error.HTTPError as e:
        try:
            payload = json.loads(e.read().decode())
        except Exception:
            payload = {}
        return e.code, payload, time.time() - start
    except Exception as e:  # network error, timeout
        return 0, {"error": type(e).__name__}, time.time() - start


def check(name, ok, detail=""):
    print(f"{'PASS' if ok else 'FAIL'}  {name}  {detail}")
    if not ok:
        failures.append(name)


def plan_request():
    day = (datetime.now(IST) + timedelta(days=1)).strftime("%Y-%m-%d")
    return {
        "origin": {"label": "New Delhi (Connaught Place)", "lat": 28.6139, "lng": 77.209},
        "destination": {"label": "Agra (Taj East / Inner Ring)", "lat": 27.1767, "lng": 78.0081},
        "departureWindow": {"startIso": f"{day}T05:00:00+05:30", "endIso": f"{day}T08:00:00+05:30",
                            "stepMinutes": 30},
        "mode": "cab",
        "preferences": {"maxExposureMinutes": 45, "minCoveragePct": 75, "alphaSlowdown": 0.4,
                        "includeMinorRoadPenalty": False},
    }


def main(base):
    base = base.rstrip("/")
    code, body, _ = call(base, "GET", "/health")
    check("GET /health", code == 200 and body.get("status") == "ok", f"HTTP {code}")

    code, body, secs = call(base, "POST", "/plan", plan_request())
    check("POST /plan returns 200", code == 200, f"HTTP {code} {body.get('message', '')}")
    if code == 200:
        names = [r["routeName"] for r in body["results"][0]["routes"]]
        warnings = " ".join(body["quality"]["warnings"]).lower()
        check("/plan has at least 3 departure times", len(body["results"]) >= 3, f"{len(body['results'])}")
        check("/plan has 2 routes", len(names) >= 2, str(names))
        check("/plan weather coverage above 0", body["quality"]["weatherCoveragePct"] > 0,
              f"{body['quality']['weatherCoveragePct']}%")
        check("/plan is live (no fixture or simulated warning)",
              "fixture" not in warnings and "simulated" not in warnings, warnings or "no warnings")
        check("/plan answers within 35 s", secs < 35, f"{secs:.1f}s (warm requests should be ~3-4 s)")
        reason = json.dumps(body["recommendation"]).lower()
        check("/plan never says 'safe'", " safe" not in reason.replace("safe route", ""), "")

    for scenario in REPLAYS:
        code, body, _ = call(base, "POST", "/replay", {"scenarioId": scenario})
        check(f"POST /replay {scenario}", code == 200 and body.get("isHistoricalReplay") is True, f"HTTP {code}")

    code, body, _ = call(base, "POST", "/voice", {"text": "फ़ॉगविंडो परीक्षण संदेश।", "language": "hi-IN"})
    ok = code == 200 and len(base64.b64decode(body.get("audioBase64", ""))) > 0
    check("POST /voice returns audio", ok, f"HTTP {code} {body.get('message', '')}")

    print("\nALL PASSED" if not failures else f"\n{len(failures)} FAILED: {failures}")
    return 1 if failures else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
