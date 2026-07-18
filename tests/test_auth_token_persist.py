"""Auth token persistence — insert must be readable by verify_token."""

from __future__ import annotations

import uuid
from types import SimpleNamespace

import pytest

from auth import _persist_auth_token, login_user, verify_token


class _Query:
    def __init__(self, db: "FakeDB", table: str):
        self.db = db
        self.table = table
        self._filters: list[tuple[str, object]] = []
        self._limit: int | None = None
        self._payload: dict | None = None
        self._op = "select"

    def select(self, *_cols, **_kwargs):
        self._op = "select"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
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
            return SimpleNamespace(data=[row])

        matched = [r for r in rows if self._matches(r)]
        if self._limit is not None:
            matched = matched[: self._limit]
        return SimpleNamespace(data=matched)

    def _matches(self, row: dict) -> bool:
        for col, val in self._filters:
            if str(row.get(col)) != str(val):
                return False
        return True


class FakeDB:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {}

    def table(self, name: str):
        return _Query(self, name)


def test_persist_auth_token_inserts_and_verifies(monkeypatch):
    db = FakeDB()
    db.tables["kapsul_users"] = [{
        "id": "user-1",
        "email": "student@test.com",
        "full_name": "Student",
        "role": "student",
        "onboarding_completed": False,
        "onboarding_skipped": False,
    }]
    monkeypatch.setattr("auth.get_db", lambda: db)

    err = _persist_auth_token(db, "user-1", "test-token-abc")
    assert err is None
    assert len(db.tables["auth_tokens"]) == 1
    assert verify_token("test-token-abc") is not None


def test_persist_auth_token_fails_when_insert_empty(monkeypatch):
    db = FakeDB()

    class _EmptyInsertQuery(_Query):
        def execute(self):
            if self._op == "insert":
                return SimpleNamespace(data=[])
            return super().execute()

    def table(name: str):
        return _EmptyInsertQuery(db, name)

    db.table = table  # type: ignore[method-assign]
    monkeypatch.setattr("auth.get_db", lambda: db)

    err = _persist_auth_token(db, "user-1", "orphan-token")
    assert err is not None
    assert "vide" in err.lower() or "enregistr" in err.lower()


def test_login_user_fails_when_token_not_verifiable(monkeypatch):
    db = FakeDB()
    db.tables["kapsul_users"] = [{
        "id": "user-1",
        "email": "student@test.com",
        "password_hash": __import__("auth").hash_password("secret"),
        "full_name": "Student",
        "role": "student",
        "status": "active",
        "login_count": 0,
    }]
    monkeypatch.setattr("auth.get_db", lambda: db)

    def broken_persist(_db, _uid, _token):
        return "Session créée mais non vérifiable. Réessayez ou contactez le support."

    monkeypatch.setattr("auth._persist_auth_token", broken_persist)

    result = login_user("student@test.com", "secret")
    assert result["success"] is False
    assert "vérifiable" in result["error"].lower()


def test_login_user_succeeds_with_verifiable_token(monkeypatch):
    db = FakeDB()
    db.tables["kapsul_users"] = [{
        "id": "user-1",
        "email": "student@test.com",
        "password_hash": __import__("auth").hash_password("secret"),
        "full_name": "Student",
        "role": "student",
        "status": "active",
        "login_count": 0,
    }]
    monkeypatch.setattr("auth.get_db", lambda: db)
    monkeypatch.setattr("auth.get_onboarding_status", lambda _uid: None)

    result = login_user("student@test.com", "secret")
    assert result["success"] is True
    assert result["token"]
    assert verify_token(result["token"]) is not None
