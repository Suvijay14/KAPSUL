#!/usr/bin/env python3
"""Live verification: weakness decoupled from mastery gate on library chat turns."""
from __future__ import annotations

import json
import os
import sys
import uuid
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

import httpx

from auth import register_user
from db import get_db
from db_library import lib_create_student_session, lib_get_indexed_documents
from weakness_engine import compute_gap_type, compute_weakness_band, fetch_course_weakness_display

API = os.getenv("COLD_TEST_API", "http://127.0.0.1:8000")
COURSE = "finance-internationale"
BOP_CONCEPT = "5202e746-fc3a-47ec-9aeb-5168841fe169"
RISQUE_CONCEPT = "2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79"


def j(x):
    return json.dumps(x, indent=2, default=str)


def chat(token, sid, message, mode="explication", history=None):
    res = httpx.post(
        f"{API}/api/library/chat/{sid}",
        json={"message": message, "mode": mode, "history": history or []},
        headers={"Authorization": f"Bearer {token}"},
        timeout=180,
    )
    learning_ev = None
    for line in res.text.split("\n"):
        if line.startswith("data: ") and "learning_event" in line:
            try:
                d = json.loads(line[6:])
                learning_ev = d.get("learning_event")
            except Exception:
                pass
    return res.status_code, learning_ev


