"""
Relation mastery hard-gate — CI invariant.

WHY THIS EXISTS:
  relation_mastery drives student-visible percentages on the Hub interleaved
  card and KnowledgeMap "Maîtrise du lien" edges. Like concept_mastery, it must
  only move when a real learning_events row exists. Without a required
  learning_event_id, this is the same class of bug as the old hardcoded
  correct:true — a convention pretending to be a constraint.

  If you remove or default this parameter, CI must fail.
"""

from __future__ import annotations

import inspect

import pytest

from learning_engine import (
    _update_relation_mastery_row,
    record_interpreted_learning_event,
)

_RELATION_MASTERY_GATE_WHY = (
    "RELATION MASTERY HARD-GATE BROKEN: _update_relation_mastery_row must require "
    "a non-optional learning_event_id. relation_mastery is student-visible on the "
    "Hub interleaved card and KnowledgeMap edge percentages — it must only move "
    "on real learning_events evidence (same class of bug as fabricated "
    "correct:true / ungated concept mastery). Do not remove or default this "
    "parameter."
)


def test_update_relation_mastery_row_requires_learning_event_id():
    sig = inspect.signature(_update_relation_mastery_row)
    params = sig.parameters

    if "learning_event_id" not in params:
        pytest.fail(_RELATION_MASTERY_GATE_WHY)

    param = params["learning_event_id"]
    if param.default is not inspect.Parameter.empty:
        pytest.fail(
            _RELATION_MASTERY_GATE_WHY
            + " (learning_event_id currently has a default — it must be required)"
        )


def test_update_relation_mastery_row_rejects_empty_event_id():
    for bad in ("", "   ", None):
        with pytest.raises(ValueError, match="learning_event_id"):
            _update_relation_mastery_row(
                db=None,
                user_id="u",
                session_id="s",
                from_concept_id="a",
                to_concept_id="b",
                correct=True,
                learning_event_id=bad,  # type: ignore[arg-type]
            )


def test_record_interpreted_path_passes_event_id_into_relation_mastery():
    src = inspect.getsource(record_interpreted_learning_event)
    assert "_update_relation_mastery_row" in src, _RELATION_MASTERY_GATE_WHY
    assert "learning_event_id=event_id" in src, (
        _RELATION_MASTERY_GATE_WHY
        + " record_interpreted_learning_event must call relation mastery with "
        "learning_event_id=event_id, and only when event_id is truthy."
    )
    assert "if event_id and (" in src or "if event_id and" in src, (
        _RELATION_MASTERY_GATE_WHY
        + " Caller must skip the relation write when event insert failed "
        "(no event_id) — do not fabricate an id."
    )
