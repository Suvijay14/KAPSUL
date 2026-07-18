#!/usr/bin/env python3
"""Part A — verify library session re-warm for practice context resolution."""
from __future__ import annotations

import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

# Minimal env before server import
import os

os.environ.setdefault("MISTRAL_API_KEY", "test-key-for-import")

# Stub heavy optional deps if missing
for mod in ("supabase", "stripe"):
    if mod not in sys.modules:
        try:
            __import__(mod)
        except ImportError:
            sys.modules[mod] = MagicMock()


def main() -> int:
    import server

    sid = "lib-session-test-001"
    server.sessions.clear()

    lib_row = {
        "document_ids": ["doc-ppp-1"],
        "knowledge_map": None,
    }
    fake_master = "# Finance Internationale\n\nPPP et parité des taux d'intérêt."
    fake_chunks = [{"content": "PPP chunk", "embedding": [0.1, 0.2], "doc_name": "ppp.pptx", "chunk_index": 0}]

    with patch.object(server, "lib_get_student_session", return_value=lib_row), patch.object(
        server, "lib_get_master_mds_for_documents", return_value=fake_master
    ), patch.object(server, "lib_get_chunks_for_documents", return_value=fake_chunks), patch.object(
        server, "lib_get_student_messages", return_value=[]
    ), patch.object(server, "db_get_session", return_value=None):
        session, db_row = server._resolve_chat_session(sid)

    assert session is not None, "expected session from cold library row"
    assert db_row is lib_row
    assert session.get("master_md") == fake_master
    assert session.get("is_library") is True
    assert len(session.get("chunks") or []) == 1
    assert sid in server.sessions

    ctx = server._socratic_course_context(sid, session=session)
    assert "PPP" in ctx or "Finance" in ctx, f"context missing course text: {ctx!r}"

    # Simulate cold memory: drop cache, re-resolve from lib row
    server.sessions.clear()
    with patch.object(server, "lib_get_student_session", return_value=lib_row), patch.object(
        server, "lib_get_master_mds_for_documents", return_value=fake_master
    ), patch.object(server, "lib_get_chunks_for_documents", return_value=fake_chunks), patch.object(
        server, "lib_get_student_messages", return_value=[]
    ), patch.object(server, "db_get_session", return_value=None):
        session2, _ = server._resolve_chat_session(sid)

    assert session2 is not None
    assert session2.get("master_md") == fake_master

    practice_ctx = server._practice_context_block(session2, "Entraîne-moi sur PPP")
    assert "PPP" in practice_ctx or "Finance" in practice_ctx

    # Part B — concept-scoped RAG injects evidence pack
    mock_embed = MagicMock()
    mock_embed.data = [MagicMock(embedding=[1.0, 0.0])]
    with patch.object(server, "client", MagicMock(embeddings=MagicMock(create=MagicMock(return_value=mock_embed)))), patch.object(
        server, "find_relevant_chunks", return_value=fake_chunks
    ) as fr, patch.object(server, "build_evidence_pack", return_value="SOURCES:\n(1) doc=ppp.pptx chunk=0") as bep:
        rag_ctx = server._practice_context_block(
            session2,
            "Entraîne-moi sur PPP",
            concept_id="concept-ppp",
            course_id="finance-internationale",
        )
    fr.assert_called_once()
    bep.assert_called_once()
    assert "CONCEPT CIBLÉ" in rag_ctx
    assert "extraits RAG" in rag_ctx

    print("OK: _resolve_chat_session re-warms library sessions for practice context")
    print("OK: _practice_context_block uses RAG when concept_id is set")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
