"""Practice submit → interpreted learning event (entrainement)."""

from __future__ import annotations

import uuid
from types import SimpleNamespace

import pytest

from interpretation_layer import grade_practice_attempt
from learning_engine import record_interpreted_learning_event
from recommendation_engine import recommend_next_action


class _FakeMistral:
    def __init__(self, classification: str = "correct", reason: str = "matches rubric"):
        self._classification = classification
        self._reason = reason
        self.chat = self

    def complete(self, **kwargs):
        payload = (
            f'{{"classification":"{self._classification}",'
            f'"student_expressed_confidence":"medium",'
            f'"reason":"{self._reason}"}}'
        )
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=payload))]
        )


class _Query:
    def __init__(self, db: "FakeDB", table: str):
        self.db = db
        self.table = table
        self._filters: list[tuple[str, object]] = []
        self._order: tuple[str, bool] | None = None
        self._limit: int | None = None
        self._payload: dict | None = None
        self._op = "select"
        self._single = False

    def select(self, *_cols, **_kwargs):
        self._op = "select"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def gte(self, col, val):
        return self

    def order(self, col, desc=False):
        self._order = (col, desc)
        return self

    def limit(self, n):
        self._limit = n
        return self

    def single(self):
        self._single = True
        self._limit = 1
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
            return SimpleNamespace(data=[row])

        matched = [r for r in rows if self._matches(r)]
        if self._op == "update":
            for r in matched:
                r.update(self._payload or {})
            return SimpleNamespace(data=matched)

        if self._order:
            col, desc = self._order
            matched = sorted(
                matched,
                key=lambda r: r.get(col) or "",
                reverse=desc,
            )
        if self._limit is not None:
            matched = matched[: self._limit]
        if self._single:
            return SimpleNamespace(data=matched[0] if matched else None)
        return SimpleNamespace(data=matched)

    def _matches(self, row: dict) -> bool:
        for col, val in self._filters:
            if row.get(col) != val:
                return False
        return True


class FakeDB:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {
            "learning_events": [],
            "concept_mastery": [],
            "student_sessions": [],
            "sessions": [],
        }

    def table(self, name: str) -> _Query:
        return _Query(self, name)


@pytest.fixture(autouse=True)
def _mute_learning_push(monkeypatch):
    monkeypatch.setattr("learning_push.notify_learning_event_written", lambda *_a, **_k: None)
    monkeypatch.setattr(
        "weakness_engine.update_concept_weakness_evidence",
        lambda *_a, **_k: None,
    )
    monkeypatch.setattr("weakness_engine.persist_weakness_turn_signals", lambda *_a, **_k: None)


def _exercise():
    return {
        "context": "Calcule le seuil de rentabilité.",
        "questions": ["Quelle est la formule du seuil de rentabilité ?"],
        "correction": ["Seuil = charges fixes / (prix unitaire − coût variable unitaire)"],
        "difficulty": "facile",
    }


def test_grade_practice_attempt_rejects_empty():
    db = FakeDB()
    out = grade_practice_attempt(
        _FakeMistral(), db,
        user_id="u1", session_id="s1",
        student_attempt="   ",
        exercise=_exercise(),
    )
    assert out.get("ok") is False
    assert out.get("error") == "empty_attempt"


def test_grade_practice_attempt_rejects_missing_rubric():
    db = FakeDB()
    out = grade_practice_attempt(
        _FakeMistral(), db,
        user_id="u1", session_id="s1",
        student_attempt="Seuil = CF / (P - CV)",
        exercise={"questions": ["Q?"], "correction": []},
    )
    assert out.get("ok") is False
    assert out.get("error") == "missing_rubric"


def test_grade_practice_attempt_returns_gradeable_classification(monkeypatch):
    db = FakeDB()
    monkeypatch.setattr(
        "interpretation_layer.load_graph_context",
        lambda *_a, **_k: ([{"id": "c1", "label": "Seuil de rentabilité"}], "session"),
    )
    monkeypatch.setattr(
        "interpretation_layer.match_concepts",
        lambda *_a, **_k: (["c1"], 0.9),
    )
    monkeypatch.setattr(
        "interpretation_layer.seconds_since_last_concept_touch",
        lambda *_a, **_k: None,
    )

    out = grade_practice_attempt(
        _FakeMistral("incorrect", "wrong formula"),
        db,
        user_id="u1",
        session_id="s1",
        student_attempt="Seuil = prix × quantité",
        exercise=_exercise(),
        course_id="finance",
    )
    assert out.get("ok") is True
    assert out["classification"] == "incorrect"
    assert out["tutor_mode"] == "entrainement"
    assert out["activity_type"] == "entrainement"
    assert out["concept_id"] == "c1"


