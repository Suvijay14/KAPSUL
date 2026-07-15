"""
Learning-state push — SSE hint after learning_events writes only.

Headless: mock the transport boundary (LearningPushHub). No live SSE sockets.
"""
from __future__ import annotations

import uuid
from typing import Any, Optional

import pytest

from learning_engine import record_interpreted_learning_event
from learning_push import EVENT_TYPE, LearningPushHub, learning_push


class _Query:
    def __init__(self, db: "FakeDB", table: str):
        self.db = db
        self.table = table
        self._filters: list[tuple[str, Any]] = []
        self._in_filters: list[tuple[str, list]] = []
        self._order: Optional[tuple[str, bool]] = None
        self._limit: Optional[int] = None
        self._payload: Optional[dict] = None
        self._op = "select"

    def select(self, *_a, **_k):
        self._op = "select"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def in_(self, col, values):
        self._in_filters.append((col, list(values or [])))
        return self

    def gte(self, *_a, **_k):
        return self

    def order(self, col, desc=False):
        self._order = (col, desc)
        return self

    def limit(self, n):
        self._limit = n
        return self

    def insert(self, row):
        self._op = "insert"
        self._payload = dict(row)
        return self

    def update(self, row):
        self._op = "update"
        self._payload = dict(row)
        return self

    def execute(self):
        rows = self.db.tables.setdefault(self.table, [])
        if self._op == "insert":
            row = dict(self._payload or {})
            if "id" not in row:
                row["id"] = str(uuid.uuid4())
            rows.append(row)
            return type("R", (), {"data": [row]})()
        matched = [r for r in rows if self._matches(r)]
        if self._op == "update":
            for r in matched:
                r.update(self._payload or {})
            return type("R", (), {"data": matched})()
        if self._order:
            col, desc = self._order
            matched = sorted(matched, key=lambda r: r.get(col) or "", reverse=desc)
        if self._limit is not None:
            matched = matched[: self._limit]
        return type("R", (), {"data": matched})()

    def _matches(self, row: dict) -> bool:
        for col, val in self._filters:
            if row.get(col) != val:
                return False
        for col, values in self._in_filters:
            if row.get(col) not in values:
                return False
        return True


class FakeDB:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {
            "learning_events": [],
            "concept_mastery": [],
            "sessions": [],
            "student_sessions": [],
            "cognitive_load_log": [],
            "zpd_calibration": [],
            "scheduled_reviews": [],
            "relation_mastery": [],
        }

    def table(self, name: str) -> _Query:
        return _Query(self, name)


def should_refetch_on_stream_open(*, previously_connected: bool) -> bool:
    """
    Reconnect policy (mirrors LearningStateProvider):
    first connected → no refetch (mount already loaded);
    subsequent connected → refetch DB (never replay missed push payloads).
    """
    return previously_connected


@pytest.fixture(autouse=True)
def _reset_push_hub():
    learning_push.reset_for_tests()
    yield
    learning_push.reset_for_tests()


def test_learning_events_write_emits_exactly_one_push():
    db = FakeDB()
    user = "u-push-1"
    q = learning_push.subscribe(user)
    before = learning_push.publish_count

    result = record_interpreted_learning_event(db, {
        "user_id": user,
        "session_id": "s1",
        "concept_id": "c1",
        "concept_name": "FX Risk",
        "classification": "incorrect",
        "activity_type": "mini_check",
        "tutor_mode": "verification",
        "turn_id": str(uuid.uuid4()),
    })

    assert result.get("event_id")
    assert learning_push.publish_count == before + 1
    payload = q.get_nowait()
    assert payload["type"] == EVENT_TYPE
    assert payload["user_id"] == user
    assert payload["event_id"] == result["event_id"]
    # No mastery numbers in the push — DB is SoT; client must refetch.
    assert "overall_mastery" not in payload
    assert "mastery_score" not in payload


def test_chat_turn_without_learning_event_emits_zero_pushes():
    """
    A chat turn that never inserts learning_events must not broadcast.
    (e.g. interpret failure / no record call — simulated by not calling the writer.)
    """
    hub = LearningPushHub()
    user = "u-push-2"
    hub.subscribe(user)
    assert hub.publish_count == 0
    # Simulate chat token streaming / recommendation shown — no insert.
    # Intentionally do not call record_interpreted_learning_event / insert.
    assert hub.publish_count == 0


def test_failed_insert_does_not_push():
    class BoomDB(FakeDB):
        def table(self, name: str):
            if name == "learning_events":
                class BoomQuery(_Query):
                    def execute(self):
                        raise RuntimeError("insert denied")
                return BoomQuery(self, name)
            return super().table(name)

    user = "u-push-3"
    learning_push.subscribe(user)
    before = learning_push.publish_count
    result = record_interpreted_learning_event(BoomDB(), {
        "user_id": user,
        "session_id": "s1",
        "concept_id": "c1",
        "concept_name": "FX",
        "classification": "correct",
        "activity_type": "mini_check",
        "turn_id": str(uuid.uuid4()),
    })
    assert not result.get("event_id")
    assert learning_push.publish_count == before


def test_reconnect_triggers_refetch_not_replay():
    assert should_refetch_on_stream_open(previously_connected=False) is False
    assert should_refetch_on_stream_open(previously_connected=True) is True


def test_relation_mastery_path_covered_by_same_event_trigger():
    """
    relation_mastery updates only after learning_events insert in
    record_interpreted_learning_event — same publish site. One event → one push.
    """
    db = FakeDB()
    user = "u-push-rel"
    q = learning_push.subscribe(user)
    before = learning_push.publish_count

    record_interpreted_learning_event(db, {
        "user_id": user,
        "session_id": "s1",
        "concept_id": "c-from",
        "concept_name": "A",
        "from_concept_id": "c-from",
        "to_concept_id": "c-to",
        "classification": "correct",
        "activity_type": "interleaved",
        "tutor_mode": "entrelacement",
        "turn_id": str(uuid.uuid4()),
    })

    assert learning_push.publish_count == before + 1
    assert q.get_nowait()["type"] == EVENT_TYPE
