#!/usr/bin/env python3
"""
Phase 1 weakness detection verification — live Supabase.

Run: python3 scripts/verify_weakness_phase1.py

Tests:
  1. Demo student — Risque de change weakness from real failed checks + evidence
  2. Curious student — many questions, ONE session → at most one return, not weak
  3. Cross-session — 3 sessions → low-confidence signal under 0.75 cap
  4. turn_id links learning_events ↔ student_messages
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import uuid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from auth import login_user, register_user
from db import get_db
from db_library import lib_create_student_session, lib_save_student_message
from learning_engine import record_interpreted_learning_event
from weakness_engine import (
    WEAKNESS_CHAT_ONLY_CAP,
    WEAKNESS_FLAG_THRESHOLD,
    WEAKNESS_RETURN_SESSION_THRESHOLD,
    fetch_weakness_evidence,
    update_concept_weakness_evidence,
)

COURSE_ID = os.getenv("P2_COURSE_ID", "finance-internationale")
TARGET_CONCEPT_ID = os.getenv(
    "DAY6_TARGET_CONCEPT_ID",
    "2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79",
)
TARGET_CONCEPT_LABEL = os.getenv("DAY6_TARGET_CONCEPT_LABEL", "Risque de change")
DEMO_EMAIL = os.getenv("DEMO_MONDAY_EMAIL", "monday-demo@kapsul.local")
DEMO_PASSWORD = os.getenv("DEMO_MONDAY_PASSWORD", "monday-demo-2026")


def _print_block(title: str, data) -> None:
    print(f"\n=== {title} ===")
    print(json.dumps(data, indent=2, default=str))


def _ensure_demo_user(db) -> str | None:
    result = login_user(DEMO_EMAIL, DEMO_PASSWORD)
    if result.get("success"):
        return result["user_id"]
    return None


def _create_ephemeral_user(db) -> str:
    tag = uuid.uuid4().hex[:8]
    email = f"weakness-p1-{tag}@verify.kapsul.local"
    result = register_user(email, "verify-pass-p1", f"Verify P1 {tag}")
    if not result.get("success"):
        raise RuntimeError(result.get("error"))
    return result["user_id"]


def _cleanup_user(db, user_id: str) -> None:
    for table, col in (
        ("concept_weakness_evidence", "student_id"),
        ("learning_events", "user_id"),
        ("concept_mastery", "user_id"),
        ("concept_mastery", "student_id"),
    ):
        try:
            db.table(table).delete().eq(col, user_id).execute()
        except Exception:
            pass


def _emit_turn(
    db,
    user_id: str,
    session_id: str,
    *,
    concept_id: str,
    classification: str,
    tutor_mode: str,
    correct: bool | None = None,
) -> dict:
    turn_id = str(uuid.uuid4())
    payload = {
        "user_id": user_id,
        "session_id": session_id,
        "course_id": COURSE_ID,
        "concept_id": concept_id,
        "concept_name": TARGET_CONCEPT_LABEL,
        "classification": classification,
        "tutor_mode": tutor_mode,
        "activity_type": tutor_mode,
        "graph_source": "p2",
        "turn_id": turn_id,
    }
    if correct is not None:
        payload["correct"] = correct
    return record_interpreted_learning_event(db, payload)


def test1_demo_student(db) -> tuple[bool, str]:
    user_id = _ensure_demo_user(db)
    if not user_id:
        return False, "Demo student not found — run scripts/demo_sequence_monday.py first"

    row = fetch_weakness_evidence(db, user_id, TARGET_CONCEPT_ID, COURSE_ID)
    if not row:
        # Recompute from existing events
        update_concept_weakness_evidence(db, user_id, TARGET_CONCEPT_ID, COURSE_ID)
        row = fetch_weakness_evidence(db, user_id, TARGET_CONCEPT_ID, COURSE_ID)

    if not row:
        return False, "No concept_weakness_evidence row for demo student / Risque de change"

    score = float(row.get("weakness_score") or 0)
    evidence = row.get("evidence") or []
    failed_items = [e for e in evidence if e.get("type") == "failed_check"]

    _print_block(
        f"Test 1 — Demo student ({DEMO_EMAIL}) Risque de change",
        {
            "student_id": user_id,
            "weakness_score": score,
            "evidence_count": len(evidence),
            "failed_check_items": failed_items,
            "full_evidence": evidence,
        },
    )

    if score <= 0:
        return False, "weakness_score is 0 — expected failed checks on demo student"
    if not failed_items:
        return False, "evidence has no failed_check items"
    if not any(e.get("turn_id") or e.get("event_id") for e in failed_items):
        return False, "failed_check evidence missing turn_id/event_id"

    return True, (
        f"score={score}, {len(failed_items)} failed_check evidence items with turn_ids/event_ids"
    )


def test2_curious_one_session(db) -> tuple[bool, str]:
    user_id = _create_ephemeral_user(db)
    session_id = f"curious-{uuid.uuid4().hex[:8]}"

    try:
        for i in range(5):
            _emit_turn(
                db, user_id, session_id,
                concept_id=TARGET_CONCEPT_ID,
                classification="not_applicable",
                tutor_mode="explication",
            )

        row = fetch_weakness_evidence(db, user_id, TARGET_CONCEPT_ID, COURSE_ID)
        score = float((row or {}).get("weakness_score") or 0)
        evidence = (row or {}).get("evidence") or []
        return_items = [e for e in evidence if e.get("type") == "concept_return"]

        events = (
            db.table("learning_events")
            .select("session_id")
            .eq("user_id", user_id)
            .eq("concept_id", TARGET_CONCEPT_ID)
            .execute()
        )
        distinct_sessions = len({r["session_id"] for r in (events.data or [])})

        _print_block("Test 2 — Curious student (one session, 5 questions)", {
            "user_id": user_id,
            "session_id": session_id,
            "distinct_sessions": distinct_sessions,
            "weakness_score": score,
            "evidence": evidence,
            "flag_threshold": WEAKNESS_FLAG_THRESHOLD,
        })

        if distinct_sessions != 1:
            return False, f"expected 1 distinct session, got {distinct_sessions}"
        if return_items:
            return False, "concept_return signal should not fire for 1 session"
        if score >= WEAKNESS_FLAG_THRESHOLD:
            return False, f"score {score} should stay below flag threshold {WEAKNESS_FLAG_THRESHOLD}"

        return True, f"1 session, score={score}, no concept_return signal"
    finally:
        _cleanup_user(db, user_id)


def test3_cross_session(db) -> tuple[bool, str]:
    user_id = _create_ephemeral_user(db)
    session_ids = [f"xsession-{i}-{uuid.uuid4().hex[:6]}" for i in range(3)]

    try:
        for sid in session_ids:
            _emit_turn(
                db, user_id, sid,
                concept_id=TARGET_CONCEPT_ID,
                classification="not_applicable",
                tutor_mode="explication",
            )

        row = fetch_weakness_evidence(db, user_id, TARGET_CONCEPT_ID, COURSE_ID)
        score = float((row or {}).get("weakness_score") or 0)
        evidence = (row or {}).get("evidence") or []
        return_items = [e for e in evidence if e.get("type") == "concept_return"]

        _print_block("Test 3 — Cross-session (3 sessions, explication only)", {
            "user_id": user_id,
            "session_ids": session_ids,
            "weakness_score": score,
            "chat_only_cap": WEAKNESS_CHAT_ONLY_CAP,
            "return_threshold": WEAKNESS_RETURN_SESSION_THRESHOLD,
            "evidence": evidence,
        })

        if len(return_items) != 1:
            return False, f"expected 1 concept_return evidence item, got {len(return_items)}"
        ret = return_items[0]
        if ret.get("sessions") != 3:
            return False, f"expected sessions=3, got {ret.get('sessions')}"
        if score > WEAKNESS_CHAT_ONLY_CAP:
            return False, f"score {score} exceeds chat-only cap {WEAKNESS_CHAT_ONLY_CAP}"
        if score <= 0:
            return False, "expected positive low-confidence score"

        return True, f"3 sessions → score={score} (cap {WEAKNESS_CHAT_ONLY_CAP}), evidence itemized"
    finally:
        _cleanup_user(db, user_id)


def test4_turn_id_linkage(db) -> tuple[bool, str]:
    user_id = _create_ephemeral_user(db)
    session_id = f"turnlink-{uuid.uuid4().hex[:8]}"
    turn_id = str(uuid.uuid4())

    try:
        lib_create_student_session(session_id, [], user_id=user_id)

        result = record_interpreted_learning_event(db, {
            "user_id": user_id,
            "session_id": session_id,
            "course_id": COURSE_ID,
            "concept_id": TARGET_CONCEPT_ID,
            "concept_name": TARGET_CONCEPT_LABEL,
            "classification": "not_applicable",
            "tutor_mode": "explication",
            "activity_type": "explication",
            "graph_source": "p2",
            "turn_id": turn_id,
        })

        event_id = result.get("event_id")
        if not event_id:
            ev = (
                db.table("learning_events")
                .select("id,turn_id")
                .eq("user_id", user_id)
                .eq("turn_id", turn_id)
                .limit(1)
                .execute()
            )
            event_id = ev.data[0]["id"] if ev.data else None

        lib_save_student_message(session_id, "user", "Test turn_id linkage", turn_id=turn_id)

        ev_row = (
            db.table("learning_events")
            .select("id,turn_id,session_id")
            .eq("id", event_id)
            .single()
            .execute()
        ).data
        msg_row = (
            db.table("student_messages")
            .select("id,turn_id,session_id,role")
            .eq("turn_id", turn_id)
            .eq("role", "user")
            .limit(1)
            .execute()
        ).data

        _print_block("Test 4 — turn_id linkage", {
            "turn_id": turn_id,
            "learning_event": ev_row,
            "student_message": msg_row[0] if msg_row else None,
            "record_result_turn_id": result.get("turn_id"),
        })

        if not ev_row or ev_row.get("turn_id") != turn_id:
            return False, "learning_events.turn_id not set"
        if not msg_row or msg_row[0].get("turn_id") != turn_id:
            return False, "student_messages.turn_id not set"
        if result.get("turn_id") != turn_id:
            return False, "record_interpreted_learning_event did not return turn_id"

        return True, f"turn_id={turn_id} links event {event_id} ↔ message {msg_row[0]['id']}"
    finally:
        _cleanup_user(db, user_id)
        try:
            db.table("student_messages").delete().eq("session_id", session_id).execute()
            db.table("student_sessions").delete().eq("id", session_id).execute()
        except Exception:
            pass


def main() -> int:
    db = get_db()
    if not db:
        print("FAIL: no database connection")
        return 1

    # Attempt migration when credentials available
    mig = subprocess.run(
        [sys.executable, os.path.join(ROOT, "scripts", "apply_p6_migration.py")],
        capture_output=True, text=True,
    )
    if mig.returncode == 0:
        print(mig.stdout.strip())
    else:
        print(mig.stdout.strip() or mig.stderr.strip() or "Migration not applied (set SUPABASE_DB_PASSWORD)")

    try:
        db.table("concept_weakness_evidence").select("id").limit(1).execute()
        db.table("learning_events").select("turn_id").limit(1).execute()
    except Exception as e:
        print(f"\nFAIL: P6 schema not present — apply supabase/migrations/p6_weakness_phase1.sql\n{e}")
        return 1

    print("Phase 1 weakness verification (deterministic only)")
    print(f"Course: {COURSE_ID} | Concept: {TARGET_CONCEPT_LABEL} ({TARGET_CONCEPT_ID})")

    tests = [
        ("1_demo_failed_checks", test1_demo_student),
        ("2_curious_one_session", test2_curious_one_session),
        ("3_cross_session_cap", test3_cross_session),
        ("4_turn_id_linkage", test4_turn_id_linkage),
    ]

    results: list[tuple[str, bool, str]] = []
    for name, fn in tests:
        try:
            ok, detail = fn(db)
        except Exception as e:
            ok, detail = False, str(e)
        results.append((name, ok, detail))
        status = "PASS" if ok else "FAIL"
        print(f"\n[{status}] {name}: {detail}")

    _print_block("Summary", {
        "tests": [{"name": n, "pass": ok, "detail": d} for n, ok, d in results],
        "deterministic_only": True,
        "orchestrator_touched": False,
        "llm_judged_signals": False,
    })

    all_ok = all(ok for _, ok, _ in results)
    print(f"\n=== RESULT: {'PASS' if all_ok else 'FAIL'} ===")
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
