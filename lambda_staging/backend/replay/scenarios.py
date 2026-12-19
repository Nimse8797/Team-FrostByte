"""Replay scenario settings. The dates are real days; their weather is captured from
Open-Meteo's historical forecast (capture.py) and saved in backend/replay/data/."""
from backend.routing.fixtures import CORRIDORS

SCENARIOS = {
    "replay-2025-12-28-morning": {"date": "2025-12-28", "maxExposureMinutes": 45,
                                  "minCoveragePct": 75, "simulateGaps": False},
    "replay-2026-01-04-dense": {"date": "2026-01-04", "maxExposureMinutes": 45,
                                "minCoveragePct": 75, "simulateGaps": False},
    "replay-2026-01-11-partial": {"date": "2026-01-11", "maxExposureMinutes": 45,
                                  "minCoveragePct": 80, "simulateGaps": True},
}


def bucket_key(lat, lng):
    """Same ~1 km location bucket for saving and for lookup."""
    return f"{lat:.2f},{lng:.2f}"


def build_request(scenario):
    """A valid /plan body for the default Delhi-Agra trip, 05:00-08:00 IST every 30 min."""
    date = scenario["date"]
    first, last = CORRIDORS[0]["points"][0], CORRIDORS[0]["points"][-1]   # [lat, lng]
    return {
        "origin": {"lat": first[0], "lng": first[1]},
        "destination": {"lat": last[0], "lng": last[1]},
        "departureWindow": {"startIso": f"{date}T05:00:00+05:30",
                            "endIso": f"{date}T08:00:00+05:30", "stepMinutes": 30},
        "mode": "car",
        "preferences": {"maxExposureMinutes": scenario["maxExposureMinutes"],
                        "minCoveragePct": scenario["minCoveragePct"],
                        "alphaSlowdown": 0.4, "includeMinorRoadPenalty": True},
    }