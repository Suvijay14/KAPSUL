"""
Chat history Phase 2–3: session list, rename, soft-delete.
Mastery / learning_events must survive archive.
"""
from __future__ import annotations

import os
import sys
import uuid
from pathlib import Path
from unittest.mock import MagicMock

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ.setdefault("ANALYTICS_PASSWORD", "test-chat-history-p23")


class _Query:
    def __init__(self, db: "FakeDB", table: str):
        self.db = db
        self.table = table
        self._filters: list = []
        self._null_cols: list = []
        self._order = None
        self._limit = None
        self._payload = None
        self._op = "select"
        self._in_filters: list = []

    def select(self, *_a, **_k):
        self._op = "select"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def is_(self, col, val):
        if val == "null":
            self._null_cols.append(col)
        return self

    def in_(self, col, values):
        self._in_filters.append((col, list(values or [])))
        return self

    def order(self, col, desc=False, **_k):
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

    def single(self):
        self._single = True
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
        if getattr(self, "_single", False):
            return type("R", (), {"data": matched[0] if matched else None})()
        return type("R", (), {"data": matched})()

    def _matches(self, row: dict) -> bool:
        for col, val in self._filters:
            if row.get(col) != val:
                return False
        for col in self._null_cols:
            if row.get(col) is not None:
                return False
        for col, values in self._in_filters:
            if row.get(col) not in values:
                return False
        return True


class FakeDB:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {
            "student_sessions": [],
            "student_messages": [],
            "library_documents": [],
            "learning_events": [],
            "concept_mastery": [],
            "action_recommendations": [],
        }

    def table(self, name: str) -> _Query:
        return _Query(self, name)


@pytest.fixture
def api_client(monkeypatch):
    from fastapi.testclient import TestClient
    import server as server_mod
    from server import app

    db = FakeDB()
    monkeypatch.setattr(server_mod, "get_db", lambda: db)
    monkeypatch.setattr("db_library.get_db", lambda: db)

    def fake_verify(token: str):
        if token == "owner-token":
            return {"id": "user-owner"}
        if token == "other-token":
            return {"id": "user-other"}
        return None

    monkeypatch.setattr(server_mod, "verify_token", fake_verify)
    monkeypatch.setattr(
        server_mod,
        "lib_get_master_mds_for_documents",
        lambda ids: "# md",
    )
    monkeypatch.setattr(
        server_mod,
        "lib_get_chunks_for_documents",
        lambda ids: [],
    )
    return TestClient(app), db


def test_list_sessions_requires_auth(api_client):
    client, _db = api_client
    res = client.get("/api/library/sessions")
    assert res.status_code == 401


def test_create_requires_auth(api_client):
    client, _db = api_client
    res = client.post("/api/library/session", json={"document_ids": ["d1"]})
    assert res.status_code == 401


def test_prepare_does_not_create_session_row(api_client):
    """Chat open must not mint student_sessions — only prepare master_md."""
    client, db = api_client
    before = len(db.tables["student_sessions"])
    res = client.post(
        "/api/library/prepare",
        headers={"Authorization": "Bearer owner-token"},
        json={"document_ids": ["d1"]},
    )
    assert res.status_code == 200
    assert "master_md" in res.json()
    assert len(db.tables["student_sessions"]) == before


def test_create_after_prepare_mints_exactly_one_row(api_client):
    client, db = api_client
    client.post(
        "/api/library/prepare",
        headers={"Authorization": "Bearer owner-token"},
        json={"document_ids": ["d1"]},
    )
    assert len(db.tables["student_sessions"]) == 0
    res = client.post(
        "/api/library/session",
        headers={"Authorization": "Bearer owner-token"},
        json={"document_ids": ["d1"]},
    )
    assert res.status_code == 200
    assert res.json().get("session_id")
    assert len(db.tables["student_sessions"]) == 1
    assert db.tables["student_sessions"][0]["user_id"] == "user-owner"


def test_list_owner_scoped_ordered_excludes_archived(api_client):
    client, db = api_client
    db.tables["student_sessions"] = [
        {
            "id": "s-old",
            "user_id": "user-owner",
            "display_name": "Old",
            "document_ids": ["d1"],
            "last_message_at": "2026-01-01T00:00:00Z",
            "archived_at": None,
        },
        {
            "id": "s-new",
            "user_id": "user-owner",
            "display_name": "New",
            "document_ids": ["d1"],
            "last_message_at": "2026-06-01T00:00:00Z",
            "archived_at": None,
        },
        {
            "id": "s-ghost",
            "user_id": "user-owner",
            "display_name": "",
            "document_ids": ["d1"],
            "last_message_at": None,  # never messaged — must not appear
            "archived_at": None,
        },
        {
            "id": "s-arch",
            "user_id": "user-owner",
            "display_name": "Gone",
            "document_ids": ["d1"],
            "last_message_at": "2026-07-01T00:00:00Z",
            "archived_at": "2026-07-02T00:00:00Z",
        },
        {
            "id": "s-other",
            "user_id": "user-other",
            "display_name": "Not mine",
            "document_ids": ["d1"],
            "last_message_at": "2026-08-01T00:00:00Z",
            "archived_at": None,
        },
    ]
    res = client.get(
        "/api/library/sessions",
        headers={"Authorization": "Bearer owner-token"},
    )
    assert res.status_code == 200
    ids = [s["id"] for s in res.json()["sessions"]]
    assert ids == ["s-new", "s-old"]
    assert "s-arch" not in ids
    assert "s-other" not in ids
    assert "s-ghost" not in ids


