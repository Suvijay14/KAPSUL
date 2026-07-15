"""
Mirror of src/kapsul/student/learningStateFetchPolicy.js — keep in sync.

Headless: fetch failure → fetch_failed (not no_data_yet);
fetch_failed never cacheable as empty; empty account → no_data_yet.
"""
from __future__ import annotations

NO_DATA_YET = "no_data_yet"
FETCH_FAILED = "fetch_failed"

EMPTY_LEARNING_STATE = {
    "source": NO_DATA_YET,
    "overall_mastery": None,
    "cognitive_load": None,
    "stale": False,
    "kpis": {"mastered_concepts": 0},
}

FETCH_FAILED_LEARNING_STATE = {
    "source": FETCH_FAILED,
    "overall_mastery": None,
    "cognitive_load": None,
    "stale": False,
    "kpis": {"mastered_concepts": None},
}


def has_displayable_mastery(state: dict | None) -> bool:
    if not state:
        return False
    return state.get("overall_mastery") is not None


def merge_learning_fetch_result(previous: dict | None, result: dict) -> dict:
    if result.get("ok") and result.get("data"):
        return {**result["data"], "stale": False}
    if result.get("ok") and not result.get("data"):
        return {**EMPTY_LEARNING_STATE}
    if previous and has_displayable_mastery(previous):
        return {**previous, "source": FETCH_FAILED, "stale": True}
    if previous and previous.get("source") == FETCH_FAILED and previous.get("stale"):
        return previous
    return {**FETCH_FAILED_LEARNING_STATE}


def is_cacheable_learning_payload(data: dict | None) -> bool:
    if not data or not isinstance(data, dict):
        return False
    if data.get("source") == FETCH_FAILED:
        return False
    return True
