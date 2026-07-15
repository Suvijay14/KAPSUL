"""
learning-state fetch honesty — no_data_yet vs fetch_failed.
"""
from __future__ import annotations

from learning_state_fetch_policy import (
    EMPTY_LEARNING_STATE,
    FETCH_FAILED,
    FETCH_FAILED_LEARNING_STATE,
    NO_DATA_YET,
    is_cacheable_learning_payload,
    merge_learning_fetch_result,
)


def test_fetch_failure_becomes_fetch_failed_not_no_data_yet():
    out = merge_learning_fetch_result(None, {"ok": False})
    assert out["source"] == FETCH_FAILED
    assert out["source"] != NO_DATA_YET
    assert out["overall_mastery"] is None
    # Never invent a zero where a number belongs
    assert out["kpis"]["mastered_concepts"] is None


def test_fetch_failed_preserves_last_known_as_stale():
    previous = {
        "source": "computed",
        "overall_mastery": 0.49,
        "cognitive_load": "moderate",
        "kpis": {"mastered_concepts": 3},
    }
    out = merge_learning_fetch_result(previous, {"ok": False})
    assert out["source"] == FETCH_FAILED
    assert out["stale"] is True
    assert out["overall_mastery"] == 0.49
    assert out["cognitive_load"] == "moderate"
    assert out["kpis"]["mastered_concepts"] == 3


def test_successful_empty_account_is_no_data_yet():
    out = merge_learning_fetch_result(
        None,
        {"ok": True, "data": {**EMPTY_LEARNING_STATE}},
    )
    assert out["source"] == NO_DATA_YET
    assert out["stale"] is False
    assert out["overall_mastery"] is None


def test_fetch_failed_never_cacheable_as_empty():
    assert is_cacheable_learning_payload(FETCH_FAILED_LEARNING_STATE) is False
    assert is_cacheable_learning_payload({**EMPTY_LEARNING_STATE}) is True
    assert is_cacheable_learning_payload(
        {"source": "computed", "overall_mastery": 0.5},
    ) is True
    assert is_cacheable_learning_payload(None) is False


def test_ok_with_no_body_is_honest_empty_not_failure():
    out = merge_learning_fetch_result(None, {"ok": True, "data": None})
    assert out["source"] == NO_DATA_YET
