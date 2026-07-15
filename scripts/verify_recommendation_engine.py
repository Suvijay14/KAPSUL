#!/usr/bin/env python3
"""
Unit checks for recommendation_engine.recommend_next_action (pure, no DB).

CI: tests/test_recommendation_engine.py (run via `npm test`).
Manual: python3 scripts/verify_recommendation_engine.py
"""

from __future__ import annotations

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from recommendation_engine import (  # noqa: E402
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


def _assert_action(label: str, result: dict, expected: str, reason: str | None = None) -> None:
    got = result.get("recommended_action")
    if got != expected:
        print(f"FAIL [{label}]: expected action={expected!r}, got {got!r} ({result})")
        sys.exit(1)
    if reason is not None and result.get("reason_code") != reason:
        print(
            f"FAIL [{label}]: expected reason={reason!r}, "
            f"got {result.get('reason_code')!r}"
        )
        sys.exit(1)
    print(f"OK [{label}]: {got} / {result.get('reason_code')}")


def main() -> int:
    # empty events -> understand
    r = recommend_next_action(_base(recent_events=[]))
    _assert_action("empty", r, "understand", "no_evidence")

    # explanation only -> apply
    r = recommend_next_action(_base(recent_events=[
        {"activity_type": "explication", "classification": "not_applicable"},
    ]))
    _assert_action("explanation_only", r, "apply", "explanation_only")

    # exercise done, never tested -> test
    r = recommend_next_action(_base(recent_events=[
        {"activity_type": "entrainement", "classification": "correct"},
        {"activity_type": "explication", "classification": "not_applicable"},
    ]))
    _assert_action("applied_untested", r, "test", "applied_untested")

    # quiz passed + exam relevant -> memorize
    r = recommend_next_action(_base(
        concept={"id": "c1", "name": "X", "is_exam_relevant": True},
        recent_events=[
            {"activity_type": "verification", "classification": "correct"},
        ],
    ))
    _assert_action("quiz_exam", r, "memorize", "tested_exam_relevant")

    # quiz passed + not exam relevant -> continue
    r = recommend_next_action(_base(recent_events=[
        {"activity_type": "quiz", "classification": "correct"},
    ]))
    _assert_action("quiz_continue", r, "continue", "tested_continue")

    # GATE: correct_answer (naive "tested") without quiz/explained_unassisted
    # would pick continue for non-exam — must downgrade to test.
    r = recommend_next_action(_base(
        concept={"id": "c1", "name": "X", "is_exam_relevant": False},
        recent_events=[
            {"event_type": "correct_answer"},
        ],
    ))
    _assert_action("continue_gate", r, "test", "continue_gate_downgrade")

    # has_real_evidence=false with nonzero score -> ignore events, understand
    r = recommend_next_action(_base(
        mastery={"score": 0.9, "has_real_evidence": False},
        recent_events=[
            {"activity_type": "quiz", "classification": "correct"},
        ],
    ))
    _assert_action("legacy_wipes_events", r, "understand", "legacy_score_without_evidence")

    # Spec event_type path: explanation_received only
    r = recommend_next_action(_base(recent_events=[
        {"event_type": "explanation_received"},
    ]))
    _assert_action("spec_explanation", r, "apply", "explanation_only")

    # Spec: quiz_passed + exam -> memorize
    r = recommend_next_action(_base(
        concept={"id": "c1", "name": "X", "is_exam_relevant": True},
        recent_events=[
            {"event_type": "quiz_passed"},
            {"event_type": "exercise_completed"},
        ],
    ))
    _assert_action("spec_memorize", r, "memorize")

    # explained_unassisted allows continue (non-exam)
    r = recommend_next_action(_base(recent_events=[
        {"event_type": "explained_unassisted"},
    ]))
    _assert_action("explained_unassisted_continue", r, "continue", "tested_continue")

    # Unknown activity_type: normalizer raises; recommend path is conservative no_evidence
    try:
        _event_type({"activity_type": "brand_new_mode_xyz", "classification": "correct"})
        print("FAIL [unknown_activity_raise]: expected UnrecognizedLearningSignalError")
        sys.exit(1)
    except UnrecognizedLearningSignalError as exc:
        if "brand_new_mode_xyz" not in str(exc):
            print(f"FAIL [unknown_activity_raise]: message missing value: {exc}")
            sys.exit(1)
        print(f"OK [unknown_activity_raise]: {exc}")

    r = recommend_next_action(_base(recent_events=[
        {"activity_type": "brand_new_mode_xyz", "classification": "correct"},
        {"activity_type": "quiz", "classification": "correct"},  # would have been continue
    ]))
    _assert_action("unknown_activity_conservative", r, "understand", "no_evidence")

    print("\nAll recommendation engine checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
