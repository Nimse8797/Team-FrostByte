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


def _call(client, origin, destination, via):
    args = {
        "Origin": [origin[1], origin[0]],
        "Destination": [destination[1], destination[0]],
        "TravelMode": "Car",
        "LegGeometryFormat": "Simple",
        "LegAdditionalFeatures": ["Summary"],
    }
    if via:
        args["Waypoints"] = [{"Position": [lng, lat], "PassThrough": True} for lat, lng in via]
    else:
        args["MaxAlternatives"] = 2
    return client.calculate_routes(**args).get("Routes", [])


def _parse(route):
    path, metres, seconds = [], 0, 0
    for leg in route["Legs"]:
        path += [(lat, lng) for lng, lat in leg["Geometry"]["LineString"]]
        overview = leg["VehicleLegDetails"]["Summary"]["Overview"]
        metres += overview["Distance"]
        seconds += overview["Duration"]
    return path, round(metres / 1000, 1), round(seconds / 60)


def aws_routes(origin, destination, client=None):
    if client is None:
        import boto3
        from botocore.config import Config
        client = boto3.client("geo-routes", region_name=os.getenv("AWS_REGION", "ap-south-1"),
                              config=Config(connect_timeout=2, read_timeout=4,
                                            retries={"max_attempts": 1}))
    routes = []
    try:
        if _is_delhi_agra(origin, destination):
            for c in CORRIDORS:  # one call per corridor, forced through its via-points
                found = _call(client, origin, destination, c["via"])
                if found:
                    path, km, mins = _parse(found[0])
                    routes.append({"routeId": c["routeId"], "routeName": c["routeName"],
                                   "roadSummary": c["roadSummary"], "distanceKm": km,
                                   "durationMin": mins, "path": path,
                                   "minorRoadPenaltyMin": c["minorRoadPenaltyMin"]})
        else:
            for i, found in enumerate(_call(client, origin, destination, None), 1):
                path, km, mins = _parse(found)
                routes.append({"routeId": f"r{i}", "routeName": f"Route {i}",
                               "roadSummary": "Amazon Location alternative", "distanceKm": km,
                               "durationMin": mins, "path": path, "minorRoadPenaltyMin": 0})
    except Exception as exc:
        raise RoutingError(f"Amazon Location request failed: {type(exc).__name__}") from exc
    return routes


def get_routes(origin, destination):
    """Returns (routes, warnings)."""
    if os.getenv("ROUTE_PROVIDER", "aws") == "fixture":
        return fixture_routes(origin, destination), [
            "Route geometry, distance and duration come from a saved fixture, not live routing."]
    return aws_routes(origin, destination), []
