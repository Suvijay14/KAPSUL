"""Learning path stepper — derive_concept_stage_progress + build_concept_learning_path."""

from __future__ import annotations

from recommendation_engine import (
    build_concept_learning_path,
    derive_concept_stage_progress,
)


def test_no_events_all_false_current_understand():
    p = derive_concept_stage_progress([], is_exam_relevant=True)
    assert p["has_explanation"] is False
    assert p["has_applied"] is False
    assert p["has_tested"] is False
    assert p["has_memorized"] is False
    assert p["current_stage"] == "understand"
    assert p["completed_at"] == {
        "understand": None,
        "apply": None,
        "test": None,
        "memorize": None,
    }


def test_no_events_non_exam_memorize_not_applicable():
    p = derive_concept_stage_progress([], is_exam_relevant=False)
    assert p["has_memorized"] is None
    assert p["current_stage"] == "understand"


def test_partial_progress_explanation_only():
    events = [
        {"activity_type": "explication", "classification": "not_applicable", "created_at": "2026-07-01T10:00:00Z"},
    ]
    p = derive_concept_stage_progress(events, is_exam_relevant=False)
    assert p["has_explanation"] is True
    assert p["has_applied"] is False
    assert p["has_tested"] is False
    assert p["has_memorized"] is None
    assert p["current_stage"] == "apply"
    assert p["completed_at"]["understand"] == "2026-07-01T10:00:00Z"
    assert p["completed_at"]["apply"] is None


def test_applied_untested_current_test():
    events = [
        {"activity_type": "entrainement", "classification": "correct", "created_at": "2026-07-01T11:00:00Z"},
        {"activity_type": "explication", "classification": "not_applicable", "created_at": "2026-07-01T10:00:00Z"},
    ]
    p = derive_concept_stage_progress(events, is_exam_relevant=False)
    assert p["has_applied"] is True
    assert p["has_tested"] is False
    assert p["current_stage"] == "test"
    assert p["completed_at"]["understand"] == "2026-07-01T10:00:00Z"
    assert p["completed_at"]["apply"] == "2026-07-01T11:00:00Z"


def test_exam_relevant_memorize_completed_after_test():
    events = [
        {"activity_type": "flashcard", "classification": "correct", "created_at": "2026-07-01T13:00:00Z"},
        {"activity_type": "verification", "classification": "correct", "created_at": "2026-07-01T12:00:00Z"},
        {"activity_type": "entrainement", "classification": "correct", "created_at": "2026-07-01T11:00:00Z"},
        {"activity_type": "explication", "classification": "not_applicable", "created_at": "2026-07-01T10:00:00Z"},
    ]
    p = derive_concept_stage_progress(events, is_exam_relevant=True)
    assert p["has_tested"] is True
    assert p["has_memorized"] is True
    assert p["current_stage"] == "continue"
    assert p["completed_at"]["test"] == "2026-07-01T12:00:00Z"
    assert p["completed_at"]["memorize"] == "2026-07-01T13:00:00Z"


def test_flashcard_before_test_does_not_count_as_memorized():
    events = [
        {"activity_type": "verification", "classification": "correct", "created_at": "2026-07-01T12:00:00Z"},
        {"activity_type": "flashcard", "classification": "correct", "created_at": "2026-07-01T11:00:00Z"},
    ]
    p = derive_concept_stage_progress(events, is_exam_relevant=True)
    assert p["has_applied"] is True
    assert p["has_tested"] is True
    assert p["has_memorized"] is False
    assert p["current_stage"] == "memorize"
    assert p["completed_at"]["memorize"] is None


def test_non_exam_tested_with_mastery_current_continue():
    events = [
        {"activity_type": "quiz", "classification": "correct", "created_at": "2026-07-01T12:00:00Z"},
        {"activity_type": "entrainement", "classification": "correct", "created_at": "2026-07-01T11:00:00Z"},
    ]
    p = derive_concept_stage_progress(events, is_exam_relevant=False)
    assert p["has_tested"] is True
    assert p["has_memorized"] is None
    assert p["current_stage"] == "continue"


def test_non_exam_tested_without_real_mastery_stays_on_test():
    """correct_answer alone does not unlock continue (same gate as recommend engine)."""
    events = [
        {"event_type": "correct_answer", "created_at": "2026-07-01T12:00:00Z"},
        {"activity_type": "entrainement", "classification": "correct", "created_at": "2026-07-01T11:00:00Z"},
    ]
    p = derive_concept_stage_progress(events, is_exam_relevant=False)
    assert p["has_tested"] is True
    assert p["current_stage"] == "test"


def test_build_concept_learning_path_shape():
    events = [
        {"activity_type": "explication", "classification": "not_applicable", "created_at": "2026-07-01T10:00:00Z"},
    ]
    payload = build_concept_learning_path(
        events=events,
        concept_name="Seuil de rentabilité",
        is_exam_relevant=True,
        lang="fr",
    )
    assert payload["current_stage"] == "apply"
    assert len(payload["stages"]) == 4
    assert payload["stages"][0]["action"] == "understand"
    assert payload["stages"][0]["completed"] is True
    assert payload["stages"][0]["label"] == "Comprendre"
    assert payload["stages"][0]["task_description"] == "Commence par une explication claire de ce concept."
    assert payload["stages"][0]["estimated_minutes"] == 5
    assert payload["stages"][3]["action"] == "memorize"
    assert payload["stages"][3]["applicable"] is True
    assert payload["stages"][3]["completed"] is False
    assert isinstance(payload["tip"], str) and payload["tip"]


def test_build_learning_path_non_exam_memorize_not_applicable():
    events = [
        {"activity_type": "quiz", "classification": "correct", "created_at": "2026-07-01T12:00:00Z"},
    ]
    payload = build_concept_learning_path(
        events=events,
        concept_name="Concept X",
        is_exam_relevant=False,
        lang="fr",
    )
    memorize = payload["stages"][3]
    assert memorize["applicable"] is False
    assert memorize["completed"] is None
    assert payload["current_stage"] == "continue"
