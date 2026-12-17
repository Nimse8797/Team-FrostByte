import pytest

from backend.api.validation import BadRequest
from backend.replay import run_replay
from backend.replay.scenarios import SCENARIOS


@pytest.mark.parametrize("sid", list(SCENARIOS))
def test_replay_is_deterministic_and_labelled(sid):
    a, b = run_replay(sid), run_replay(sid)
    assert a == b
    assert a["isHistoricalReplay"] is True
    assert a["advice"] in ("proceed_with_care", "postpone_or_reassess")
    assert len(a["results"]) >= 3
    assert any("HISTORICAL REPLAY" in w for w in a["quality"]["warnings"])
    assert a["replayMeta"]["scenarioId"] == sid


def test_unknown_scenario():
    with pytest.raises(BadRequest):
        run_replay("nope")


def test_gap_scenario_has_unknown_segments():
    assert run_replay("replay-2025-12-29-partial")["quality"]["missingSegmentsCount"] > 0