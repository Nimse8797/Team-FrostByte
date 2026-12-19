"""The single seam between Member 1 and Member 3."""
import os
from types import SimpleNamespace


def load():
    if os.getenv("USE_STUBS") == "1":
        from . import stubs
        return stubs
    # Member 3: provide these names (or tell Member 1 the real ones)
    from backend.cache.weather import get_weather
    from backend.risk import classify, evaluate_advice, route_metrics
    return SimpleNamespace(get_weather=get_weather, classify=classify, route_metrics=route_metrics,
                           evaluate_advice=evaluate_advice, warnings=[])