def test_get_session_does_not_leak_other_owner(api_client):
    client, db = api_client
    db.tables["student_sessions"] = [{
        "id": "s1",
        "user_id": "user-owner",
        "document_ids": ["d1"],
        "display_name": "Mine",
        "archived_at": None,
    }]
    res = client.get(
        "/api/library/session/s1",
        headers={"Authorization": "Bearer other-token"},
    )
    assert res.status_code == 404


def test_rename_and_archive_owner_only(api_client):
    client, db = api_client
    db.tables["student_sessions"] = [{
        "id": "s1",
        "user_id": "user-owner",
        "document_ids": ["d1"],
        "display_name": "Old title",
        "archived_at": None,
    }]
    bad = client.patch(
        "/api/library/session/s1",
        headers={"Authorization": "Bearer other-token"},
        json={"display_name": "Hijack"},
    )
    assert bad.status_code == 404

    ok = client.patch(
        "/api/library/session/s1",
        headers={"Authorization": "Bearer owner-token"},
        json={"display_name": "Renamed"},
    )
    assert ok.status_code == 200
    assert ok.json()["display_name"] == "Renamed"
    assert db.tables["student_sessions"][0]["display_name"] == "Renamed"

    del_bad = client.delete(
        "/api/library/session/s1",
        headers={"Authorization": "Bearer other-token"},
    )
    assert del_bad.status_code == 404

    deleted = client.delete(
        "/api/library/session/s1",
        headers={"Authorization": "Bearer owner-token"},
    )
    assert deleted.status_code == 200
    assert deleted.json()["mastery_unaffected"] is True
    assert db.tables["student_sessions"][0]["archived_at"] is not None


def test_archive_does_not_delete_learning_events_or_mastery(api_client):
    """Deleting a thread must NOT delete learning_events — mastery stands."""
    client, db = api_client
    sid = "sess-keep-evidence"
    db.tables["student_sessions"] = [{
        "id": sid,
        "user_id": "user-owner",
        "document_ids": ["d1"],
        "display_name": "Keep mastery",
        "archived_at": None,
    }]
    db.tables["learning_events"] = [{
        "id": "ev1",
        "user_id": "user-owner",
        "session_id": sid,
        "concept_id": "c1",
        "classification": "incorrect",
    }]
    db.tables["concept_mastery"] = [{
        "id": "cm1",
        "user_id": "user-owner",
        "concept_id": "c1",
        "mastery_score": 0.42,
        "session_id": sid,
    }]

    res = client.delete(
        f"/api/library/session/{sid}",
        headers={"Authorization": "Bearer owner-token"},
    )
    assert res.status_code == 200
    assert res.json()["mastery_unaffected"] is True

    # Evidence untouched
    assert len(db.tables["learning_events"]) == 1
    assert db.tables["learning_events"][0]["id"] == "ev1"
    assert len(db.tables["concept_mastery"]) == 1
    assert db.tables["concept_mastery"][0]["mastery_score"] == 0.42
    # Session soft-deleted only
    assert db.tables["student_sessions"][0]["archived_at"] is not None
    assert db.tables["student_sessions"][0]["id"] == sid


def test_first_user_message_sets_display_name(monkeypatch):
    import db_library as lib

    db = FakeDB()
    db.tables["student_sessions"] = [{
        "id": "s1",
        "user_id": "u1",
        "display_name": "",
        "document_ids": ["d1"],
    }]
    db.tables["library_documents"] = [{
        "id": "d1",
        "display_name": "Finance 101",
        "filename": "fin.pdf",
    }]
    monkeypatch.setattr(lib, "get_db", lambda: db)

    ok = lib.lib_save_student_message(
        "s1", "user", "Explique-moi le risque de change en détail s'il te plaît",
    )
    assert ok is True
    name = db.tables["student_sessions"][0]["display_name"]
    assert name.startswith("Explique-moi le risque")
    assert len(name) <= 61  # 60 + optional ellipsis
