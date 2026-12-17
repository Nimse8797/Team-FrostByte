"""
export_frontend.py - builds JSON in the exact shape of the frontend's ValidationReport
(frontend/src/types/fogwindow.ts) from the REAL METAR comparison.
Only stations that returned data are included (VIDP; VIAG has no METAR visibility).

Run:  python -m validation.export_frontend
Output: validation/validation_report_frontend.json
"""
import json
from datetime import timedelta

from validation import metar_validation as mv

STATION = "VIDP"
TRACE_DATE = "2025-12-24"        # same day as the forecast-miss replay scenario
IST = timedelta(hours=5, minutes=30)


def outcome(p):
    predicted = p["forecastM"] < mv.EVENT_THRESHOLD_M
    observed = p["observedM"] < mv.EVENT_THRESHOLD_M
    if predicted and observed:
        return "Hit"
    if predicted:
        return "False Alarm"
    if observed:
        return "Miss"
    return "Correct Clear"


def main():
    lat, lon = mv.STATIONS[STATION]
    obs, _ = mv.fetch_metar(STATION)
    pairs, total = mv.pair_up(mv.fetch_forecast(lat, lon), obs)
    m = mv.compute_metrics(pairs, total)
    c = m["counts"]

    with open("validation/validation_report.json", encoding="utf-8") as f:
        limitations = json.load(f)["limitations"]

    # Hourly trace for one day: UTC hours 00-05 = 05:30-10:30 IST
    trace = []
    for p in sorted(pairs, key=lambda p: p["time"]):
        if p["time"].strftime("%Y-%m-%d") == TRACE_DATE and p["time"].hour <= 5:
            trace.append({
                "hourLabel": (p["time"] + IST).strftime("%H:%M"),
                "forecastVisibilityM": round(p["forecastM"]),
                "metarObservedM": round(p["observedM"]),
                "thresholdM": mv.EVENT_THRESHOLD_M,
                "outcome": outcome(p),
            })

    report = {
        "corridor": "Delhi - Agra corridor (validated at Delhi airport VIDP only)",
        "samplePeriod": "1 Dec 2025 to 31 Jan 2026 (fog-prone hours, about 00:30-11:30 IST)",
        "lowVisibilityThresholdM": mv.EVENT_THRESHOLD_M,
        "totalPlannedSamples": total,
        "usablePairedSamples": len(pairs),
        "metrics": {
            "precision": m["precision"], "recall": m["recall"],
            "falseAlarmRate": m["falseAlarmRate"], "missRate": m["missRate"],
            "coveragePct": m["coveragePct"],
        },
        "stations": [{
            "icao": STATION,
            "stationName": "Indira Gandhi Intl (Delhi)",
            "corridorAnchor": "Delhi airport point (forecast taken at the airport coordinates)",
            "avgDistanceToSampleKm": 0,
            "observationOffsetMin": round(sum(p["gapMin"] for p in pairs) / len(pairs)),
            "samplesCompared": len(pairs),
            "hits": c["truePositive"], "misses": c["falseNegative"],
            "falseAlarms": c["falsePositive"], "correctNegatives": c["trueNegative"],
        }],
        "hourlyTrace": trace,
        "limitations": limitations,
    }
    with open("validation/validation_report_frontend.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print("metrics:", report["metrics"])
    print("station:", report["stations"][0])
    print("trace:", [(t["hourLabel"], t["forecastVisibilityM"], t["metarObservedM"], t["outcome"]) for t in trace])


if __name__ == "__main__":
    main()