def main() -> int:
    db = get_db()
    if not db:
        print("FATAL: Supabase not configured")
        return 1

    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    email = f"weakness-fix-{tag}@kapsul.test"
    password = "WeakFix2026!"
    reg = register_user(email, password, f"Weakness Fix {tag}", "SKEMA Test")
    uid = reg["user_id"]
    token = reg["token"]
    print("=== COLD USER ===")
    print(f"email={email} uid={uid}")

    docs = lib_get_indexed_documents()
    doc_ids = [d["id"] for d in (docs or [])[:1]]
    sid = f"weak-fix-{uuid.uuid4().hex[:8]}"
    lib_create_student_session(sid, doc_ids, user_id=uid)
    print(f"session={sid} docs={doc_ids}")

    null_concept_turns = 0

    msg1 = "je ne comprends vraiment pas pourquoi la balance des paiements s'équilibre"
    print("\n=== V1 confused explication ===")
    code1, ev1 = chat(token, sid, msg1, mode="explication")
    print(f"HTTP {code1}")
    print("learning_event:", j(ev1) if ev1 else "none")
    if ev1 and not ev1.get("concept_id"):
        null_concept_turns += 1

    le1 = (
        db.table("learning_events")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
        .data
    )
    cm_before = (
        db.table("concept_mastery")
        .select("*")
        .eq("user_id", uid)
        .eq("concept_id", BOP_CONCEPT)
        .execute()
        .data
    )
    wts1 = (
        db.table("weakness_turn_signals")
        .select("*")
        .eq("student_id", uid)
        .execute()
        .data
    )
    we1 = (
        db.table("concept_weakness_evidence")
        .select("*")
        .eq("student_id", uid)
        .execute()
        .data
    )
    print("learning_events row:", j(le1))
    print("concept_mastery rows:", j(cm_before))
    print("weakness_turn_signals:", j(wts1))
    print("concept_weakness_evidence:", j(we1))

    msg2 = "qu'est-ce que le risque de change ?"
    print("\n=== V2 plain curiosity ===")
    code2, ev2 = chat(token, sid, msg2, mode="explication")
    print(f"HTTP {code2}")
    print("learning_event:", j(ev2) if ev2 else "none")
    if ev2 and not ev2.get("concept_id"):
        null_concept_turns += 1
    wts_before = len(wts1 or [])
    wts2 = (
        db.table("weakness_turn_signals")
        .select("*")
        .eq("student_id", uid)
        .execute()
        .data
    )
    print("weakness_turn_signals after curiosity:", j(wts2))
    print(f"new signals from curiosity turn: {len(wts2 or []) - wts_before}")

    print("\n=== V3 building chat-only weakness ===")
    confused_msgs = [
        "je ne comprends vraiment pas le risque de change, ça me dépasse complètement",
        "attends je suis perdu sur le risque de change, pourquoi la devise bouge comme ça ?",
        "franchement je n'arrive pas à comprendre le risque de change du tout",
    ]
    history = []
    for i, m in enumerate(confused_msgs):
        code, ev = chat(token, sid, m, mode="explication", history=history)
        print(
            f"  msg{i+1} HTTP {code} "
            f"clf={ev.get('classification') if ev else None} "
            f"concept={ev.get('concept_id') if ev else None}"
        )
        if ev and not ev.get("concept_id"):
            null_concept_turns += 1
        history.extend([
            {"role": "user", "content": m},
            {"role": "assistant", "content": "Réponse tutor."},
        ])

    we_all = (
        db.table("concept_weakness_evidence")
        .select("*")
        .eq("student_id", uid)
        .execute()
        .data
    )
    wts_all = (
        db.table("weakness_turn_signals")
        .select("*")
        .eq("student_id", uid)
        .execute()
        .data
    )
    print("all weakness_turn_signals:", j(wts_all))
    print("all concept_weakness_evidence:", j(we_all))

    chat_only_rows = []
    for row in (we_all or []):
        ev = row.get("evidence") or []
        n_fails = sum(1 for i in ev if (i or {}).get("type") == "failed_check")
        if n_fails == 0 and float(row.get("weakness_score") or 0) > 0:
            band = compute_weakness_band(float(row.get("weakness_score") or 0), n_fails)
            gap = compute_gap_type(n_fails)
            chat_only_rows.append({
                "concept_id": row.get("concept_id"),
                "score": row.get("weakness_score"),
                "band": band,
                "gap_type": gap,
                "evidence": ev,
                "n_fails": n_fails,
            })
    print("chat-only rows:", j(chat_only_rows))

    hub = fetch_course_weakness_display(db, uid, COURSE, lang="fr")
    print("hub weakness display:", j(hub))

    print("\n=== V4 verification wrong answer ===")
    m_before = None
    mr = (
        db.table("concept_mastery")
        .select("*")
        .eq("user_id", uid)
        .eq("concept_id", RISQUE_CONCEPT)
        .execute()
        .data
    )
    if mr:
        m_before = float(mr[0]["mastery_score"])
        print("mastery before:", m_before)
    else:
        print("mastery before: no row")

    msg4 = (
        "En mode vérification : qu'est-ce que le risque de change ? "
        "Je pense que c'est uniquement lié aux taux d'intérêt, pas aux devises."
    )
    code4, ev4 = chat(token, sid, msg4, mode="verification")
    print(
        f"HTTP {code4} clf={ev4.get('classification') if ev4 else None} "
        f"mastery_pct={ev4.get('new_mastery_pct') if ev4 else None}"
    )
    mr2 = (
        db.table("concept_mastery")
        .select("*")
        .eq("user_id", uid)
        .eq("concept_id", RISQUE_CONCEPT)
        .execute()
        .data
    )
    if mr2:
        m_after = float(mr2[0]["mastery_score"])
        print("mastery after:", m_after)
        if m_before is not None:
            print(f"DELTA: {m_after - m_before:+.4f}")
        else:
            print("NEW mastery row created")
    we_after = (
        db.table("concept_weakness_evidence")
        .select("*")
        .eq("student_id", uid)
        .eq("concept_id", RISQUE_CONCEPT)
        .execute()
        .data
    )
    print("weakness after verification:", j(we_after))

    print("\n=== V5 band rule whole table ===")
    all_we = db.table("concept_weakness_evidence").select("*").execute().data
    violations = []
    for row in (all_we or []):
        ev = row.get("evidence") or []
        n_fails = sum(1 for i in ev if (i or {}).get("type") == "failed_check")
        band = compute_weakness_band(float(row.get("weakness_score") or 0), n_fails)
        if n_fails == 0 and band not in ("none", "low"):
            violations.append({
                "concept_id": row.get("concept_id"),
                "band": band,
                "score": row.get("weakness_score"),
            })
    print(f"total weakness rows: {len(all_we or [])}")
    print(f"violations (0 fails, band>low): {len(violations)}")
    if violations:
        print(j(violations))

    print(f"\nnull concept turns this session: {null_concept_turns}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
