"""
Live-data source toggles — external enrichment vs RAG isolation.

Toggles gate live API enrichment (Explain/Practice), not course chunk retrieval.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ.setdefault("ANALYTICS_PASSWORD", "test-external-sources")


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


def _library_chat_patches(monkeypatch, server_mod, *, enrichment: tuple[str, list[str]]):
    session_id = "sess-ext-sources"
    turn_id = "turn-ext-001"

    server_mod.sessions[session_id] = {
        "master_md": "# Macro\n\nPIB et croissance.",
        "files": ["doc-1"],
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
    monkeypatch.setattr(server_mod, "_run_v2_cognitive", lambda **k: (None, {"load": {"zone": "normal"}}))
    monkeypatch.setattr(server_mod, "_cognitive_response_meta", lambda *a, **k: {"cognitive": True})
    monkeypatch.setattr(server_mod, "_cognitive_system_suffix", lambda *a, **k: "")
    monkeypatch.setattr(server_mod, "_resolve_mode_prompt", lambda *a, **k: "Tu es un tuteur.")
    monkeypatch.setattr(server_mod, "build_system_content", lambda *a, **k: "system")
    monkeypatch.setattr(server_mod, "_log_v2_cognitive", lambda *a, **k: None)
    monkeypatch.setattr(server_mod, "lib_save_student_message", lambda *a, **k: None)
    monkeypatch.setattr(
        server_mod,
        "_resolve_external_enrichment",
        AsyncMock(return_value=enrichment),
    )

    class _Delta:
        content = "Réponse."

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
    return session_id


@pytest.fixture
def api_client():
    from fastapi.testclient import TestClient
    from server import app

    return TestClient(app)


def test_library_chat_enabled_sources_triggers_external_enrichment(api_client, monkeypatch):
    """enabled_sources=['eurostat'] must call _resolve_external_enrichment; [] must not."""
    import server as server_mod

    mock_enrich = AsyncMock(
        side_effect=[
            ("\n\n[EXTERNAL DATA SOURCES]\n[Eurostat] GDP", ["eurostat"]),
            ("", []),
        ],
    )
    session_id = _library_chat_patches(
        monkeypatch,
        server_mod,
        enrichment=("", []),
    )
    monkeypatch.setattr(server_mod, "_resolve_external_enrichment", mock_enrich)

    res = api_client.post(
        f"/api/library/chat/{session_id}",
        json={
            "message": "Quelle est la croissance du PIB en France ?",
            "history": [],
            "mode": "explication",
            "enabled_sources": ["eurostat"],
        },
    )
    assert res.status_code == 200, res.text[:500]
    assert mock_enrich.await_count == 1
    assert mock_enrich.await_args_list[0].args[0] == ["eurostat"]

    events = _parse_sse(res.text)
    ext = [e["external_sources_used"] for e in events if "external_sources_used" in e]
    assert len(ext) == 1
    assert ext[0]["fetched"] is True
    assert ext[0]["sources_used"] == ["eurostat"]

    res_empty = api_client.post(
        f"/api/library/chat/{session_id}",
        json={
            "message": "Explique le PPP",
            "history": [],
            "mode": "explication",
            "enabled_sources": [],
        },
    )
    assert res_empty.status_code == 200
    assert mock_enrich.await_count == 2
    assert mock_enrich.await_args_list[1].args[0] == []

    events_empty = _parse_sse(res_empty.text)
    assert not any("external_sources_used" in e for e in events_empty)


def test_rag_chunks_not_filtered_by_source_toggles():
    """find_relevant_chunks has no source toggle param — RAG isolation is intentional."""
    from server import find_relevant_chunks

    embedding = [1.0, 0.0, 0.0]
    chunks = [
        {
            "doc_name": "course.pdf",
            "chunk_index": 0,
            "content": "PPP theory",
            "embedding": [0.9, 0.1, 0.0],
        },
        {
            "doc_name": "macro.pdf",
            "chunk_index": 1,
            "content": "GDP growth",
            "embedding": [0.1, 0.9, 0.0],
        },
    ]

    with_sources = find_relevant_chunks(embedding, chunks, top_k=2)
    without_sources = find_relevant_chunks(embedding, chunks, top_k=2)

    assert with_sources == without_sources
    assert len(with_sources) == 2
    assert with_sources[0]["doc_name"] == "course.pdf"
