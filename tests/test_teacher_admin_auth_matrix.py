"""
Phase 3.8 — Auth matrix for teacher analytics and bearer-protected admin endpoints.

For every /api/v1/teacher/* route (auto-discovered from the FastAPI app):
  - no token → 401
  - student bearer → 403
  - professor bearer → 200
  - admin bearer → 200

Admin analytics (bearer matrix, same rules):
  - GET /api/v1/admin/students  (require_admin_key_or_teacher)

New routes added via register_teacher_routes() are picked up automatically;
if discovery finds a teacher route not exercised by parametrized cases, tests fail.
"""

from __future__ import annotations

import os
import sys
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ.setdefault("ADMIN_API_KEY", "matrix-test-admin-key")


@dataclass(frozen=True)
class EndpointSpec:
    method: str
    path_template: str
    path_params: tuple[tuple[str, str], ...] = ()
    json_body: Optional[dict] = None
    # require_admin_key_or_teacher returns 401 (not 403) for non-professor bearer tokens.
    student_rejects_with: int = 403

    @property
    def path(self) -> str:
        out = self.path_template
        for key, val in self.path_params:
            out = out.replace("{" + key + "}", val)
        return out

    @property
    def test_id(self) -> str:
        return f"{self.method} {self.path_template}"


# Bearer-protected admin analytics endpoints (same 401/403/200 matrix as teacher/*).
ADMIN_ANALYTICS_BEARER_ENDPOINTS: tuple[EndpointSpec, ...] = (
    EndpointSpec(
        "GET",
        "/api/v1/admin/students",
        student_rejects_with=401,
    ),
)


class _Query:
    def __init__(self, db: "FakeAuthDB", table: str):
        self.db = db
        self.table = table
        self._filters: list[tuple[str, object]] = []
        self._order: tuple[str, bool] | None = None
        self._limit: int | None = None
        self._payload: dict | None = None
        self._op = "select"
        self._single = False
        self._count_exact = False
        self._select_cols: tuple = ("*",)

    def select(self, *cols, **kwargs):
        self._op = "select"
        self._select_cols = cols or ("*",)
        self._count_exact = kwargs.get("count") == "exact"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def order(self, col, desc=False, **_kwargs):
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
            return _result([row])

        matched = [r for r in rows if self._matches(r)]
        if self._op == "update":
            for r in matched:
                r.update(self._payload or {})
            return _result(matched)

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
            return _result(matched[0] if matched else None)
        if self._count_exact:
            return _result(matched, count=len(matched))
        return _result(matched)

    def _matches(self, row: dict) -> bool:
        for col, val in self._filters:
            if row.get(col) != val:
                return False
        return True


def _result(data, count: int | None = None):
    return type("R", (), {"data": data, "count": count})()


class FakeAuthDB:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {
            "kapsul_users": [
                {
                    "id": "student-1",
                    "role": "student",
                    "email": "student@test.local",
                    "full_name": "Student One",
                    "institution": "Pilot",
                    "status": "active",
                    "created_at": "2026-01-01T00:00:00Z",
                },
            ],
            "learning_events": [],
            "concept_mastery": [],
            "retention_snapshots": [],
            "action_recommendations": [
                {
                    "id": "reco-1",
                    "user_id": "student-1",
                    "concept_id": "concept-1",
                    "teacher_validation": "pending",
                    "rationale_text": "Observation prudente.",
                    "reason_code": "weak_retention",
                    "recommended_action": "test",
                },
            ],
            "analytics_explanations": [],
            "recommendation_outcomes": [],
            "profile_contestations": [],
            "analytics_audit_log": [],
            "student_sessions": [],
        }

    def table(self, name: str) -> _Query:
        return _Query(self, name)


def _discover_teacher_route_paths(app) -> set[str]:
    paths: set[str] = set()
    for route in app.routes:
        path = getattr(route, "path", None)
        if not path or not path.startswith("/api/v1/teacher/"):
            continue
        methods = getattr(route, "methods", None) or set()
        for method in methods:
            if method in ("HEAD", "OPTIONS"):
                continue
            paths.add(path)
    return paths


def _build_teacher_endpoint_specs(app) -> list[EndpointSpec]:
    specs: list[EndpointSpec] = []
    for route in app.routes:
        path = getattr(route, "path", None)
        if not path or not path.startswith("/api/v1/teacher/"):
            continue
        methods = getattr(route, "methods", None) or set()
        for method in sorted(methods - {"HEAD", "OPTIONS"}):
            params: list[tuple[str, str]] = []
            if "{class_id}" in path:
                params.append(("class_id", "all"))
            if "{user_id}" in path:
                params.append(("user_id", "student-1"))
            if "{reco_id}" in path:
                params.append(("reco_id", "reco-1"))

            body: dict | None = None
            if method == "POST":
                if path.endswith("/validate"):
                    body = {"decision": "accepted"}
                elif path.endswith("/contestations"):
                    body = {"field": "maitrise", "comment": "auth matrix test"}

            specs.append(
                EndpointSpec(
                    method=method,
                    path_template=path,
                    path_params=tuple(params),
                    json_body=body,
                ),
            )
    return sorted(specs, key=lambda s: (s.path_template, s.method))


def _all_matrix_endpoint_specs(app) -> list[EndpointSpec]:
    teacher = _build_teacher_endpoint_specs(app)
    admin = list(ADMIN_ANALYTICS_BEARER_ENDPOINTS)
    return teacher + admin


