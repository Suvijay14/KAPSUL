"""
Kapsul Database Layer — Supabase Persistence
=============================================
All database operations in one place.
server.py imports from here — no Supabase client code in server.py.
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Optional

from dotenv import load_dotenv
from supabase import Client, create_client

load_dotenv(".env.local")
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "")  # service key, not anon key

_client: Optional[Client] = None

_db_status: dict[str, bool | str | None] = {
    "configured": False,
    "sessions_ok": False,
    "library_ok": False,
    "library_error": None,
    "learning_events_ok": False,
    "knowledge_graph_ok": False,
    "initialized": False,
}


def get_db_status() -> dict:
    """Return cached Supabase probe results from startup init_database()."""
    return dict(_db_status)


def init_database() -> dict:
    """
    Safe idempotent setup — runs once at server startup.
    Probes key tables; skips if they already exist.
    Schema DDL lives in supabase/*.sql (IF NOT EXISTS) for manual/CI apply.
    """
    global _db_status

    configured = bool(SUPABASE_URL and SUPABASE_KEY)
    _db_status = {
        "configured": configured,
        "sessions_ok": False,
        "library_ok": False,
        "library_error": None,
        "initialized": True,
    }

    if not configured:
        print("[db] No Supabase client — skipping init")
        return get_db_status()

    db = get_db()
    if not db:
        print("[db] No Supabase client — skipping init")
        return get_db_status()

    try:
        db.table("sessions").select("id").limit(1).execute()
        _db_status["sessions_ok"] = True
    except Exception as e:
        print(f"[db] sessions table probe failed: {e}")
        print("[db] First run — apply supabase/sessions_schema.sql in Supabase SQL Editor")

    try:
        db.table("library_documents").select("id").limit(1).execute()
        _db_status["library_ok"] = True
    except Exception as e:
        _db_status["library_error"] = str(e)[:200]
        print(f"[db] library_documents probe failed: {e}")
        print("[db] Apply supabase/library_schema.sql in Supabase SQL Editor")

    try:
        db.table("learning_events").select(
            "id,user_id,course_id,activity_type,target_type,target_id,score",
        ).limit(1).execute()
        _db_status["learning_events_ok"] = True
    except Exception as e:
        _db_status["learning_events_ok"] = False
        print(f"[db] learning_events contract probe failed: {e}")
        print("[db] Apply supabase/migrations/p1_learning_events_contract.sql in Supabase SQL Editor")

    try:
        db.table("concepts").select("id,course_id,label").limit(1).execute()
        _db_status["knowledge_graph_ok"] = True
    except Exception as e:
        _db_status["knowledge_graph_ok"] = False
        print(f"[db] knowledge graph probe failed: {e}")
        print("[db] Apply supabase/migrations/p2_knowledge_graph.sql in Supabase SQL Editor")

    if _db_status["sessions_ok"] and _db_status["library_ok"]:
        print("[db] Supabase tables already exist — skipping init")
    elif _db_status["sessions_ok"]:
        print("[db] Personal session tables OK; library tables may need schema apply")

    return get_db_status()


def get_db() -> Optional[Client]:
    global _client
    if not _client and SUPABASE_URL and SUPABASE_KEY:
        _client = create_client(SUPABASE_URL, SUPABASE_KEY)
    return _client


# ─────────────────────────────────────────────────────────────────────────────
# SESSION OPERATIONS
# ─────────────────────────────────────────────────────────────────────────────

def db_create_session(session_id: str, files: list[str], user_id: Optional[str] = None) -> bool:
    """Create a new session row in Supabase."""
    db = get_db()
    if not db:
        return False
    try:
        row: dict = {"id": session_id, "files": files}
        if user_id:
            row["user_id"] = user_id
        db.table("sessions").insert(row).execute()
        return True
    except Exception as e:
        print(f"[db] create_session failed: {e}")
        return False


def db_update_session_master_md(session_id: str, master_md: str,
                                 char_count: int, files: list[str]) -> bool:
    """Update master_md and file list after upload/add-files."""
    db = get_db()
    if not db:
        return False
    try:
        db.table("sessions").update({
            "master_md":  master_md,
            "char_count": char_count,
            "files":      files,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", session_id).execute()
        return True
    except Exception as e:
        print(f"[db] update_session_master_md failed: {e}")
        return False


def db_save_knowledge_map(session_id: str, knowledge_map: dict) -> bool:
    """Persist generated knowledge graph on a personal upload session."""
    db = get_db()
    if not db:
        return False
    try:
        db.table("sessions").update({
            "knowledge_map": knowledge_map,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", session_id).execute()
        return True
    except Exception as e:
        print(f"[db] save_knowledge_map failed: {e}")
        return False


def db_get_session(session_id: str) -> Optional[dict]:
    """
    Load a full session from Supabase including chunks and messages.
    Returns a dict in the same format as the in-memory sessions dict,
    or None if not found.
    """
    db = get_db()
    if not db:
        return None
    try:
        # Get session row
        res = db.table("sessions").select("*").eq("id", session_id).single().execute()
        if not res.data:
            return None
        row = res.data

        # Get chunks (with embeddings)
        chunks_res = db.table("chunks").select("*").eq("session_id", session_id).execute()
        chunks = []
        for c in (chunks_res.data or []):
            # Convert embedding from list/string back to list[float]
            emb = c.get("embedding")
            if isinstance(emb, str):
                import json
                emb = json.loads(emb)
            chunks.append({
                "chunk_id":    f"{session_id}__{c['doc_name']}__{c['chunk_index']}",
                "session_id":  session_id,
                "doc_name":    c["doc_name"],
                "chunk_index": c["chunk_index"],
                "content":     c["content"],
                "word_start":  c.get("word_start", 0),
                "word_end":    c.get("word_end", 0),
                "embedding":   emb,
            })

        # Get messages (with stable ids for React keys)
        msgs_res = db.table("messages").select("id,role,content").eq("session_id", session_id)\
                     .order("created_at").execute()
        messages = [
            {
                "id":      str(m["id"]),
                "role":    m["role"],
                "content": m["content"],
            }
            for m in (msgs_res.data or [])
            if m.get("role") in ("user", "assistant") and m.get("content")
        ]

        knowledge_map = row.get("knowledge_map")
        if isinstance(knowledge_map, str):
            import json as _json
            try:
                knowledge_map = _json.loads(knowledge_map)
            except Exception:
                knowledge_map = None

        result = {
            "master_md":     row.get("master_md", ""),
            "files":         row.get("files", []),
            "char_count":    row.get("char_count", 0),
            "blocked_count": row.get("blocked_count", 0),
            "user_id":       row.get("user_id"),
            "chunks":        chunks,
            "messages":      messages,
        }
        if knowledge_map:
            result["knowledge_map"] = knowledge_map
        return result
    except Exception as e:
        print(f"[db] get_session failed: {e}")
        return None


def db_increment_blocked(session_id: str) -> None:
    """Increment the blocked message counter."""
    db = get_db()
    if not db:
        return
    try:
        db.rpc("increment_blocked", {"sid": session_id}).execute()
    except Exception:
        pass  # non-critical


# ─────────────────────────────────────────────────────────────────────────────
# CHUNK OPERATIONS
# ─────────────────────────────────────────────────────────────────────────────

def db_save_chunks(chunks: list[dict]) -> bool:
    """
    Upsert embedded chunks to Supabase.
    Skips chunks with no embedding.
    Batches in groups of 50 to avoid payload limits.
    """
    db = get_db()
    if not db or not chunks:
        return False

    rows = []
    for c in chunks:
        if c.get("embedding") is None:
            continue
        rows.append({
            "session_id":  c["session_id"],
            "doc_name":    c["doc_name"],
            "chunk_index": c["chunk_index"],
            "content":     c["content"],
            "word_start":  c.get("word_start", 0),
            "word_end":    c.get("word_end", 0),
            "embedding":   c["embedding"],
        })

    if not rows:
        return False

    # Batch insert
    batch_size = 50
    try:
        for i in range(0, len(rows), batch_size):
            batch = rows[i:i + batch_size]
            db.table("chunks").insert(batch).execute()
        print(f"[db] Saved {len(rows)} chunks to Supabase")
        return True
    except Exception as e:
        print(f"[db] save_chunks failed: {e}")
        return False


def db_delete_chunks_for_session(session_id: str) -> None:
    """Delete all chunks for a session (used before re-embedding on add-files)."""
    db = get_db()
    if not db:
        return
    try:
        db.table("chunks").delete().eq("session_id", session_id).execute()
    except Exception as e:
        print(f"[db] delete_chunks failed: {e}")


# ─────────────────────────────────────────────────────────────────────────────
# MESSAGE OPERATIONS
# ─────────────────────────────────────────────────────────────────────────────

def db_save_message(
    session_id: str, role: str, content: str, user_id: Optional[str] = None,
) -> bool:
    """Append a single message to the messages table."""
    db = get_db()
    if not db:
        return False
    try:
        row: dict = {
            "session_id": session_id,
            "role":       role,
            "content":    content,
        }
        if user_id:
            row["user_id"] = user_id
        db.table("messages").insert(row).execute()
        return True
    except Exception as e:
        print(f"[db] save_message failed: {e}")
        return False


def db_get_messages(session_id: str) -> list[dict]:
    """Get all messages for a session ordered by time."""
    db = get_db()
    if not db:
        return []
    try:
        res = db.table("messages").select("id,role,content").eq("session_id", session_id)\
                .order("created_at").execute()
        return [
            {
                "id":      str(m["id"]),
                "role":    m["role"],
                "content": m["content"],
            }
            for m in (res.data or [])
            if m.get("role") in ("user", "assistant") and m.get("content")
        ]
    except Exception as e:
        print(f"[db] get_messages failed: {e}")
        return []


def db_sync_session_messages(
    session_id: str, messages: list[dict], user_id: Optional[str] = None,
) -> bool:
    """Replace all messages for a session (bulk sync from client)."""
    db = get_db()
    if not db:
        return False
    try:
        db.table("messages").delete().eq("session_id", session_id).execute()
        rows = []
        for m in messages:
            if m.get("role") not in ("user", "assistant") or not m.get("content"):
                continue
            row: dict = {
                "session_id": session_id,
                "role":       m["role"],
                "content":    m["content"],
            }
            if user_id:
                row["user_id"] = user_id
            rows.append(row)
        if rows:
            db.table("messages").insert(rows).execute()
        return True
    except Exception as e:
        print(f"[db] sync_session_messages failed: {e}")
        return False


def db_set_session_user_id(session_id: str, user_id: str) -> bool:
    """Attach a user to an existing session row."""
    db = get_db()
    if not db or not user_id:
        return False
    try:
        db.table("sessions").update({
            "user_id":    user_id,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", session_id).execute()
        return True
    except Exception as e:
        print(f"[db] set_session_user_id failed: {e}")
        return False


def db_get_user_sessions(user_id: str, limit: int = 20) -> list[dict]:
    """List recent chat sessions for a user."""
    db = get_db()
    if not db:
        return []
    try:
        res = db.table("sessions").select(
            "id,files,created_at,updated_at,char_count",
        ).eq("user_id", user_id).order("updated_at", desc=True).limit(limit).execute()
        out = []
        for row in (res.data or []):
            files = row.get("files") or []
            out.append({
                "session_id":  row["id"],
                "created_at":  row.get("created_at"),
                "updated_at":  row.get("updated_at"),
                "file_count":  len(files) if isinstance(files, list) else 0,
                "files":       files,
            })
        return out
    except Exception as e:
        print(f"[db] get_user_sessions failed: {e}")
        return []


# ─────────────────────────────────────────────────────────────────────────────
# DOCUMENT OPERATIONS
# ─────────────────────────────────────────────────────────────────────────────

def db_save_document(session_id: str, filename: str, file_size: int) -> bool:
    """Record an uploaded document."""
    db = get_db()
    if not db:
        return False
    try:
        db.table("documents").insert({
            "session_id": session_id,
            "filename":   filename,
            "file_size":  file_size,
        }).execute()
        return True
    except Exception as e:
        print(f"[db] save_document failed: {e}")
        return False
