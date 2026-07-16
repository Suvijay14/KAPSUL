"""
Phase 1 chat history — resumable threads.

Covers: history cap, restore message shape, concept_id passed on save,
GuidedActionCard fields present after hydrate (denormalized + join fallback).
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

os.environ.setdefault("ANALYTICS_PASSWORD", "test-chat-history-p1")


def test_cap_library_chat_history_trims_to_20_preferring_user_start():
    from server import LIBRARY_CHAT_HISTORY_CAP, _cap_library_chat_history

    assert LIBRARY_CHAT_HISTORY_CAP == 20

    history = []
    for i in range(50):
        role = "user" if i % 2 == 0 else "assistant"
        history.append({"role": role, "content": f"m{i}"})

    capped = _cap_library_chat_history(history)
    assert len(capped) <= 20
    assert capped[0]["role"] == "user"
    assert capped[-1]["content"] == "m49"
    # 100-message thread → model sees only the tail
    long = [{"role": "user" if i % 2 == 0 else "assistant", "content": f"x{i}"} for i in range(100)]
    assert len(_cap_library_chat_history(long)) <= 20


def test_cap_drops_empty_and_unknown_roles():
    from server import _cap_library_chat_history

    history = [
        {"role": "user", "content": "hi"},
        {"role": "assistant", "content": ""},
        {"role": "system", "content": "nope"},
        {"role": "assistant", "content": "ok"},
    ]
    assert _cap_library_chat_history(history) == [
        {"role": "user", "content": "hi"},
        {"role": "assistant", "content": "ok"},
    ]


def test_get_library_session_loads_messages_from_db_when_warm(api_client, monkeypatch):
    """Warm in-memory session must not return skinny {role,content} rows."""
    import server as server_mod

    session_id = "sess-restore-enriched"
    server_mod.sessions[session_id] = {
        "master_md": "# Doc",
        "files": ["doc-1"],
        "chunks": [],
        "messages": [{"role": "user", "content": "stale skinny"}],
        "is_library": True,
    }

    enriched = [
        {
            "id": "msg-1",
            "role": "user",
            "content": "Explique le FX",
            "turn_id": "t1",
            "concept_id": None,
            "created_at": "2026-01-01T00:00:00Z",
        },
        {
            "id": "msg-2",
            "role": "assistant",
            "content": "Voici…",
            "turn_id": "t1",
            "concept_id": "concept-fx",
            "created_at": "2026-01-01T00:00:01Z",
        },
    ]
    monkeypatch.setattr(
        server_mod,
        "verify_token",
        lambda token: {"id": "user-1"} if token == "tok" else None,
    )
    monkeypatch.setattr(
        server_mod,
        "lib_get_owned_student_session",
        lambda sid, uid, **k: {
            "id": sid,
            "user_id": uid,
            "document_ids": ["doc-1"],
            "display_name": "",
        },
    )
    monkeypatch.setattr(server_mod, "lib_get_student_messages", lambda sid: enriched)
    monkeypatch.setattr(
        server_mod,
        "lib_get_master_mds_for_documents",
        lambda ids: "# Doc",
    )

    res = api_client.get(
        f"/api/library/session/{session_id}",
        headers={"Authorization": "Bearer tok"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["messages"] == enriched
    assert data["messages"][1]["turn_id"] == "t1"
    assert data["messages"][1]["concept_id"] == "concept-fx"
    assert data["messages"][1]["id"] == "msg-2"

def test_lib_get_student_messages_join_fallback_fills_concept_id(monkeypatch):
    import db_library as lib

    class FakeQuery:
        def __init__(self, rows):
            self._rows = rows

        def select(self, *_a, **_k):
            return self

        def eq(self, *_a, **_k):
            return self

        def in_(self, *_a, **_k):
            return self

        def order(self, *_a, **_k):
            return self

        def execute(self):
            return MagicMock(data=self._rows)

    messages = [
        {
            "id": "m1",
            "role": "assistant",
            "content": "ans",
            "turn_id": "turn-a",
            "concept_id": None,
            "created_at": "2026-01-01T00:00:00Z",
        },
    ]
    action_rows = [
        {
            "turn_id": "turn-a",
            "concept_id": "from-action",
            "created_at": "2026-01-01T00:00:02Z",
        },
    ]

    def table(name):
        if name == "student_messages":
            return FakeQuery(messages)
        if name == "action_recommendations":
            return FakeQuery(action_rows)
        if name == "learning_events":
            return FakeQuery([])
        return FakeQuery([])

    fake_db = MagicMock()
    fake_db.table.side_effect = table
    monkeypatch.setattr(lib, "get_db", lambda: fake_db)

    out = lib.lib_get_student_messages("sess-1")
    assert out[0]["concept_id"] == "from-action"


def test_lib_save_student_message_touches_last_message_at(monkeypatch):
    import db_library as lib

    inserts = []
    updates = []

    class FakeTable:
        def __init__(self, name):
            self.name = name

        def insert(self, row):
            inserts.append((self.name, row))
            return self

        def update(self, row):
            updates.append((self.name, row))
            return self

        def eq(self, *_a, **_k):
            return self

        def execute(self):
            return MagicMock(data=[])

    fake_db = MagicMock()
    fake_db.table.side_effect = lambda name: FakeTable(name)
    monkeypatch.setattr(lib, "get_db", lambda: fake_db)

    ok = lib.lib_save_student_message(
        "sess-1",
        "assistant",
        "hello",
        turn_id="t1",
        concept_id="c1",
    )
    assert ok is True
    assert inserts[0][0] == "student_messages"
    assert inserts[0][1]["turn_id"] == "t1"
    assert inserts[0][1]["concept_id"] == "c1"
    assert any(name == "student_sessions" and "last_message_at" in row for name, row in updates)


def test_assistant_save_receives_concept_id_from_stream(api_client, monkeypatch):
    """Denormalize path: no learning_events, but interpretation concept_id is persisted."""
    import server as server_mod

    session_id = "sess-save-concept"
    concept_id = "concept-fx-risk"
    turn_id = "turn-save-001"
    saved = []

    server_mod.sessions[session_id] = {
        "master_md": "# Risque",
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
            concept_id=concept_id,
            concept_name="Risque de change",
            learning_result=None,
        ),
    )
    monkeypatch.setattr(server_mod, "get_db", lambda: None)
    monkeypatch.setattr(server_mod, "_user_from_auth_header", lambda *_a, **_k: None)
    monkeypatch.setattr(server_mod, "_fetch_cognitive_context", lambda *a, **k: ({}, 0.0))
    monkeypatch.setattr(server_mod, "_run_v2_cognitive", lambda **k: (None, {"load": "normal"}))
    monkeypatch.setattr(server_mod, "_cognitive_response_meta", lambda *a, **k: {"cognitive": True})
    monkeypatch.setattr(server_mod, "_cognitive_system_suffix", lambda *a, **k: "")
    monkeypatch.setattr(server_mod, "_resolve_mode_prompt", lambda *a, **k: "Tu es un tuteur.")
    monkeypatch.setattr(server_mod, "build_system_content", lambda *a, **k: "system")
    monkeypatch.setattr(server_mod, "_log_v2_cognitive", lambda *a, **k: None)

    def _save(sid, role, content, turn_id=None, concept_id=None):
        saved.append({
            "session_id": sid,
            "role": role,
            "content": content,
            "turn_id": turn_id,
            "concept_id": concept_id,
        })
        return True

    monkeypatch.setattr(server_mod, "lib_save_student_message", _save)

    class _Delta:
        content = "Voici."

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
            "message": "Explique",
            "history": [],
            "mode": "explication",
            "enabled_sources": [],
        },
    )
    assert res.status_code == 200
    assistant_saves = [s for s in saved if s["role"] == "assistant"]
    assert len(assistant_saves) == 1
    assert assistant_saves[0]["turn_id"] == turn_id
    assert assistant_saves[0]["concept_id"] == concept_id


@pytest.fixture
def api_client():
    from fastapi.testclient import TestClient
    from server import app

    return TestClient(app)