def _import_app():
    import server as server_mod
    from server import app

    return server_mod, app


def _matrix_endpoint_specs() -> list[EndpointSpec]:
    _, app = _import_app()
    return _all_matrix_endpoint_specs(app)


MATRIX_ENDPOINT_SPECS = _matrix_endpoint_specs()


@pytest.fixture
def auth_matrix_client(monkeypatch):
    from fastapi.testclient import TestClient

    server_mod, app = _import_app()
    db = FakeAuthDB()

    monkeypatch.setenv("ADMIN_API_KEY", "matrix-test-admin-key")
    monkeypatch.setattr(server_mod, "ADMIN_API_KEY", "matrix-test-admin-key")
    monkeypatch.setattr(server_mod, "get_db", lambda: db)
    monkeypatch.setattr("db.get_db", lambda: db)
    monkeypatch.setattr("auth.get_db", lambda: db)
    monkeypatch.setattr("teacher_api.get_db", lambda: db)

    def fake_verify(token: str) -> dict | None:
        mapping = {
            "student-token": {"id": "student-1", "role": "student"},
            "professor-token": {"id": "prof-1", "role": "professor"},
            "admin-token": {"id": "admin-1", "role": "admin"},
        }
        return mapping.get(token)

    monkeypatch.setattr(server_mod, "verify_token", fake_verify)
    monkeypatch.setattr("auth.verify_token", fake_verify)
    monkeypatch.setattr("auth_roles.verify_token", fake_verify)
    monkeypatch.setattr(
        "analytics_audit.write_audit_log",
        lambda *a, **k: None,
    )

    import teacher_api as teacher_api_mod

    monkeypatch.setattr(
        teacher_api_mod,
        "get_student_profile",
        lambda db, user_id, **_: {
            "student": {"display_name": "Student One", "class_label": "Pilot"},
            "concepts": [],
        },
    )
    monkeypatch.setattr(
        teacher_api_mod,
        "get_cohort_recommendations",
        lambda db, class_id, **_: {"class_id": class_id, "recommendations": []},
    )
    monkeypatch.setattr(
        teacher_api_mod,
        "get_student_recommendations",
        lambda db, user_id, **_: {"user_id": user_id, "recommendations": []},
    )
    monkeypatch.setattr(
        teacher_api_mod,
        "create_contestation",
        lambda db, **kwargs: {
            "id": "contest-1",
            "student_user_id": kwargs.get("student_user_id") or kwargs.get("student_id"),
            "field": kwargs.get("field"),
        },
    )

    return TestClient(app), db


def _request(client, spec: EndpointSpec, token: str | None = None, **extra):
    headers: dict[str, str] = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    headers.update(extra.pop("headers", {}))
    kwargs: dict[str, Any] = {"headers": headers, **extra}
    if spec.json_body is not None:
        kwargs["json"] = spec.json_body
    method = spec.method.lower()
    return getattr(client, method)(spec.path, **kwargs)


def test_teacher_routes_fully_covered_by_matrix():
    """Every /api/v1/teacher/* route on the app must appear in parametrized specs."""
    _, app = _import_app()
    discovered = _discover_teacher_route_paths(app)
    matrix_teacher_paths = {
        s.path_template for s in MATRIX_ENDPOINT_SPECS if s.path_template.startswith("/api/v1/teacher/")
    }
    missing = discovered - matrix_teacher_paths
    extra = matrix_teacher_paths - discovered
    assert not missing, f"Teacher routes missing auth matrix coverage: {sorted(missing)}"
    assert not extra, f"Auth matrix lists teacher routes not registered: {sorted(extra)}"
    assert discovered, "Expected at least one /api/v1/teacher/* route"


@pytest.mark.parametrize("endpoint_spec", MATRIX_ENDPOINT_SPECS, ids=lambda s: s.test_id)
def test_auth_matrix_no_token_returns_401(auth_matrix_client, endpoint_spec: EndpointSpec):
    client, _db = auth_matrix_client
    res = _request(client, endpoint_spec)
    assert res.status_code == 401, res.text


@pytest.mark.parametrize("endpoint_spec", MATRIX_ENDPOINT_SPECS, ids=lambda s: s.test_id)
def test_auth_matrix_student_token_rejected(auth_matrix_client, endpoint_spec: EndpointSpec):
    """Student bearer must not succeed — 403 on teacher/*, 401 on admin/students legacy gate."""
    client, _db = auth_matrix_client
    res = _request(client, endpoint_spec, token="student-token")
    assert res.status_code == endpoint_spec.student_rejects_with, res.text


@pytest.mark.parametrize("endpoint_spec", MATRIX_ENDPOINT_SPECS, ids=lambda s: s.test_id)
def test_auth_matrix_professor_token_returns_200(auth_matrix_client, endpoint_spec: EndpointSpec):
    client, _db = auth_matrix_client
    res = _request(client, endpoint_spec, token="professor-token")
    assert res.status_code == 200, res.text


@pytest.mark.parametrize("endpoint_spec", MATRIX_ENDPOINT_SPECS, ids=lambda s: s.test_id)
def test_auth_matrix_admin_token_returns_200(auth_matrix_client, endpoint_spec: EndpointSpec):
    client, _db = auth_matrix_client
    res = _request(client, endpoint_spec, token="admin-token")
    assert res.status_code == 200, res.text
