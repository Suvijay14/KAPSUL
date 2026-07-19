"""Embedded exercise — normalization and post-explanation generation helpers."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from server import _normalize_embedded_exercise, _retry_concept_from_answer


def test_normalize_embedded_exercise_skip():
    assert _normalize_embedded_exercise({"skip": True}) is None


def test_normalize_embedded_exercise_valid():
    raw = {
        "exerciseNumber": 1,
        "totalExercises": 1,
        "difficulty": "moyen",
        "context": "Pays A exporte 100 M€ de biens.",
        "questions": ["Calcule le solde du compte courant."],
        "hint": "Additionne exportations et importations.",
        "correction": ["Solde = exports - imports = ..."],
    }
    out = _normalize_embedded_exercise(raw)
    assert out is not None
    assert out["difficulty"] == "moyen"
    assert len(out["questions"]) == 1
    assert out["correction"][0].startswith("Solde")


def test_normalize_embedded_exercise_missing_rubric():
    assert _normalize_embedded_exercise({
        "context": "Only context",
        "questions": [],
        "correction": [],
    }) is None


def test_retry_concept_from_answer_short_circuit():
    cid, name, conf = _retry_concept_from_answer(None, "short", [{"id": "c1", "label": "BOP"}])
    assert cid is None
    assert conf == "low"


def test_retry_concept_from_answer_delegates(monkeypatch):
    def fake_match(_client, text, concepts, history=None):
        assert "balance des paiements" in text.lower()
        return (["c-bop"], "high")

    import server as server_mod
    monkeypatch.setattr(server_mod, "match_concepts", fake_match)
    cid, name, conf = _retry_concept_from_answer(
        object(),
        "La balance des paiements mesure les flux… " * 20,
        [{"id": "c-bop", "label": "Balance des paiements"}],
    )
    assert cid == "c-bop"
    assert name == "Balance des paiements"
    assert conf == "high"
