#!/usr/bin/env python3
"""Live verification for Graph 4: real telemetry + cognitive suffix steering."""
from __future__ import annotations

import json
import os
import sys
import time
import uuid
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

import httpx

from auth import register_user
from cognitive_engine import get_cognitive_decision
from db import get_db
from db_library import lib_create_student_session, lib_get_indexed_documents
from server import _cognitive_system_suffix, build_system_content, STUDENT_MODE_PROMPTS

API = os.getenv("COLD_TEST_API", "http://127.0.0.1:8000")


def j(x):
    return json.dumps(x, indent=2, default=str, ensure_ascii=False)


def stream_chat(token, sid, message, history, **extra):
    payload = {"message": message, "mode": "explication", "history": history, **extra}
    res = httpx.post(
        f"{API}/api/library/chat/{sid}",
        json=payload,
        headers={"Authorization": f"Bearer {token}"},
        timeout=180,
    )
    tokens = []
    cognitive = None
    for line in res.text.split("\n"):
        if not line.startswith("data: "):
            continue
        data = line[6:].strip()
        if data == "[DONE]":
            break
        try:
            parsed = json.loads(data)
        except Exception:
            continue
        if parsed.get("token"):
            tokens.append(parsed["token"])
        if parsed.get("cognitive"):
            cognitive = parsed
    return res.status_code, "".join(tokens), cognitive, payload


