"""Wave 2 fiche tests — statut, dimensions, configs, baseline filter, API helpers."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock

import pytest

from analytics_configurations import (
    CONFIG_RULES_VERSION,
    evaluate_config_a,
    evaluate_config_b,
    evaluate_config_c,
    evaluate_config_d,
    evaluate_config_e,
    evaluate_config_f,
    evaluate_all_configurations,
)
from analytics_fiche import (
    FicheContext,
    assemble_compte_rendu,
    compute_all_dimensions,
    compute_maitrise,
    compute_niveau_initial,
    compute_progression,
)
from analytics_status import FICHE_STATUS_RULES_VERSION, compute_fiche_statut
from ficheReadings import FICHE_DIMENSION_ORDER
from fiche_events import emit_assessment_completed_baseline
from fiche_service import build_fiche, validate_fiche_configuration


def _ctx(
    events=None,
    *,
    competency_id="concept-1",
    period_days=30,
) -> FicheContext:
    end = datetime(2026, 7, 21, 12, 0, 0, tzinfo=timezone.utc)
    start = end - timedelta(days=period_days)
    return FicheContext(
        db=None,
        user_id="user-1",
        competency_id=competency_id,
        course_id="course-1",
        period_start=start,
        period_end=end,
        events=events or [],
        snapshots=[],
        mastery_row=None,
        concept_label="Budget prévisionnel",
        module_label="course-1",
    )


def _answer(score: float, *, idx: int = 0, concept_id: str = "concept-1") -> dict:
    ts = datetime(2026, 7, 1, 10, idx, 0, tzinfo=timezone.utc)
    return {
        "id": f"ans-{idx}",
        "event_type": "answer_submitted",
        "target_id": concept_id,
        "target_type": "concept",
        "score": score,
        "occurred_at": ts.isoformat(),
    }


def _baseline_assessment(score: float, *, idx: int = 0, concept_id: str = "concept-1") -> dict:
    ts = datetime(2026, 7, 1, 9, idx, 0, tzinfo=timezone.utc)
    return {
        "id": f"base-{idx}",
        "event_type": "assessment.completed",
        "target_id": concept_id,
        "target_type": "concept",
        "score": score,
        "occurred_at": ts.isoformat(),
        "payload": {"baseline": True, "concept_id": concept_id, "question_index": idx},
    }


def _non_baseline_assessment(score: float, *, idx: int = 0, concept_id: str = "concept-1") -> dict:
    ts = datetime(2026, 7, 1, 9, idx, 0, tzinfo=timezone.utc)
    return {
        "id": f"quiz-{idx}",
        "event_type": "assessment.completed",
        "target_id": concept_id,
        "target_type": "concept",
        "score": score,
        "occurred_at": ts.isoformat(),
        "payload": {"baseline": False, "concept_id": concept_id},
    }


@pytest.mark.parametrize(
    "score,confidence,n_obs,expected",
    [
        (None, 0.9, 5, "donnees_insuffisantes"),
        (80, 0.4, 5, "donnees_insuffisantes"),
        (80, 0.8, 2, "donnees_insuffisantes"),
        (80, 0.8, 5, "developpe"),
        (40, 0.8, 5, "a_consolider"),
        (60, 0.8, 5, "intermediaire"),
    ],
)
def test_compute_fiche_statut(score, confidence, n_obs, expected):
    assert compute_fiche_statut(score, confidence, n_obs) == expected


def test_emit_assessment_completed_baseline_sets_payload_flag(monkeypatch):
    captured: list[dict] = []

    def fake_emit(db, **kwargs):
        captured.append(kwargs)
        return {"id": "evt-1", **kwargs}

    monkeypatch.setattr("fiche_events.emit_analytics_event", fake_emit)
    emit_assessment_completed_baseline(
        None,
        user_id="u1",
        course_id="c1",
        session_id="s1",
        concept_id="concept-1",
        turn_id="t1",
        score=0.82,
        question_index=0,
    )
    assert len(captured) == 1
    assert captured[0]["event_type"] == "assessment.completed"
    assert captured[0]["payload"]["baseline"] is True


def test_niveau_initial_prefers_baseline_over_non_baseline():
    events = [
        _non_baseline_assessment(0.20),
        _baseline_assessment(0.80, idx=0),
        _baseline_assessment(0.60, idx=1),
        _baseline_assessment(0.70, idx=2),
    ]
    result = compute_niveau_initial(_ctx(events))
    assert result["score"] == 70.0
    assert result["n_obs"] == 3
    assert result["sub_measures"][0]["name"] == "pretest_score"


def test_niveau_initial_ignores_non_baseline_when_baseline_present():
    events = [
        _baseline_assessment(0.90, idx=0),
        _baseline_assessment(0.90, idx=1),
        _baseline_assessment(0.90, idx=2),
        _non_baseline_assessment(0.10),
    ]
    result = compute_niveau_initial(_ctx(events))
    assert result["score"] == 90.0
    assert result["n_obs"] == 3


def test_niveau_initial_fallback_first_three_answers_without_baseline():
    events = [_answer(0.5, idx=i) for i in range(3)]
    result = compute_niveau_initial(_ctx(events))
    assert result["score"] == 50.0
    assert result["sub_measures"][0]["name"] == "fallback_first3_avg"


def test_empty_student_all_dimensions_insufficient():
    dims = compute_all_dimensions(_ctx([]))
    assert len(dims) == 11
    assert [d["code"] for d in dims] == FICHE_DIMENSION_ORDER
    assert all(d["statut"] == "donnees_insuffisantes" for d in dims)


def test_practice_only_student_maitrise_and_progression():
    events = [_answer(0.5 + i * 0.05, idx=i) for i in range(6)]
    ctx = _ctx(events)
    pro = compute_progression(ctx)
    mai = compute_maitrise(ctx)
    assert pro["statut"] != "donnees_insuffisantes"
    assert pro["score"] is not None
    assert mai["statut"] != "donnees_insuffisantes"
    assert mai["score"] is not None


def test_configuration_evaluators_shape():
    dims = {d["code"]: d for d in compute_all_dimensions(_ctx([]))}
    results = evaluate_all_configurations(dims, total_events=0)
    assert len(results) == 6
    for r in results:
        assert r["code"] in "ABCDEF"
        assert r["rule_version"] == CONFIG_RULES_VERSION
        assert "compatible" in r
        assert "label" in r


def _dim(code: str, *, score: float, statut: str = "intermediaire", n_obs: int = 5, confidence: float = 0.8) -> dict:
    return {
        "code": code,
        "score": score,
        "statut": statut,
        "n_obs": n_obs,
        "confidence": confidence,
    }


def test_evaluate_config_a_compatible():
    dims = {
        "niveau_initial": _dim("niveau_initial", score=75, statut="developpe"),
        "progression": _dim("progression", score=65),
        "maitrise": _dim("maitrise", score=70),
    }
    r = evaluate_config_a(dims)
    assert r["compatible"] is True
    assert r["force"] is not None


def test_evaluate_config_b_compatible():
    dims = {
        "niveau_initial": _dim("niveau_initial", score=35, statut="a_consolider"),
        "reponse_a_l_aide": _dim("reponse_a_l_aide", score=80),
        "progression": _dim("progression", score=65),
    }
    r = evaluate_config_b(dims)
    assert r["compatible"] is True


def test_evaluate_config_c_compatible():
    dims = {
        "maitrise": _dim("maitrise", score=70),
        "retention": _dim("retention", score=45, statut="a_consolider", confidence=0.7),
    }
    r = evaluate_config_c(dims)
    assert r["compatible"] is True


def test_evaluate_config_d_requires_event_volume():
    dims = {
        "maitrise": _dim("maitrise", score=70),
        "retention": {**_dim("retention", score=70), "n_obs": 3},
    }
    assert evaluate_config_d(dims, total_events=3)["compatible"] is False
    assert evaluate_config_d(dims, total_events=8)["compatible"] is True


def test_evaluate_config_e_compatible():
    dims = {
        "progression": _dim("progression", score=30, statut="a_consolider"),
        "recherche_d_aide": _dim("recherche_d_aide", score=60),
        "charge_cognitive": _dim("charge_cognitive", score=70),
    }
    r = evaluate_config_e(dims)
    assert r["compatible"] is True


def test_evaluate_config_f_irregular_trajectory():
    dims = {
        "progression": _dim("progression", score=80),
        "maitrise": _dim("maitrise", score=30),
        "retention": _dim("retention", score=75),
        "transfert": _dim("transfert", score=20),
    }
    r = evaluate_config_f(dims)
    assert r["compatible"] is True


def test_compte_rendu_empty_student_has_intro_and_disclaimer_only():
    dims = compute_all_dimensions(_ctx([]))
    end = datetime(2026, 7, 21, tzinfo=timezone.utc)
    start = end - timedelta(days=30)
    cr = assemble_compte_rendu("Budget prévisionnel", dims, start, end)
    assert "Budget prévisionnel" in cr["paragraph"]
    assert cr["disclaimer"]
    assert "niveau initial" not in cr["paragraph"].lower() or "non" in cr["paragraph"].lower()
    assert "disclaimer" in cr["sentences_used"]


class _FicheDB:
    def __init__(self):
        self.configs: list[dict] = []
        self.audit: list[dict] = []
        self.outcomes: list[dict] = []
        self.events: list[dict] = []
        self.explanations: list[dict] = []

    def table(self, name: str):
        db = self

        class Q:
            def __init__(self, table_name: str):
                self.table_name = table_name
                self.filters: list[tuple] = []
                self._op = "select"
                self._payload = None
                self._limit = None

            def select(self, *_a, **_k):
                return self

            def insert(self, row):
                self._op = "insert"
                self._payload = row
                return self

            def update(self, row):
                self._op = "update"
                self._payload = row
                return self

            def eq(self, col, val):
                self.filters.append(("eq", col, val))
                return self

            def gte(self, col, val):
                self.filters.append(("gte", col, val))
                return self

            def lte(self, col, val):
                self.filters.append(("lte", col, val))
                return self

            def order(self, *_a, **_k):
                return self

            def limit(self, n):
                self._limit = n
                return self

            def execute(self):
                attr = {
                    "learning_events": "events",
                    "fiche_configurations": "configs",
                    "analytics_explanations": "explanations",
                    "recommendation_outcomes": "outcomes",
                    "retention_snapshots": "events",
                    "concept_mastery": "events",
                    "concepts": "events",
                    "kapsul_users": "events",
                    "scheduled_reviews": "events",
                }.get(self.table_name, "events")
                rows = getattr(db, attr)
                if self._op == "insert":
                    payload = self._payload
                    items = payload if isinstance(payload, list) else [payload]
                    out = []
                    for item in items:
                        row = dict(item)
                        row.setdefault("id", str(uuid.uuid4()))
                        rows.append(row)
                        out.append(row)
                    return MagicMock(data=out)

                filtered = list(rows)
                for kind, col, val in self.filters:
                    if kind == "eq":
                        filtered = [r for r in filtered if r.get(col) == val]
                if self._limit:
                    filtered = filtered[: self._limit]
                if self._op == "update" and filtered:
                    filtered[0].update(self._payload or {})
                return MagicMock(data=filtered)

        return Q(name)


def test_build_fiche_returns_eleven_dimensions_and_six_configs(monkeypatch):
    db = _FicheDB()
    monkeypatch.setattr("analytics_audit.write_audit_log", lambda *a, **k: "audit-1")
    out = build_fiche(
        db,
        user_id=str(uuid.uuid4()),
        competency_id="concept-1",
        actor={"id": "admin-1", "role": "admin"},
        write_audit=True,
    )
    assert len(out["dimensions"]) == 11
    assert len(out["configurations"]) == 6
    assert out["header"]["confidence_threshold"] == 0.65
    assert out["audit"]["metric_versions"]["fiche_statut"] == FICHE_STATUS_RULES_VERSION


def test_validate_fiche_configuration_persists_decision(monkeypatch):
    db = _FicheDB()
    cfg_id = str(uuid.uuid4())
    db.configs.append({
        "id": cfg_id,
        "user_id": "student-1",
        "config_code": "A",
        "teacher_validation": "pending",
    })
    audit_calls: list[dict] = []

    def fake_audit(*a, **k):
        audit_calls.append(k)
        return "audit-2"

    monkeypatch.setattr("fiche_service.write_audit_log", fake_audit)
    result = validate_fiche_configuration(
        db,
        cfg_id,
        {"id": "prof-1", "role": "professor"},
        "accepted",
        note=None,
    )
    assert result["ok"] is True
    assert db.configs[0]["teacher_validation"] == "accepted"
    assert audit_calls
    assert audit_calls[0]["action"] == "fiche_configuration_validated"
