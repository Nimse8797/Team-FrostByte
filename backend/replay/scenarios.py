"""Replay scenario settings. The dates are real days chosen from OBSERVED Delhi airport
METAR before looking at any forecast output (see validation/find_fog_days.py and
validation/find_clearing_days.py). Their weather is the saved Open-Meteo historical
forecast (capture.py), so replay shows what OUR forecast said, even where it disagrees
with what was observed."""
from backend.routing.fixtures import CORRIDORS

SCENARIOS = {
    "replay-2025-12-24-forecast-miss": {
        "date": "2025-12-24", "title": "Forecast miss (fog observed, forecast clear)",
        "observed": "Observed at Delhi airport (METAR): 97 m at 05:00 IST, first reaching 1,000 m at 10:00 IST. Our saved forecast showed no fog.",
        "maxExposureMinutes": 45, "minCoveragePct": 75, "simulateGaps": False,
    },
    "replay-2025-12-29-dense": {
        "date": "2025-12-29", "title": "Persistent dense fog",
        "observed": "Observed at Delhi airport (METAR): 48 m at every reading from 05:00 to 08:00 IST.",
        "maxExposureMinutes": 45, "minCoveragePct": 75, "simulateGaps": False,
    },
    "replay-2025-12-29-partial": {
        "date": "2025-12-29", "title": "Missing visibility data (simulated gaps)",
        "observed": "Observed at Delhi airport (METAR): 48 m at every reading from 05:00 to 08:00 IST.",
        "maxExposureMinutes": 45, "minCoveragePct": 80, "simulateGaps": True,
    },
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
