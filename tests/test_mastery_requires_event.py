"""
Mastery hard-gate — CI invariant.

WHY THIS EXISTS:
  A previous bug hardcoded correct:true on every chat turn, which fabricated
  mastery percentages in the Hub. Mastery may only move when a real
  learning_events row exists. The learning_event_id parameter on
  _update_concept_mastery_ema is that structural guarantee.

  If you "clean up" this required parameter, CI must fail — silent mastery
  writes will reappear and students will see fake progress again.
"""

from __future__ import annotations

import inspect

import pytest

from learning_engine import (
    _update_concept_mastery_ema,
    _update_concept_mastery_row,
    record_interpreted_learning_event,
)

_MASTERY_GATE_WHY = (
    "MASTERY HARD-GATE BROKEN: _update_concept_mastery_ema must require a "
    "non-optional learning_event_id. Mastery scores must only move when a real "
    "learning_events row exists — otherwise the Hub shows fabricated progress "
    "(the same class of bug as the old hardcoded correct:true). Do not remove "
    "or default this parameter. See docs / Phase 1 Guided Learning Actions."
)


def test_update_concept_mastery_ema_requires_learning_event_id():
    """Highest-priority CI assertion — fail the build if the gate is removed."""
    sig = inspect.signature(_update_concept_mastery_ema)
    params = sig.parameters

    if "learning_event_id" not in params:
        pytest.fail(_MASTERY_GATE_WHY)

    param = params["learning_event_id"]
    if param.default is not inspect.Parameter.empty:
        pytest.fail(
            _MASTERY_GATE_WHY
            + " (learning_event_id currently has a default — it must be required)"
        )


def test_update_concept_mastery_ema_rejects_empty_event_id():
    for bad in ("", "   ", None):
        with pytest.raises(ValueError, match="learning_event_id"):
            _update_concept_mastery_ema(
                db=None,
                user_id="u",
                session_id="s",
                concept_id="c",
                concept_name="Concept",
                classification="correct",
                learning_event_id=bad,  # type: ignore[arg-type]
            )


def test_legacy_row_helper_also_requires_learning_event_id():
    sig = inspect.signature(_update_concept_mastery_row)
    assert "learning_event_id" in sig.parameters, _MASTERY_GATE_WHY
    assert sig.parameters["learning_event_id"].default is inspect.Parameter.empty, (
        _MASTERY_GATE_WHY
    )


def test_record_interpreted_path_passes_event_id_into_ema():
    src = inspect.getsource(record_interpreted_learning_event)
    assert "_update_concept_mastery_ema" in src, _MASTERY_GATE_WHY
    assert "learning_event_id=event_id" in src, (
        _MASTERY_GATE_WHY
        + " record_interpreted_learning_event must call EMA with "
        "learning_event_id=event_id after inserting the learning_events row."
    )
