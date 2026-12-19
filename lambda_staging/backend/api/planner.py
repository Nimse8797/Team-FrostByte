"""/plan orchestration: routes x departures -> weather -> risk -> ranking."""
from datetime import datetime, timedelta

from backend.routing.provider import get_routes
from backend.routing.sampling import segment_route

from .validation import IST, MODES, validate


def iso(dt):
    return dt.astimezone(IST).replace(second=0, microsecond=0).isoformat()


def hhmm(dt_iso):
    return f"{dt_iso[11:16]} IST"


def build_plan(body, deps, now=None, route_fn=get_routes, check_dates=True):
    now = now or datetime.now(IST)
    req = validate(body, now if check_dates else None)
    prefs = req["preferences"]
    routes, warnings = route_fn(req["origin"], req["destination"])
    warnings = warnings + list(deps.warnings)
    factor = MODES[req["mode"]]

    templates = []
    for r in routes:
        duration = round(r["durationMin"] * factor)
        templates.append((r, duration, segment_route(r["path"], r["distanceKm"], duration)))

    # One batched weather call for every (point, arrival time)
    points = []
    for dep in req["departures"]:
        for _, _, segs in templates:
            for s in segs:
                lat, lng = s["samplePoint"]
                points.append({"lat": lat, "lng": lng,
                               "time": iso(dep + timedelta(minutes=s["midOffsetMin"]))})
    weather = deps.get_weather(points) if points else []
    if len(weather) != len(points):
        raise RuntimeError("Weather provider returned a different number of points.")
    feed = iter(zip(points, weather))

    results, options, total, missing = [], [], 0, 0
    for dep in req["departures"]:
        options_here = []
        for r, duration, segs in templates:
            out, known = [], 0
            for i, s in enumerate(segs, 1):
                point, w = next(feed)
                fallback = w.get("fallbackSignal")
                level, weight = deps.classify(w.get("visibilityM"), fallback, w.get("isStale", False))
                seg = {
                    "segmentId": f"{r['routeId']}-s{i}", "segmentName": s["segmentName"],
                    "coordinates": s["coordinates"], "samplePoint": s["samplePoint"],
                    "distanceKm": s["distanceKm"], "travelMin": round(s["travelMin"], 1),
                    "estimatedArrival": point["time"],
                    "visibilityM": None if w.get("isStale") else w.get("visibilityM"),
                    "level": level, "fogWeight": weight,
                    "dataSource": w["dataSource"], "dataAgeMin": w.get("dataAgeMin"),
                }
                if fallback:
                    seg["fallbackSignal"] = fallback
                out.append(seg)
                known += weight is not None
            total += len(out)
            missing += len(out) - known
            penalty = r["minorRoadPenaltyMin"]
            route = {
                "routeId": r["routeId"], "routeName": r["routeName"],
                "roadSummary": r["roadSummary"], "distanceKm": r["distanceKm"],
                "durationMin": duration,
                "minorRoadPenaltyMin": penalty if prefs["includeMinorRoadPenalty"] else 0,
                **deps.route_metrics(out, duration, prefs, penalty),
                "segments": out,
            }
            options_here.append((route, 100 * known / len(out)))
        # Under-covered routes go last: unknown segments add no fog minutes and would look clearer.
        options_here.sort(key=lambda x: (x[1] < prefs["minCoveragePct"], x[0]["fogMinutes"], x[0]["durationMin"]))
        results.append({"departure": iso(dep), "routes": [x[0] for x in options_here]})
        options += [(iso(dep), route, cov) for route, cov in options_here]

    coverage = round(100 * (total - missing) / total) if total else 0
    eligible = [o for o in options if o[2] >= prefs["minCoveragePct"]]
    best = min(eligible, key=lambda o: (o[1]["fogMinutes"], o[1]["durationMin"])) if eligible else None
    advice, confidence = deps.evaluate_advice(best[1]["fogMinutes"] if best else None, coverage, prefs)

    if advice == "postpone_or_reassess":
        if not routes:
            reason = "No route alternatives were returned."
        elif not best or coverage < prefs["minCoveragePct"]:
            reason = f"Insufficient weather coverage ({coverage}%)."
        else:
            reason = f"All options exceed the {prefs['maxExposureMinutes']:g} minute fog-exposure threshold."
        warnings.append(reason)
        recommendation = {"departure": None, "routeId": None, "routeName": None, "reason": reason,
                          "explanation": "Postpone or reassess later; forecast conditions may change."}
    else:
        dep, route, _ = best
        recommendation = {
            "departure": dep, "routeId": route["routeId"], "routeName": route["routeName"],
            "reason": f"Lower predicted fog exposure ({route['fogMinutes']} fog min).",
            "explanation": (f"Departing at {hhmm(dep)} on {route['routeName']} gives {route['fogMinutes']} "
                            f"predicted fog minutes; peak segment is {route['peakSegmentLevel']} near "
                            f"{route['peakSegmentName']}. Conditions may change."),
        }
        if advice != "postpone_or_reassess":
            same = {o[1]["fogMinutes"] for o in eligible if o[1]["routeId"] == recommendation["routeId"]}
            if len(req["departures"]) > 1 and len(same) == 1:
                recommendation["explanation"] = (
                    f"All compared departure times have the same predicted fog exposure "
                    f"({same.pop()} fog min) on {recommendation['routeName']}. Conditions may change.")        
    if missing:
        warnings.append(f"{missing} segment evaluations have unknown visibility (not treated as clear).")

    lead = max(0, round((req["departures"][0] - now).total_seconds() / 3600))
    return {
        "results": results, "recommendation": recommendation, "advice": advice,
        "quality": {"weatherCoveragePct": coverage, "confidence": confidence,
                    "forecastLeadHours": lead, "dataAsOf": iso(now),
                    "missingSegmentsCount": missing, "totalSegmentsCount": total,
                    "warnings": warnings},
    }
