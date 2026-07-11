#!/usr/bin/env python3
"""Phase 3 band rules — unit tests (no Supabase required)."""

from __future__ import annotations

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from weakness_engine import (
    WEAKNESS_CHAT_ONLY_CAP,
    WEAKNESS_FLAG_THRESHOLD,
    build_student_weakness_row,
    compute_gap_type,
    compute_weakness_band,
)


def assert_eq(label: str, got, expected):
    if got != expected:
        print(f"FAIL {label}: got {got!r}, expected {expected!r}")
        sys.exit(1)
    print(f"PASS {label}")


def test_chat_only_never_exceeds_low():
    """Chat-only evidence caps at low even at WEAKNESS_CHAT_ONLY_CAP (0.75)."""
    score = WEAKNESS_CHAT_ONLY_CAP
    assert score > WEAKNESS_FLAG_THRESHOLD
    band = compute_weakness_band(score, n_failed_checks=0)
    assert_eq("chat-only at cap → low", band, "low")

    # Would be medium/high by score alone — still low without failed checks
    band_high_raw = compute_weakness_band(2.0, n_failed_checks=0)
    assert_eq("chat-only raw 2.0 still low", band_high_raw, "low")


def test_quiz_backed_bands():
    assert_eq("below threshold", compute_weakness_band(0.4, 1), "none")
    assert_eq("medium with fail", compute_weakness_band(0.6, 1), "medium")
    assert_eq("high with fail", compute_weakness_band(1.2, 1), "high")
    assert_eq(
        "very_high needs 2 fails + score",
        compute_weakness_band(1.6, 2),
        "very_high",
    )
    assert_eq(
        "1 fail cannot be very_high",
        compute_weakness_band(2.0, 1),
        "high",
    )


def test_gap_type_copy():
    assert_eq("chat-only gap", compute_gap_type(0), "possible_gap")
    assert_eq("quiz-backed gap", compute_gap_type(1), "confirmed_gap")


def test_student_row_omits_score():
    row = build_student_weakness_row(
        concept_id="c1",
        concept_label="Test",
        evidence=[
            {"type": "confusion_marker", "trigger_phrase": "je comprends pas", "turn_id": "t1"},
        ],
        weakness_score=0.6,
        lang="en",
    )
    assert row is not None
    assert "weakness_score" not in row
    assert_eq("gap type", row["gap_type"], "possible_gap")
    assert_eq("band", row["band"], "low")
    assert "subtitle" in row
    assert "evidence" in row


def main():
    test_chat_only_never_exceeds_low()
    test_quiz_backed_bands()
    test_gap_type_copy()
    test_student_row_omits_score()
    print("\nAll Phase 3 band tests passed.")


if __name__ == "__main__":
    main()
