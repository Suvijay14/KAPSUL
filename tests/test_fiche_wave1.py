"""Wave 1 fiche signal tests — event vocabulary, payload, idle cap."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock

import pytest

from analytics_time import ACTIVE_TIME_GAP_CAP_SEC, active_time_between
from fiche_events import (
    emit_confidence_submitted,
    emit_help_requested,
    emit_mental_effort_submitted,
    emit_reflection_submitted,
    emit_transfer_task_completed,
)
from learning_event_models import EventType, LEGACY_EVENT_TYPE_MAP

FICHE_EVENT_TYPES = (
    "confidence.submitted",
    "mental_effort.submitted",
    "delayed_assessment.completed",
    "transfer_task.completed",
    "reflection.submitted",
    "help.requested",
    "learning_mode.used",
    "assessment.completed",
)

CANONICAL_EVENT_TYPES = set(EventType.__args__)  # type: ignore[attr-defined]


@pytest.mark.parametrize("event_type", FICHE_EVENT_TYPES)
def test_fiche_event_types_in_vocabulary(event_type: str):
    assert event_type in CANONICAL_EVENT_TYPES


def test_legacy_map_values_still_in_vocabulary():
    for mapped in LEGACY_EVENT_TYPE_MAP.values():
        assert mapped in CANONICAL_EVENT_TYPES


def test_active_time_between_caps_long_gap():
    base = datetime(2026, 7, 1, 12, 0, 0, tzinfo=timezone.utc)
    events = []
    for i, minutes in enumerate([0, 5, 10, 35]):
        events.append({
            "occurred_at": (base + timedelta(minutes=minutes)).isoformat(),
        })
    total = active_time_between(events)
    # gaps: 5m (300 capped to 120) + 5m (300 capped to 120) + 25m (1500 capped to 120) = 360
    assert total == 3 * ACTIVE_TIME_GAP_CAP_SEC
    assert total <= 3 * 120


class _CaptureDB:
    def __init__(self):
        self.rows: list[dict] = []
        self._id = 0

    def table(self, name: str):
        assert name == "learning_events"
        db = self

        class Q:
            def select(self, *_a, **_k):
                return self

            def eq(self, col, val):
                self._eq = (col, val)
                return self

            def limit(self, _n):
                return self

            def execute(self):
                if hasattr(self, "_eq") and self._eq[0] == "idempotency_key":
                    key = self._eq[1]
                    for row in db.rows:
                        if row.get("idempotency_key") == key:
                            return type("R", (), {"data": [row]})()
                return type("R", (), {"data": []})()

            def insert(self, row):
                self._row = dict(row)
                return self

            def execute_insert(self):
                for existing in db.rows:
                    if existing.get("idempotency_key") == self._row.get("idempotency_key"):
                        return type("R", (), {"data": [existing]})()
                self._row.setdefault("id", str(uuid.uuid4()))
                db.rows.append(self._row)
                return type("R", (), {"data": [self._row]})()

        q = Q()

        class T:
            def select(self, *a, **k):
                return q.select(*a, **k)

            def eq(self, *a, **k):
                return q.eq(*a, **k)

            def limit(self, *a, **k):
                return q.limit(*a, **k)

            def insert(self, row):
                q.insert(row)
                return type("I", (), {"execute": q.execute_insert})()

        return T()


@pytest.mark.parametrize(
    "emit_fn,kwargs,expected_type,expected_payload_key",
    [
        (
            emit_help_requested,
            dict(
                user_id="u1", course_id="c1", session_id="s1", concept_id="concept-a",
                turn_id="t1", help_type="indice", before_score=0.5,
            ),
            "help.requested",
            "help_type",
        ),
        (
            emit_confidence_submitted,
            dict(
                user_id="u1", course_id="c1", session_id="s1", concept_id="concept-a",
                turn_id="t1", confidence=72,
            ),
            "confidence.submitted",
            "confidence",
        ),
        (
            emit_mental_effort_submitted,
            dict(
                user_id="u1", course_id="c1", session_id="s1", concept_id="concept-a",
                activity_id="t1", effort=4,
            ),
            "mental_effort.submitted",
            "effort",
        ),
        (
            emit_reflection_submitted,
            dict(
                user_id="u1", course_id="c1", session_id="s1", concept_id="concept-a",
                turn_id="t1", payload={"goal": "test", "next_step": "revise"},
            ),
            "reflection.submitted",
            "goal",
        ),
        (
            emit_transfer_task_completed,
            dict(
                user_id="u1", course_id="c1", session_id="s1", turn_id="t1",
                transfer_level="near", score=0.8, help_level=1,
                source_concept_id="a", task_concept_id="b",
            ),
            "transfer_task.completed",
            "transfer_level",
        ),
    ],
)
def test_fiche_emit_persists_payload(monkeypatch, emit_fn, kwargs, expected_type, expected_payload_key):
    db = _CaptureDB()
    monkeypatch.setattr("learning_push.notify_learning_event_written", lambda *a, **k: None)
    monkeypatch.setattr("learning_event_store.insert_learning_event_row", lambda _db, row: {
        "row": db.table("learning_events").insert(row).execute().data[0],
        "duplicate": False,
    })
    result = emit_fn(db, **kwargs)
    assert result is not None
    assert db.rows[-1]["event_type"] == expected_type
    assert expected_payload_key in (db.rows[-1].get("payload") or {})


def test_help_requested_idempotency(monkeypatch):
    db = _CaptureDB()
    monkeypatch.setattr("learning_push.notify_learning_event_written", lambda *a, **k: None)

    def fake_insert(_db, row):
        res = db.table("learning_events").insert(row).execute()
        existing = len(db.rows) > 1 and db.rows[0]["id"] == db.rows[1]["id"]
        return {"row": res.data[0], "duplicate": existing}

    monkeypatch.setattr("learning_event_store.insert_learning_event_row", fake_insert)
    kwargs = dict(
        user_id="u1", course_id="c1", session_id="s1", concept_id="x",
        turn_id="t1", help_type="indice",
    )
    emit_help_requested(db, **kwargs)
    emit_help_requested(db, **kwargs)
    assert len(db.rows) == 1
