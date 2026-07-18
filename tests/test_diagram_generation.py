"""Student diagram API — validation, retry-on-invalid, JSON contract."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.setdefault("ANALYTICS_PASSWORD", "test-diagram-generation")


@pytest.fixture(scope="module")
def api_client():
    from fastapi.testclient import TestClient
    from server import app

    return TestClient(app)


def test_generate_diagram_retries_on_invalid_mermaid(api_client, monkeypatch):
    import server as server_mod

    calls: list[int] = []

    def fake_mistral(_messages):
        calls.append(1)
        if len(calls) == 1:
            return {
                "title": "Bad",
                "diagramType": "flowchart",
                "explanation": "E",
                "mermaidSrc": "not valid mermaid",
            }
        return {
            "title": "Cycle de trésorerie",
            "diagramType": "flowchart",
            "explanation": "Flux entre entrées et sorties.",
            "mermaidSrc": "flowchart TD\n  A[Entrées] --> B[Trésorerie]\n  B --> C[Sorties]",
        }

    monkeypatch.setattr(server_mod, "_mistral_diagram_from_messages", fake_mistral)
    monkeypatch.setattr(server_mod, "client", object())
    monkeypatch.setattr(
        server_mod,
        "get_session_with_fallback",
        lambda _sid: None,
    )

    resp = api_client.post(
        "/api/diagram/test-session",
        json={"text": "## Finance\nFlux de trésorerie", "suggestion": "Ajouter un schéma du cycle"},
    )
    assert resp.status_code == 200
    assert len(calls) == 2
    body = resp.json()
    assert body["diagramType"] == "flowchart"
    assert body["mermaidSrc"].startswith("flowchart")


def test_generate_diagram_fails_after_retry(api_client, monkeypatch):
    import server as server_mod

    def always_invalid(_messages):
        return {
            "title": "Bad",
            "diagramType": "flowchart",
            "explanation": "E",
            "mermaidSrc": "invalid syntax {{",
        }

    monkeypatch.setattr(server_mod, "_mistral_diagram_from_messages", always_invalid)
    monkeypatch.setattr(server_mod, "client", object())
    monkeypatch.setattr(server_mod, "get_session_with_fallback", lambda _sid: None)

    resp = api_client.post(
        "/api/diagram/test-session",
        json={"text": "section", "suggestion": "schéma"},
    )
    assert resp.status_code == 502
    assert "invalid Mermaid after retry" in resp.json()["detail"]


def test_add_document_block_returns_503_without_db(api_client, monkeypatch):
    import server as server_mod

    monkeypatch.setattr(server_mod, "get_db", lambda: None)

    resp = api_client.post(
        "/api/document/test-session/block",
        json={"block_type": "diagram", "content": {"title": "T", "svgData": "<svg/>"}},
    )
    assert resp.status_code == 503
    assert "not saved" in resp.json()["detail"].lower()
