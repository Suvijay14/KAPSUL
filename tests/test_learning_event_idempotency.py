"""Idempotency — duplicate idempotency_key returns existing row."""

from __future__ import annotations

import uuid

import pytest

from learning_event_store import insert_learning_event_row


class _Query:
    def __init__(self, db: "FakeIdemDB", table: str):
        self.db = db
        self.table = table
        self._filters: list[tuple[str, str]] = []
        self._payload: dict | None = None
        self._op = "select"

    def select(self, *_cols, **_kwargs):
        self._op = "select"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def limit(self, _n):
        return self

    def insert(self, row):
        self._op = "insert"
        self._payload = dict(row)
        return self

    def execute(self):
        rows = self.db.tables.setdefault(self.table, [])
        if self._op == "insert":
            idem = (self._payload or {}).get("idempotency_key")
            if idem:
                for existing in rows:
                    if existing.get("idempotency_key") == idem:
                        return type("R", (), {"data": [existing]})()
            row = dict(self._payload or {})
            row.setdefault("id", str(uuid.uuid4()))
            rows.append(row)
            return type("R", (), {"data": [row]})()
        matched = [r for r in rows if all(r.get(c) == v for c, v in self._filters)]
        return type("R", (), {"data": matched})()


class FakeIdemDB:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {"learning_events": []}

    def table(self, name: str) -> _Query:
        return _Query(self, name)


def _row(**overrides):
    base = {
        "user_id": "u1",
        "course_id": "finance",
        "activity_type": "practice",
        "target_type": "concept",
        "target_id": "c1",
        "event_type": "answer_submitted",
        "schema_version": "2.0",
        "idempotency_key": "session:turn:1",
    }
    base.update(overrides)
    return base


def test_duplicate_idempotency_key_returns_existing(monkeypatch):
    db = FakeIdemDB()
    monkeypatch.setattr(
        "learning_push.notify_learning_event_written",
        lambda *a, **k: None,
    )
    first = insert_learning_event_row(db, _row())
    second = insert_learning_event_row(db, _row(score=0.9))

    assert first is not None
    assert second is not None
    assert first["duplicate"] is False
    assert second["duplicate"] is True
    assert first["row"]["id"] == second["row"]["id"]
    assert len(db.tables["learning_events"]) == 1


def test_null_idempotency_key_allows_multiple_inserts(monkeypatch):
    db = FakeIdemDB()
    monkeypatch.setattr(
        "learning_push.notify_learning_event_written",
        lambda *a, **k: None,
    )
    row = _row()
    del row["idempotency_key"]
    insert_learning_event_row(db, row)
    insert_learning_event_row(db, row)
    assert len(db.tables["learning_events"]) == 2
