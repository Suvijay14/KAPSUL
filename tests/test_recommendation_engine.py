"""Rule engine — headless (no DB / network). Mirrors scripts/verify_recommendation_engine.py."""

from __future__ import annotations

import pytest

from recommendation_engine import (
    UnrecognizedLearningSignalError,
    _event_type,
    recommend_next_action,
)


def _base(**overrides):
    data = {
        "concept": {
            "id": "c1",
            "name": "Seuil de rentabilité",
            "is_exam_relevant": False,
        },
        "mastery": {"score": 0.0, "has_real_evidence": True},
        "recent_events": [],
        "revision_stage": "new",
    }
    data.update(overrides)
    return data


def test_empty_events_understand():
    r = recommend_next_action(_base(recent_events=[]))
    assert r["recommended_action"] == "understand"
    assert r["reason_code"] == "no_evidence"


def test_explanation_only_apply():
    r = recommend_next_action(_base(recent_events=[
        {"activity_type": "explication", "classification": "not_applicable"},
    ]))
    assert r["recommended_action"] == "apply"
    assert r["reason_code"] == "explanation_only"


def test_applied_untested_test():
    r = recommend_next_action(_base(recent_events=[
        {"activity_type": "entrainement", "classification": "correct"},
        {"activity_type": "explication", "classification": "not_applicable"},
    ]))
    assert r["recommended_action"] == "test"
    assert r["reason_code"] == "applied_untested"


def test_quiz_exam_relevant_memorize():
    r = recommend_next_action(_base(
        concept={"id": "c1", "name": "X", "is_exam_relevant": True},
        recent_events=[
            {"activity_type": "verification", "classification": "correct"},
        ],
    ))
    assert r["recommended_action"] == "memorize"
    assert r["reason_code"] == "tested_exam_relevant"


def test_quiz_not_exam_continue():
    r = recommend_next_action(_base(recent_events=[
        {"activity_type": "quiz", "classification": "correct"},
    ]))
    assert r["recommended_action"] == "continue"
    assert r["reason_code"] == "tested_continue"


def test_continue_hard_gate_downgrades_to_test():
    """Continue without quiz_passed / explained_unassisted must become test."""
    r = recommend_next_action(_base(
        concept={"id": "c1", "name": "X", "is_exam_relevant": False},
        recent_events=[
            {"event_type": "correct_answer"},
        ],
    ))
    assert r["recommended_action"] == "test"
    assert r["reason_code"] == "continue_gate_downgrade"


def test_legacy_score_without_evidence_ignored():
    r = recommend_next_action(_base(
        mastery={"score": 0.9, "has_real_evidence": False},
        recent_events=[
            {"activity_type": "quiz", "classification": "correct"},
        ],
    ))
    assert r["recommended_action"] == "understand"
    assert r["reason_code"] == "legacy_score_without_evidence"


def test_spec_explanation_received():
    r = recommend_next_action(_base(recent_events=[
        {"event_type": "explanation_received"},
    ]))
    assert r["recommended_action"] == "apply"
    assert r["reason_code"] == "explanation_only"


def test_spec_quiz_passed_exam_memorize():
    r = recommend_next_action(_base(
        concept={"id": "c1", "name": "X", "is_exam_relevant": True},
        recent_events=[
            {"event_type": "quiz_passed"},
            {"event_type": "exercise_completed"},
        ],
    ))
    assert r["recommended_action"] == "memorize"


def test_explained_unassisted_continue():
    r = recommend_next_action(_base(recent_events=[
        {"event_type": "explained_unassisted"},
    ]))
    assert r["recommended_action"] == "continue"
    assert r["reason_code"] == "tested_continue"


def test_unknown_activity_type_raises_in_normalizer():
    with pytest.raises(UnrecognizedLearningSignalError, match="brand_new_mode_xyz"):
        _event_type({"activity_type": "brand_new_mode_xyz", "classification": "correct"})


def test_quiz_completed_maps_to_quiz_passed_when_correct():
    assert _event_type({
        "activity_type": "quiz_completed",
        "classification": "correct",
        "correct": True,
    }) == "quiz_passed"


def test_socratic_completed_maps_to_explained_unassisted():
    assert _event_type({
        "activity_type": "socratic_completed",
        "classification": "explained_unassisted",
    }) == "explained_unassisted"


def test_flashcard_session_completed_activity_type():
    assert _event_type({
        "activity_type": "flashcard_session_completed",
        "classification": "correct",
        "correct": True,
    }) == "flashcard_session_completed"


def test_mini_check_completed_maps_to_quiz_passed_when_correct():
    assert _event_type({
        "activity_type": "mini_check_completed",
        "classification": "correct",
        "correct": True,
    }) == "quiz_passed"


def test_mini_check_completed_failed_maps_to_exercise_completed():
    assert _event_type({
        "activity_type": "mini_check_completed",
        "classification": "incorrect",
        "correct": False,
    }) == "exercise_completed"


def test_unknown_activity_type_recommend_is_conservative_no_evidence():
    r = recommend_next_action(_base(recent_events=[
        {"activity_type": "brand_new_mode_xyz", "classification": "correct"},
        {"activity_type": "quiz", "classification": "correct"},
    ]))
    assert r["recommended_action"] == "understand"
    assert r["reason_code"] == "no_evidence"
