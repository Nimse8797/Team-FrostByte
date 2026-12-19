import copy
import json
import os
import unittest
from datetime import datetime
from types import SimpleNamespace

from backend.api import stubs
from backend.api.handler import lambda_handler
from backend.api.planner import build_plan
from backend.api.validation import IST, BadRequest
from backend.routing.provider import aws_routes, fixture_routes

NOW = datetime(2026, 12, 17, 12, 0, tzinfo=IST)
BODY = {
    "origin": {"label": "CP", "lat": 28.6139, "lng": 77.209},
    "destination": {"label": "Agra", "lat": 27.1767, "lng": 78.0081},
    "departureWindow": {"startIso": "2026-12-18T05:00:00+05:30",
                        "endIso": "2026-12-18T08:00:00+05:30", "stepMinutes": 30},
    "mode": "cab",
    "preferences": {"maxExposureMinutes": 45, "minCoveragePct": 75,
                    "alphaSlowdown": 0.4, "includeMinorRoadPenalty": True},
}


def fixtures(o, d):
    return fixture_routes(o, d), []


def plan(body=BODY, deps=stubs):
    return build_plan(body, deps, now=NOW, route_fn=fixtures)


class PlanTests(unittest.TestCase):
    def test_multiple_departures_and_contract(self):
        r = plan()
        self.assertEqual(len(r["results"]), 7)
        self.assertEqual(r["advice"], "proceed_with_care")
        self.assertIn("+05:30", r["recommendation"]["departure"])
        self.assertGreater(r["results"][0]["routes"][0]["segments"][0]["coordinates"][0][0],
                           20)
        self.assertLess(r["results"][0]["routes"][0]["segments"][0]["coordinates"][0][0], 35)  # lat first

    def test_invalid_input(self):
        for change in ({"mode": "bike"}, {"origin": {"lat": 0, "lng": 0}}):
            with self.assertRaises(BadRequest):
                plan({**BODY, **change})

    def test_postpone_does_not_force_a_route(self):
        body = copy.deepcopy(BODY)
        body["preferences"]["maxExposureMinutes"] = 5
        body["departureWindow"]["endIso"] = body["departureWindow"]["startIso"]
        r = plan(body)
        self.assertEqual(r["advice"], "postpone_or_reassess")
        self.assertIsNone(r["recommendation"]["routeId"])
        self.assertEqual(len(r["results"]), 3)

    def test_unknown_is_not_clear(self):
        blind = SimpleNamespace(**{k: getattr(stubs, k) for k in
                                   ("classify", "route_metrics", "evaluate_advice", "warnings")})
        blind.get_weather = lambda pts: [{"visibilityM": None, "dataSource": "unavailable"} for _ in pts]
        r = plan(deps=blind)
        self.assertEqual(r["quality"]["weatherCoveragePct"], 0)
        self.assertIsNone(r["recommendation"]["departure"])

    def test_no_alternatives(self):
        r = build_plan(BODY, stubs, now=NOW, route_fn=lambda o, d: ([], []))
        self.assertEqual(r["advice"], "postpone_or_reassess")

    def test_aws_parsing_flips_coordinates(self):
        leg = {"Geometry": {"LineString": [[77.209, 28.6139], [78.0081, 27.1767]]},
               "VehicleLegDetails": {"Summary": {"Overview": {"Distance": 212000, "Duration": 11100}}}}
        client = SimpleNamespace(calculate_routes=lambda **kw: {"Routes": [{"Legs": [leg]}]})
        r = aws_routes((28.6139, 77.209), (27.1767, 78.0081), client)
        self.assertEqual(r[0]["path"][0], (28.6139, 77.209))
        self.assertEqual((r[0]["distanceKm"], r[0]["durationMin"]), (212.0, 185))

    def _spans(self, name, km):
        return [{"Distance": km * 1000, "Names": [{"Value": name}]}] if km else []

    def _route(self, km, minutes, spans, lng0=77.2):
        leg = {"Geometry": {"LineString": [[lng0, 28.6139], [78.0081, 27.1767]]},
               "VehicleLegDetails": {"Summary": {"Overview": {"Distance": km * 1000, "Duration": minutes * 60}},
                                     "Spans": spans}}
        return {"Legs": [leg]}

    def test_corridors_are_named_from_amazon_road_names(self):
        # Shaped like the real GeoRoutes result for the default trip (Dec 2026)
        alt_exp = self._route(212.7, 163, self._spans("Yamuna Expressway", 153.8))
        alt_nh = self._route(207.8, 178, self._spans("Delhi Road", 46.1))
        alt_mix = self._route(216.3, 168, self._spans("Yamuna Expressway", 110.2))
        client = SimpleNamespace(calculate_routes=lambda **kw: {"Routes": [alt_nh, alt_exp, alt_mix]})
        r = aws_routes((28.6139, 77.209), (27.1767, 78.0081), client)
        self.assertEqual([(x["routeId"], x["distanceKm"]) for x in r], [("r1", 212.7), ("r2", 207.8)])
        self.assertIn("Yamuna", r[0]["routeName"])

    def test_no_expressway_means_no_expressway_label(self):
        plain = self._route(220, 200, self._spans("Delhi Road", 50))
        client = SimpleNamespace(calculate_routes=lambda **kw: {"Routes": [plain]})
        r = aws_routes((28.6139, 77.209), (27.1767, 78.0081), client)
        self.assertEqual(r[0]["routeName"], "Route 1")

    def test_handler(self):
        ev = lambda m, p, b=None: {"requestContext": {"http": {"method": m}}, "rawPath": p, "body": b}
        self.assertEqual(lambda_handler(ev("GET", "/health"), None)["statusCode"], 200)
        bad = lambda_handler(ev("POST", "/plan", "{"), None)
        self.assertEqual(bad["statusCode"], 400)
        self.assertIn("message", json.loads(bad["body"]))


if __name__ == "__main__":
    unittest.main()
