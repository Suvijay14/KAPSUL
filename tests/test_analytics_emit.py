"""Analytics emit — event types stay within Doc 1 vocabulary."""

from __future__ import annotations

from unittest.mock import MagicMock

import pytest

from analytics_emit import emit_analytics_event, hints_to_guidance_level, resolve_event_type
from learning_event_models import EventType, LEGACY_EVENT_TYPE_MAP


CANONICAL_EVENT_TYPES = set(EventType.__args__)  # type: ignore[attr-defined]


def test_hints_to_guidance_level_mapping():
    assert hints_to_guidance_level(0) == 0
    assert hints_to_guidance_level(1) == 3
    assert hints_to_guidance_level(2) == 4
    assert hints_to_guidance_level(5) == 4


def test_resolve_event_type_explicit():
    assert resolve_event_type({"event_type": "answer_submitted"}) == "answer_submitted"


def test_resolve_event_type_legacy_map():
    assert resolve_event_type({"activity_type": "quiz"}) == "answer_submitted"
    assert resolve_event_type({"activity_type": "flashcard"}) == "flashcard_reviewed"


def test_legacy_map_values_in_vocabulary():
    for mapped in LEGACY_EVENT_TYPE_MAP.values():
        assert mapped in CANONICAL_EVENT_TYPES


def test_emit_analytics_event_uses_canonical_type(monkeypatch):
    captured: dict = {}

    def fake_insert(db, row):
        captured.update(row)
        return {"row": {"id": "evt-1"}, "duplicate": False}

    monkeypatch.setattr("learning_event_store.insert_learning_event_row", fake_insert)
    db = MagicMock()
    emit_analytics_event(
        db,
        user_id="u1",
        course_id="finance",
        event_type="help.requested",
        idempotency_key="k1",
        payload={"help_type": "indice", "help_level": 3},
    )
    assert captured["event_type"] == "help.requested"
    assert captured["event_type"] in CANONICAL_EVENT_TYPES
    assert captured["payload"]["help_type"] == "indice"


def test_emit_swallows_errors(monkeypatch):
    monkeypatch.setattr(
        "learning_event_store.insert_learning_event_row",
        lambda *a, **k: (_ for _ in ()).throw(RuntimeError("boom")),
    )
    assert emit_analytics_event(
        MagicMock(),
        user_id="u1",
        course_id="finance",
        event_type="activity_completed",
        idempotency_key="k2",
    ) is None
