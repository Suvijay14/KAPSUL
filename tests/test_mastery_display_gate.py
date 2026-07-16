"""Display gate: hide mastery % until enough events; EMA + recommendations unchanged."""

from __future__ import annotations

import uuid

import pytest

from learning_engine import (
    DISPLAY_MIN_MASTERY_EVENTS,
    compute_learning_state,
    record_interpreted_learning_event,
)
from recommendation_engine import recommend_next_action
from tests.test_session_relaunch_persistence import FakeLearningDB


USER = "user-display-gate"
SESSION = "session-display-gate"
CONCEPT = "concept-display-gate"


def _record_for_user(db, *, classification: str = "correct") -> dict:
    return record_interpreted_learning_event(db, {
        "user_id": USER,
        "session_id": SESSION,
        "concept_id": CONCEPT,
        "concept_name": "Risque de change",
        "classification": classification,
        "activity_type": "mini_check",
        "tutor_mode": "verification",
        "course_id": "finance-internationale",
        "turn_id": str(uuid.uuid4()),
    })


def test_one_event_hides_displayed_overall_mastery():
    db = FakeLearningDB()
    db.tables["student_sessions"].append({"id": SESSION, "user_id": USER})
    record_interpreted_learning_event(db, {
        "user_id": USER,
        "session_id": SESSION,
        "concept_id": CONCEPT,
        "concept_name": "Seuil",
        "classification": "incorrect",
        "activity_type": "mini_check",
        "tutor_mode": "verification",
        "course_id": "finance",
        "turn_id": str(uuid.uuid4()),
    })
    state = compute_learning_state(db, USER)
    assert state["overall_mastery"] is None
    rows = state["concept_mastery"]
    assert len(rows) == 1
    assert rows[0]["mastery_score"] is None
    assert rows[0]["mastery_score_internal"] is not None
    assert rows[0]["event_count"] == 1


def test_eleven_events_shows_displayed_mastery():
    db = FakeLearningDB()
    db.tables["student_sessions"].append({"id": SESSION, "user_id": USER})
    for _ in range(DISPLAY_MIN_MASTERY_EVENTS):
        _record_for_user(db, classification="correct")
    state = compute_learning_state(db, USER)
    assert state["overall_mastery"] is not None
    assert state["source"] == "computed"
    assert state["concept_mastery"][0]["mastery_score"] is not None
    assert state["concept_mastery"][0]["event_count"] == DISPLAY_MIN_MASTERY_EVENTS


def test_recommendation_uses_real_evidence_after_one_event():
    """Rule engine must advance on first graded event even when UI hides %."""
    r = recommend_next_action({
        "concept": {"id": "c1", "name": "Seuil", "is_exam_relevant": False},
        "mastery": {"score": 0.423, "has_real_evidence": True},
        "recent_events": [
            {"activity_type": "explication", "classification": "not_applicable"},
        ],
        "revision_stage": "new",
    })
    assert r["recommended_action"] == "apply"
    assert r["reason_code"] == "explanation_only"


def test_no_default_overall_mastery_constant():
    from learning_engine import DEFAULTS

    assert "overall_mastery" not in DEFAULTS
    assert "mastered_concepts" not in DEFAULTS