def main() -> int:
    db = get_db()
    if not db:
        print("FATAL: Supabase not configured")
        return 1

    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    email = f"graph4-{tag}@kapsul.test"
    password = "Graph4Test2026!"
    reg = register_user(email, password, f"Graph4 {tag}", "SKEMA Test")
    uid = reg["user_id"]
    token = reg["token"]
    print(f"=== TEST USER uid={uid} email={email} ===")

    docs = lib_get_indexed_documents()
    doc_ids = [d["id"] for d in (docs or [])[:1]]
    if not doc_ids:
        print("FATAL: no indexed library documents")
        return 1
    sid = f"graph4-{uuid.uuid4().hex[:8]}"
    lib_create_student_session(sid, doc_ids, user_id=uid)
    print(f"session={sid} docs={doc_ids}")

    history = []
    question = "Qu'est-ce que la balance des paiements ?"

    # Turn 1: no response_time_ms (cold / first turn)
    print("\n=== TURN 1 (no response_time_ms) ===")
    code1, ans1, cog1, p1 = stream_chat(token, sid, question, history)
    print(f"HTTP {code1} | response_time_ms in payload: {p1.get('response_time_ms', 'ABSENT')}")
    print(f"Answer length: {len(ans1)} chars")
    history.extend([
        {"role": "user", "content": question},
        {"role": "assistant", "content": ans1},
    ])
    time.sleep(2)

    # Turn 2: fast response (2s)
    print("\n=== TURN 2 (fast: 2000ms) ===")
    code2, ans2, cog2, p2 = stream_chat(
        token, sid, "Peux-tu donner un exemple concret ?", history,
        response_time_ms=2000, session_duration_s=30,
    )
    print(f"HTTP {code2} | response_time_ms={p2.get('response_time_ms')}")
    print(f"Answer length: {len(ans2)} chars")
    history.extend([
        {"role": "user", "content": "Peux-tu donner un exemple concret ?"},
        {"role": "assistant", "content": ans2},
    ])
    time.sleep(2)

    # Turn 3: slow response (60s)
    print("\n=== TURN 3 (slow: 60000ms) ===")
    code3, ans3, cog3, p3 = stream_chat(
        token, sid, "Et la partie courante du compte ?", history,
        response_time_ms=60000, session_duration_s=95,
    )
    print(f"HTTP {code3} | response_time_ms={p3.get('response_time_ms')}")
    print(f"Answer length: {len(ans3)} chars")
    history.extend([
        {"role": "user", "content": "Et la partie courante du compte ?"},
        {"role": "assistant", "content": ans3},
    ])
    time.sleep(2)

    # Turn 4: fast again (3s)
    print("\n=== TURN 4 (fast: 3000ms) ===")
    code4, ans4, cog4, p4 = stream_chat(
        token, sid, "Merci, c'est clair.", history,
        response_time_ms=3000, session_duration_s=100,
    )
    print(f"HTTP {code4} | response_time_ms={p4.get('response_time_ms')}")

    # Query cognitive_load_log rows
    print("\n=== cognitive_load_log ROWS ===")
    rows = (
        db.table("cognitive_load_log")
        .select(
            "response_time_ms,total_load_score,load_zone,error_count,retry_count,session_duration_s,created_at"
        )
        .eq("session_id", sid)
        .order("created_at")
        .execute()
        .data
    )
    print(j(rows))

    null_turn = [r for r in rows if r.get("response_time_ms") is None]
    print(f"\nNULL response_time_ms rows: {len(null_turn)}")
    rts = [r["response_time_ms"] for r in rows if r.get("response_time_ms") is not None]
    print(f"Non-null response_time_ms values: {rts}")
    scores = [r["total_load_score"] for r in rows]
    print(f"total_load_score values: {scores}")

    # High-load vs normal-load comparison (same question)
    print("\n=== HIGH-LOAD vs NORMAL-LOAD TUTOR COMPARISON ===")
    sid2 = f"graph4-hi-{uuid.uuid4().hex[:8]}"
    lib_create_student_session(sid2, doc_ids, user_id=uid)
    q_compare = "Explique-moi la balance des paiements en détail."

    _, ans_normal, _, _ = stream_chat(
        token, sid2, q_compare, [],
        response_time_ms=8000, session_duration_s=10,
    )
    history2 = [
        {"role": "user", "content": q_compare},
        {"role": "assistant", "content": ans_normal},
    ]
    _, ans_high, cog_high, _ = stream_chat(
        token, sid2, "Explique-moi la balance des paiements en détail.", history2,
        response_time_ms=150000, session_duration_s=200,
    )
    print(f"Normal-load answer ({len(ans_normal)} chars):\n{ans_normal[:800]}\n...")
    print(f"\nHigh-load answer ({len(ans_high)} chars):\n{ans_high[:800]}\n...")
    if cog_high:
        print(f"High-load cognitive meta: {j(cog_high.get('cognitive', {}))}")

    overload_phrases = [
        "surchargé", "overloaded", "tu sembles", "you seem", "puisque tu",
        "since you're", "difficulté", "struggling", "confus",
    ]
    found = [p for p in overload_phrases if p.lower() in ans_high.lower()]
    print(f"Diagnostic phrases in high-load response: {found or 'NONE (good)'}")

    # Cold user system prompt (no suffix)
    print("\n=== COLD USER SYSTEM PROMPT (no suffix) ===")
    cold_result = get_cognitive_decision(
        response_time_ms=None,
        message_length=len(question),
        error_count=None,
        retry_count=None,
        messages_in_session=0,
        session_duration_s=5,
        concept_difficulty=0.5,
        mode_switches=0,
        session_scores=[],
        current_mastery=0.5,
        abandoned=False,
        rage_clicks=0,
        copy_paste_detected=False,
        quality_scores=[],
        current_mode="explication",
        session_count=1,
    )
    suffix = _cognitive_system_suffix(cold_result, 0, has_telemetry=False)
    base = build_system_content(STUDENT_MODE_PROMPTS["explication"], "SOURCES:\n(test)", "")
    assembled = base + suffix
    print(f"Suffix length: {len(suffix)} (expect 0)")
    print(f"'INSTRUCTION PÉDAGOGIQUE' in assembled: {'INSTRUCTION PÉDAGOGIQUE' in assembled}")
    print(f"Last 200 chars of assembled prompt:\n{assembled[-200:]}")

    ok = (
        len(rows) >= 4
        and len(null_turn) >= 1
        and len(set(rts)) >= 2
        and 10000 not in rts
        and len(set(scores)) >= 2
        and len(suffix) == 0
    )
    print(f"\n=== OVERALL: {'PASS' if ok else 'FAIL'} ===")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
