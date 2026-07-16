"""
Session relaunch persistence — learning_events + derived mastery must survive.

Simulates: student records evidence → "relaunch" (discard client state, re-read DB)
→ assert events and overall_mastery are intact.

No live Supabase — in-memory FakeDB at the table() boundary.
"""
from __future__ import annotations

import uuid
from typing import Any, Optional

import pytest

from learning_engine import (
    compute_learning_state,
    hydrate_learning_progress,
    record_interpreted_learning_event,
)


class _Query:
    def __init__(self, db: "FakeLearningDB", table: str):
        self.db = db
        self.table = table
        self._filters: list[tuple[str, Any]] = []
        self._in_filters: list[tuple[str, list]] = []
        self._order: Optional[tuple[str, bool]] = None
        self._limit: Optional[int] = None
        self._payload: Optional[dict] = None
        self._op = "select"

    def select(self, *_cols, **_kwargs):
        self._op = "select"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def in_(self, col, values):
        self._in_filters.append((col, list(values or [])))
        return self

    def gte(self, col, val):
        # scheduled_reviews path — no-op for empty table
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
            matched = sorted(
                matched,
                key=lambda r: r.get(col) or "",
                reverse=desc,
            )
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


class FakeLearningDB:
    """Minimal Supabase-like boundary for learning_events + concept_mastery."""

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


USER = "user-relaunch-1"
SESSION = "session-before-relaunch"
CONCEPT = "concept-fx-risk"


def _record_progress(db: FakeLearningDB, *, classification: str = "incorrect") -> dict:
    return record_interpreted_learning_event(db, {
        "user_id": USER,
        "session_id": SESSION,
        "concept_id": CONCEPT,
        "concept_name": "Risque de change",
        "classification": classification,
        "activity_type": "mini_check",
        "tutor_mode": "verification",
        "course_id": "finance-internationale",
        "turn_id": str(uuid.uuid4()),
    })


def test_relaunch_preserves_learning_events_and_mastery():
    """
    Full relaunch = drop all client/in-process view state and re-hydrate from DB.
    Previously recorded learning_events and derived mastery must survive intact.
    """
    db = FakeLearningDB()
    db.tables["student_sessions"].append({"id": SESSION, "user_id": USER})

    first = _record_progress(db, classification="incorrect")
    assert first.get("event_id"), "event must be persisted before mastery moves"
    assert first.get("new_mastery_pct") is not None

    state_before = compute_learning_state(db, USER)
    assert state_before["overall_mastery"] is None
    events_before = list(db.tables["learning_events"])
    mastery_rows_before = [dict(r) for r in db.tables["concept_mastery"]]
    internal_before = float(mastery_rows_before[0]["mastery_score"])

    # --- relaunch boundary: client state gone; only DB remains ---
    del state_before
    del first

    hydrated = hydrate_learning_progress(db, USER)
    state_after = hydrated["learning_state"]
    events_after = hydrated["learning_events"]
    mastery_after = hydrated["concept_mastery"]

    assert len(events_after) == len(events_before) == 1
    assert events_after[0]["concept_id"] == CONCEPT
    assert events_after[0]["user_id"] == USER

    assert state_after["overall_mastery"] is None
    assert state_after["learning_events_count"] == 1
    assert len(mastery_after) == len(mastery_rows_before) == 1
    assert mastery_after[0]["concept_id"] == CONCEPT
    assert mastery_after[0]["mastery_score"] is None
    assert mastery_after[0]["mastery_score_internal"] == pytest.approx(internal_before)
    assert float(mastery_rows_before[0]["mastery_score"]) == pytest.approx(internal_before)


def test_relaunch_does_not_reset_to_empty_client_default():
    """After enough events, hydrate shows computed mastery (display gate passed)."""
    from learning_engine import DISPLAY_MIN_MASTERY_EVENTS

    db = FakeLearningDB()
    db.tables["student_sessions"].append({"id": SESSION, "user_id": USER})
    for _ in range(DISPLAY_MIN_MASTERY_EVENTS):
        _record_progress(db, classification="correct")

    # Second process / relaunch
    again = hydrate_learning_progress(db, USER)
    state = again["learning_state"]

    assert state["source"] == "computed"
    assert state["overall_mastery"] is not None
    assert state["overall_mastery"] > 0.5
    assert again["learning_events_count"] >= DISPLAY_MIN_MASTERY_EVENTS
    assert len(again["concept_mastery"]) >= 1
    assert again["concept_mastery"][0]["mastery_score"] is not None


def test_empty_db_hydrate_is_honest_no_data():
    """Cold user: empty is OK — inventing 71% would be the opposite bug."""
    db = FakeLearningDB()
    hydrated = hydrate_learning_progress(db, "brand-new-user")
    state = hydrated["learning_state"]
    assert state["source"] == "no_data_yet"
    assert state["overall_mastery"] is None
    assert hydrated["learning_events_count"] == 0
    assert hydrated["concept_mastery"] == []
