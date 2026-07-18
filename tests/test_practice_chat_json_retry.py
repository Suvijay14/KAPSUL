"""Practice chat — retry when Mistral truncates JSON at max_tokens."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.setdefault("ANALYTICS_PASSWORD", "test-practice-chat-json-retry")


def _valid_practice_payload() -> dict:
    return {
        "exerciseNumber": 1,
        "totalExercises": 3,
        "difficulty": "facile",
        "context": "La balance des paiements enregistre les flux.",
        "questions": ["Q1", "Q2", "Q3"],
        "hint": "Pense aux comptes courants.",
        "correction": ["C1", "C2", "C3"],
    }


class _FakeChoice:
    def __init__(self, content: str, finish_reason: str):
        self.message = type("Msg", (), {"content": content})()
        self.finish_reason = finish_reason


class _FakeResponse:
    def __init__(self, content: str, finish_reason: str):
        self.choices = [_FakeChoice(content, finish_reason)]


class _FakeChat:
    def __init__(self, responses):
        self._responses = responses
        self.calls: list[dict] = []

    def complete(self, **kwargs):
        self.calls.append(kwargs)
        content, finish_reason = self._responses[len(self.calls) - 1]
        return _FakeResponse(content, finish_reason)


class _FakeClient:
    def __init__(self, responses):
        self.chat = _FakeChat(responses)


@pytest.fixture(scope="module")
def api_client():
    from fastapi.testclient import TestClient
    from server import app

    return TestClient(app)


def test_practice_chat_retries_on_length_truncation(api_client, monkeypatch):
    import server as server_mod

    valid_json = json.dumps(_valid_practice_payload(), ensure_ascii=False)
    fake = _FakeClient([
        ('{"correction": ["truncated mid-string', "length"),
        (valid_json, "stop"),
    ])
    monkeypatch.setattr(server_mod, "client", fake)
    monkeypatch.setattr(
        server_mod,
        "_resolve_chat_session",
        lambda _sid: ({"master_md": "Balance des paiements"}, None),
    )

    resp = api_client.post(
        "/api/practice/test-session",
        json={"message": "Balance des paiements", "difficulty": "facile"},
    )
    assert resp.status_code == 200, resp.text
    assert len(fake.chat.calls) == 2
    assert fake.chat.calls[0]["max_tokens"] == server_mod.PRACTICE_MAX_TOKENS
    retry_messages = fake.chat.calls[1]["messages"]
    assert retry_messages[-1]["role"] == "user"
    assert "concis" in retry_messages[-1]["content"].lower()
    body = resp.json()
    assert body["exerciseNumber"] == 1
    assert len(body["correction"]) == 3


def test_practice_chat_502_only_after_retry_also_fails(api_client, monkeypatch):
    import server as server_mod

    truncated = '{"correction": ["still truncated'
    fake = _FakeClient([
        (truncated, "length"),
        (truncated, "length"),
    ])
    monkeypatch.setattr(server_mod, "client", fake)
    monkeypatch.setattr(
        server_mod,
        "_resolve_chat_session",
        lambda _sid: ({"master_md": "Cours"}, None),
    )

    resp = api_client.post(
        "/api/practice/test-session",
        json={"message": "Concept", "difficulty": "moyen"},
    )
    assert resp.status_code == 502
    assert len(fake.chat.calls) == 2
    detail = resp.json().get("detail", "")
    assert "practice_chat" in detail
