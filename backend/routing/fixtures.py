"""Saved corridor waypoints [lat, lng], copied from frontend/src/mocks/corridorData.ts.
Used (a) as via-points to make Amazon Location return distinct corridors and
(b) as a clearly-labelled fallback when the provider is unavailable."""

CORRIDORS = [
    {"routeId": "r1", "routeName": "Yamuna Expressway (NE-2)",
     "roadSummary": "Access-controlled 6-lane expressway via Greater Noida & Jewar",
     "distanceKm": 212, "durationMin": 185, "minorRoadPenaltyMin": 0,
     "via": [(28.448, 77.515), (28.1286, 77.5542), (27.8537, 77.65135)],
     "points": [(28.6139, 77.209), (28.532, 77.345), (28.448, 77.515), (28.321, 77.558),
                (28.1286, 77.5542), (27.972, 77.624), (27.805, 77.685), (27.5706, 77.74),
                (27.402, 77.848), (27.285, 77.968), (27.1767, 78.0081)]},
    {"routeId": "r2", "routeName": "NH-19 (Old Mathura Road)",
     "roadSummary": "National highway via Faridabad, Palwal, Kosi Kalan & Mathura",
     "distanceKm": 226, "durationMin": 232, "minorRoadPenaltyMin": 12,
     "via": [(28.1487, 77.332), (27.745, 77.485), (27.4924, 77.6737)],
     "points": [(28.6139, 77.209), (28.382, 77.319), (28.1487, 77.332), (27.8902, 77.3679),
                (27.745, 77.485), (27.585, 77.612), (27.4924, 77.6737), (27.322, 77.7575),
                (27.2206, 77.951), (27.1767, 78.0081)]},
]

LANDMARKS = [
    ("Delhi", 28.6139, 77.209), ("Noida", 28.532, 77.345), ("Greater Noida", 28.448, 77.515),
    ("Faridabad", 28.382, 77.319), ("Palwal", 28.1487, 77.332), ("Jewar", 28.1286, 77.5542),
    ("Tappal", 27.972, 77.624), ("Hodal", 27.8902, 77.3679), ("Bajna", 27.805, 77.685),
    ("Kosi Kalan", 27.745, 77.485), ("Vrindavan", 27.5706, 77.74), ("Mathura", 27.4924, 77.6737),
    ("Baldeo", 27.402, 77.848), ("Farah", 27.322, 77.7575), ("Khandauli", 27.285, 77.968),
    ("Agra", 27.1767, 78.0081),
]
