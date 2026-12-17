"""Split a route polyline into ~10 km segments."""
from math import asin, ceil, cos, radians, sin, sqrt

from .fixtures import LANDMARKS


def haversine_km(a, b):
    lat1, lng1, lat2, lng2 = map(radians, (*a, *b))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371.0 * asin(sqrt(h))


def _place(p):
    return min(LANDMARKS, key=lambda m: haversine_km(p, m[1:]))[0]


def _interp(path, cum, d):
    for i in range(1, len(path)):
        if cum[i] >= d:
            span = cum[i] - cum[i - 1]
            f = 0 if span == 0 else (d - cum[i - 1]) / span
            return tuple(round(path[i - 1][k] + f * (path[i][k] - path[i - 1][k]), 5) for k in (0, 1))
    return tuple(path[-1])


def segment_route(path, distance_km, duration_min, max_km=10.0, max_vertices=12):
    """Travel time is shared in proportion to distance (an average-speed assumption)."""
    if len(path) < 2:
        raise ValueError("Route geometry needs at least two points.")
    cum = [0.0]
    for a, b in zip(path, path[1:]):
        cum.append(cum[-1] + haversine_km(a, b))
    total = cum[-1]
    if total <= 0:
        raise ValueError("Route geometry has zero length.")
    n = ceil(total / max_km)
    step = total / n
    segments = []
    for i in range(n):
        start, end = i * step, (i + 1) * step
        inner = [p for p, d in zip(path, cum) if start < d < end]
        stride = max(1, ceil(len(inner) / max_vertices))
        coords = [_interp(path, cum, start), *inner[::stride], _interp(path, cum, end)]
        mid = _interp(path, cum, start + step / 2)
        segments.append({
            "segmentName": f"{_place(mid)} · km {round(start * distance_km / total)}–{round(end * distance_km / total)}",
            "coordinates": [list(p) for p in coords],
            "samplePoint": list(mid),
            "distanceKm": round(distance_km / n, 1),
            "travelMin": duration_min / n,
            "midOffsetMin": duration_min * (i + 0.5) / n,
        })
    return segments
