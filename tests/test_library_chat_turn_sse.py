"""
Library chat SSE — turn identity must fire even with ZERO learning_events.

Regression: turn was nested inside `if learning_result:`, so explication turns
that produced no evidence row never emitted turn_id → GuidedActionCard never
mounted for the exact no_evidence → understand case it was built for.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from unittest.mock import MagicMock

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ.setdefault("ANALYTICS_PASSWORD", "test-turn-sse")


def _parse_sse(text: str) -> list[dict]:
    events = []
    for line in text.splitlines():
        if not line.startswith("data: "):
            continue
        payload = line[6:].strip()
        if payload == "[DONE]":
            events.append({"_done": True})
            continue
        try:
            events.append(json.loads(payload))
        except json.JSONDecodeError:
            pass
    return events


@pytest.fixture
def api_client():
    from fastapi.testclient import TestClient
    from server import app

    return TestClient(app)


def test_turn_sse_fires_when_no_learning_event(api_client, monkeypatch):
    """
    The broken production case: assistant turn with learning_result=None.
    Must still emit `turn` with turn_id (and concept_id from interpretation).
    Must NOT emit learning_event. Must NOT invent a learning_events row.
    """
    import server as server_mod

    session_id = "sess-turn-no-evidence"
    concept_id = "concept-fx-risk"
    turn_id = "turn-no-evidence-001"

    server_mod.sessions[session_id] = {
        "master_md": "# Risque de change\n\nLe risque de change…",
        "files": ["doc-1"],
        "chunks": [],  # force master_md path (no RAG embeddings)
        "messages": [],
        "is_library": True,
    }

    monkeypatch.setattr(
        server_mod,
        "_record_library_turn_interpretation",
        lambda *a, **k: server_mod._library_turn_bundle(
            turn_id=turn_id,
            concept_id=concept_id,
            concept_name="Risque de change",
            learning_result=None,  # ← no evidence row
        ),
    )
    monkeypatch.setattr(server_mod, "get_db", lambda: None)
    monkeypatch.setattr(server_mod, "_user_from_auth_header", lambda *_a, **_k: None)
    monkeypatch.setattr(server_mod, "_fetch_cognitive_context", lambda *a, **k: ({}, 0.0))
    monkeypatch.setattr(
        server_mod,
        "_run_v2_cognitive",
        lambda **k: (None, {"load": "normal"}),
    )
    monkeypatch.setattr(server_mod, "_cognitive_response_meta", lambda *a, **k: {"cognitive": True})
    monkeypatch.setattr(server_mod, "_cognitive_system_suffix", lambda *a, **k: "")
    monkeypatch.setattr(server_mod, "_resolve_mode_prompt", lambda *a, **k: "Tu es un tuteur.")
    monkeypatch.setattr(server_mod, "build_system_content", lambda *a, **k: "system")
    monkeypatch.setattr(server_mod, "_log_v2_cognitive", lambda *a, **k: None)
    monkeypatch.setattr(server_mod, "lib_save_student_message", lambda *a, **k: None)

    # Fake Mistral stream: one token then end
    class _Delta:
        content = "Voici l'explication."

    class _Choice:
        delta = _Delta()

    class _EventData:
        choices = [_Choice()]

    class _Event:
        data = _EventData()

    class _Stream:
        def __iter__(self):
            yield _Event()

    class _Chat:
        def stream(self, **_kwargs):
            return _Stream()

    mock_client = MagicMock()
    mock_client.chat = _Chat()
    monkeypatch.setattr(server_mod, "client", mock_client)

    res = api_client.post(
        f"/api/library/chat/{session_id}",
        json={
            "message": "Explique-moi le risque de change",
            "history": [],
            "mode": "explication",
            "enabled_sources": [],
        },
    )
    assert res.status_code == 200, res.text[:500]

    events = _parse_sse(res.text)
    learning_events = [e for e in events if "learning_event" in e]
    turns = [e["turn"] for e in events if "turn" in e]

    assert learning_events == [], (
        "Must not emit learning_event when learning_result is None "
        f"(got {learning_events})"
    )
    assert len(turns) == 1, f"Expected exactly one turn event, got {turns}"
    assert turns[0]["turn_id"] == turn_id
    assert turns[0]["concept_id"] == concept_id
    assert turns[0]["concept_name"] == "Risque de change"
    assert any(e.get("_done") for e in events)


def test_turn_sse_concept_null_when_no_match(api_client, monkeypatch):
    """Meta questions: turn still fires; concept_id stays null (no card — correct)."""
    import server as server_mod

    session_id = "sess-turn-meta"
    turn_id = "turn-meta-001"

    server_mod.sessions[session_id] = {
        "master_md": "# Cours",
        "files": [],
        "chunks": [],
        "messages": [],
        "is_library": True,
    }

    monkeypatch.setattr(
        server_mod,
        "_record_library_turn_interpretation",
        lambda *a, **k: server_mod._library_turn_bundle(
            turn_id=turn_id,
            concept_id=None,
            concept_name=None,
            learning_result=None,
        ),
    )
    monkeypatch.setattr(server_mod, "get_db", lambda: None)
    monkeypatch.setattr(server_mod, "_user_from_auth_header", lambda *_a, **_k: None)
    monkeypatch.setattr(server_mod, "_fetch_cognitive_context", lambda *a, **k: ({}, 0.0))
    monkeypatch.setattr(server_mod, "_run_v2_cognitive", lambda **k: (None, {}))
    monkeypatch.setattr(server_mod, "_cognitive_response_meta", lambda *a, **k: {})
    monkeypatch.setattr(server_mod, "_cognitive_system_suffix", lambda *a, **k: "")
    monkeypatch.setattr(server_mod, "_resolve_mode_prompt", lambda *a, **k: "prompt")
    monkeypatch.setattr(server_mod, "build_system_content", lambda *a, **k: "system")
    monkeypatch.setattr(server_mod, "_log_v2_cognitive", lambda *a, **k: None)
    monkeypatch.setattr(server_mod, "lib_save_student_message", lambda *a, **k: None)

    class _Delta:
        content = "L'examen est en juin."

    class _Choice:
        delta = _Delta()

    class _EventData:
        choices = [_Choice()]

    class _Event:
        data = _EventData()

    class _Stream:
        def __iter__(self):
            yield _Event()

    class _Chat:
        def stream(self, **_kwargs):
            return _Stream()

    mock_client = MagicMock()
    mock_client.chat = _Chat()
    monkeypatch.setattr(server_mod, "client", mock_client)

    res = api_client.post(
        f"/api/library/chat/{session_id}",
        json={
            "message": "quand est l'examen ?",
            "history": [],
            "mode": "explication",
            "enabled_sources": [],
        },
    )
    assert res.status_code == 200
    turns = [e["turn"] for e in _parse_sse(res.text) if "turn" in e]
    assert len(turns) == 1
    assert turns[0]["turn_id"] == turn_id
    assert turns[0]["concept_id"] is None
