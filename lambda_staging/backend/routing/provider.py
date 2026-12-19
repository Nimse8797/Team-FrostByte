"""Route providers. Everything returned here is [lat, lng]; AWS speaks [lng, lat]."""
import os

from .fixtures import CORRIDORS
from .sampling import haversine_km


class RoutingError(Exception):
    pass


def _near(a, b, km=8):
    return haversine_km(a, b) <= km


def _is_delhi_agra(origin, destination):
    """Fixtures are only honest for the exact default trip."""
    return _near(origin, CORRIDORS[0]["points"][0]) and _near(destination, CORRIDORS[0]["points"][-1])


def fixture_routes(origin, destination):
    if not _is_delhi_agra(origin, destination):
        raise RoutingError("Saved route fixtures only cover Connaught Place to Agra.")
    return [{**{k: c[k] for k in ("routeId", "routeName", "roadSummary", "distanceKm",
                                   "durationMin", "minorRoadPenaltyMin")},
             "path": list(c["points"])} for c in CORRIDORS]


def _call(client, origin, destination):
    """Amazon's own fastest route plus up to two alternatives, with road names per span."""
    args = {
        "Origin": [origin[1], origin[0]],
        "Destination": [destination[1], destination[0]],
        "TravelMode": "Car",
        "LegGeometryFormat": "Simple",
        "LegAdditionalFeatures": ["Summary"],
        "SpanAdditionalFeatures": ["Names", "Distance"],
        "MaxAlternatives": 2,
    }
    return client.calculate_routes(**args).get("Routes", [])


def _parse(route):
    path, metres, seconds = [], 0, 0
    for leg in route["Legs"]:
        path += [(lat, lng) for lng, lat in leg["Geometry"]["LineString"]]
        overview = leg["VehicleLegDetails"]["Summary"]["Overview"]
        metres += overview["Distance"]
        seconds += overview["Duration"]
    return path, round(metres / 1000, 1), round(seconds / 60)


def _expressway_share(route, total_km, name="yamuna expressway"):
    """Fraction of the route that Amazon labels with this road name (0 if spans are missing)."""
    metres = 0
    for leg in route["Legs"]:
        for span in leg["VehicleLegDetails"].get("Spans", []):
            if any(name in (n.get("Value") or "").lower() for n in span.get("Names", [])):
                metres += span.get("Distance", 0)
    return metres / 1000 / total_km if total_km else 0


def _corridor_routes(parsed):
    """Name routes only from what Amazon reports: the Yamuna Expressway route is the one that
    mostly runs on it, the NH-19 route is the one that barely touches it. Never from guesses."""
    if not parsed:
        return None
    shares = [_expressway_share(r, km) for r, _, km, _ in parsed]
    expressway = max(range(len(parsed)), key=lambda i: shares[i])
    if shares[expressway] < 0.5:
        return None
    others = [i for i in range(len(parsed)) if i != expressway and shares[i] < 0.2]
    chosen = [(expressway, CORRIDORS[0])]
    if others:
        chosen.append((min(others, key=lambda i: shares[i]), CORRIDORS[1]))
    out = []
    for i, corridor in chosen:
        _, path, km, mins = parsed[i]
        out.append({"routeId": corridor["routeId"], "routeName": corridor["routeName"],
                    "roadSummary": corridor["roadSummary"], "distanceKm": km,
                    "durationMin": mins, "path": path,
                    "minorRoadPenaltyMin": corridor["minorRoadPenaltyMin"]})
    return out


def aws_routes(origin, destination, client=None):
    if client is None:
        import boto3
        from botocore.config import Config
        client = boto3.client("geo-routes", region_name=os.getenv("AWS_REGION", "ap-south-1"),
                              config=Config(connect_timeout=2, read_timeout=4,
                                            retries={"max_attempts": 1}))
    try:
        found = _call(client, origin, destination)
        parsed = [(r, *_parse(r)) for r in found]
    except Exception as exc:
        raise RoutingError(f"Amazon Location request failed: {type(exc).__name__}") from exc
    if _is_delhi_agra(origin, destination):
        named = _corridor_routes(parsed)
        if named:
            return named
    return [{"routeId": f"r{i}", "routeName": f"Route {i}",
             "roadSummary": "Amazon Location alternative", "distanceKm": km,
             "durationMin": mins, "path": path, "minorRoadPenaltyMin": 0}
            for i, (_, path, km, mins) in enumerate(parsed, 1)]


def get_routes(origin, destination):
    """Returns (routes, warnings)."""
    if os.getenv("ROUTE_PROVIDER", "aws") == "fixture":
        return fixture_routes(origin, destination), [
            "Route geometry, distance and duration come from a saved fixture, not live routing."]
    return aws_routes(origin, destination), []