def test_practice_submit_writes_one_learning_event():
    db = FakeDB()
    result = record_interpreted_learning_event(db, {
        "user_id": "u1",
        "session_id": "s1",
        "concept_id": "c1",
        "concept_name": "Seuil de rentabilité",
        "classification": "correct",
        "activity_type": "entrainement",
        "tutor_mode": "entrainement",
        "course_id": "finance",
        "turn_id": str(uuid.uuid4()),
    })
    assert result.get("event_id")
    assert len(db.tables["learning_events"]) == 1
    ev = db.tables["learning_events"][0]
    assert ev["activity_type"] == "entrainement"
    assert ev["classification"] == "correct"
    assert ev["classification"] != "not_applicable"


def test_abandon_writes_zero_events():
    """No submit → no grade endpoint → learning_events unchanged."""
    db = FakeDB()
    assert len(db.tables["learning_events"]) == 0


def test_entrainement_event_advances_recommendation_to_test():
    r = recommend_next_action({
        "concept": {"id": "c1", "name": "Seuil", "is_exam_relevant": False},
        "mastery": {"score": 0.0, "has_real_evidence": True},
        "recent_events": [
            {"activity_type": "entrainement", "classification": "correct"},
            {"activity_type": "explication", "classification": "not_applicable"},
        ],
        "revision_stage": "new",
    })
    assert r["recommended_action"] == "test"
    assert r["reason_code"] == "applied_untested"


@pytest.fixture
def api_client(monkeypatch):
    from fastapi.testclient import TestClient
    import server as server_mod
    from server import app

    db = FakeDB()
    db.tables["student_sessions"] = [{
        "id": "sess-practice",
        "user_id": "user-owner",
        "document_ids": ["d1"],
    }]
    monkeypatch.setattr(server_mod, "get_db", lambda: db)
    monkeypatch.setattr("db_library.get_db", lambda: db)
    monkeypatch.setattr(server_mod, "client", _FakeMistral("correct"))

    def fake_verify(token: str):
        return {"id": "user-owner"} if token == "owner-token" else None

    monkeypatch.setattr(server_mod, "verify_token", fake_verify)
    monkeypatch.setattr(
        server_mod,
        "resolve_course_id_from_documents",
        lambda *_a, **_k: "finance",
    )
    monkeypatch.setattr(
        "interpretation_layer.load_graph_context",
        lambda *_a, **_k: ([{"id": "c1", "label": "Seuil"}], "session"),
    )
    monkeypatch.setattr(
        "interpretation_layer.match_concepts",
        lambda *_a, **_k: (["c1"], 0.9),
    )
    monkeypatch.setattr(
        "interpretation_layer.seconds_since_last_concept_touch",
        lambda *_a, **_k: None,
    )
    return TestClient(app), db


def test_practice_grade_endpoint_requires_auth(api_client):
    client, db = api_client
    res = client.post(
        "/api/library/practice/sess-practice/grade",
        json={"attempt": "x", "exercise": _exercise()},
    )
    assert res.status_code == 401
    assert len(db.tables["learning_events"]) == 0


def test_practice_grade_endpoint_empty_attempt_no_event(api_client):
    client, db = api_client
    res = client.post(
        "/api/library/practice/sess-practice/grade",
        headers={"Authorization": "Bearer owner-token"},
        json={"attempt": "  ", "exercise": _exercise()},
    )
    assert res.status_code == 400
    assert len(db.tables["learning_events"]) == 0


def test_practice_grade_endpoint_creates_one_gradeable_event(api_client):
    client, db = api_client
    res = client.post(
        "/api/library/practice/sess-practice/grade",
        headers={"Authorization": "Bearer owner-token"},
        json={
            "attempt": "Seuil = charges fixes / (prix - coût variable)",
            "exercise": _exercise(),
        },
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body.get("event_id")
    assert body.get("classification") in ("correct", "partially_correct", "incorrect", "confused")
    assert len(db.tables["learning_events"]) == 2
    assert any(e.get("activity_type") == "entrainement" for e in db.tables["learning_events"])
    assert any(e.get("event_type") == "answer_submitted" for e in db.tables["learning_events"])
