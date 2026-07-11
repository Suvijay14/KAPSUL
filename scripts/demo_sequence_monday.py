#!/usr/bin/env python3
"""
Monday demo sequence — rehearsable live walk + fallback state check.

Mirrors Day 6 proven chain (scripts/verify_day6_e2e_chain.py) on a PERSISTENT
demo student so the dashboard shows real computed state (not ephemeral cleanup).

Usage:
  python3 scripts/demo_sequence_monday.py              # run sequence + print state
  python3 scripts/demo_sequence_monday.py --state-only # print current dashboard evidence
  python3 scripts/demo_sequence_monday.py --reset      # wipe demo student graph rows, then run

Login (real mode, demo toggle OFF in browser):
  Email:    monday-demo@kapsul.local  (override: DEMO_MONDAY_EMAIL)
  Password: monday-demo-2026            (override: DEMO_MONDAY_PASSWORD)

See docs/DEMO_RUNBOOK_MONDAY.md for the live click path.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import uuid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from auth import generate_token, login_user, register_user
from db import get_db
from db_library import lib_create_student_session
from learning_engine import compute_learning_state
from orchestrator import get_orchestrator_recommendation

# Reuse Day 6 scripted mock + turn definitions (proven e2e chain)
from scripts.verify_day6_e2e_chain import (  # noqa: E402
    COURSE_ID,
    SCRIPT,
    TARGET_CONCEPT_ID,
    TARGET_CONCEPT_LABEL,
    ScriptedMistralMock,
    TurnSpec,
    _call_orchestrator,
    _ensure_token,
    _find_finance_document,
    _mastery_for_concept,
    _post_library_turn,
    _snapshot,
)

DEMO_EMAIL = os.getenv("DEMO_MONDAY_EMAIL", "monday-demo@kapsul.local")
DEMO_PASSWORD = os.getenv("DEMO_MONDAY_PASSWORD", "monday-demo-2026")
DEMO_NAME = os.getenv("DEMO_MONDAY_NAME", "Demo Monday")
DEMO_SESSION_ID = os.getenv("DEMO_MONDAY_SESSION_ID", "monday-demo-session")


def _print_block(title: str, data) -> None:
    print(f"\n=== {title} ===")
    print(json.dumps(data, indent=2, default=str))


def _ensure_demo_student(db) -> tuple[str, str]:
    result = login_user(DEMO_EMAIL, DEMO_PASSWORD)
    if result.get("success"):
        user_id = result["user_id"]
        token = result.get("token") or _ensure_token(db, user_id)
        print(f"Demo student (existing): {user_id} ({DEMO_EMAIL})")
        return user_id, token

    result = register_user(DEMO_EMAIL, DEMO_PASSWORD, DEMO_NAME)
    if not result.get("success"):
        raise RuntimeError(f"Cannot create demo student: {result.get('error')}")
    user_id = result["user_id"]
    token = result.get("token") or _ensure_token(db, user_id)
    print(f"Demo student (created): {user_id} ({DEMO_EMAIL})")
    return user_id, token


def _ensure_demo_session(db, user_id: str, doc_id: str) -> str:
    session_id = DEMO_SESSION_ID
    try:
        res = (
            db.table("student_sessions")
            .select("id,document_ids,user_id")
            .eq("id", session_id)
            .limit(1)
            .execute()
        )
        if res.data:
            if not res.data[0].get("user_id"):
                db.table("student_sessions").update({"user_id": user_id}).eq("id", session_id).execute()
                print(f"Backfilled user_id on session: {session_id}")
            else:
                print(f"Reusing session: {session_id}")
            return session_id
    except Exception:
        pass
    lib_create_student_session(session_id, [doc_id], user_id=user_id)
    print(f"Created session: {session_id} (doc {doc_id})")
    return session_id


def _reset_demo_graph(db, user_id: str, session_id: str) -> None:
    """Optional reset — clears graph rows so sequence can be re-run cleanly."""
    tables = [
        ("concept_mastery", "user_id", user_id),
        ("concept_mastery", "student_id", user_id),
        ("learning_events", "user_id", user_id),
        ("cognitive_load_log", "student_id", user_id),
        ("agent_interactions", "student_id", user_id),
        ("engagement_signals", "student_id", user_id),
        ("scheduled_reviews", "user_id", user_id),
        ("student_messages", "session_id", session_id),
    ]
    for table, col, val in tables:
        try:
            db.table(table).delete().eq(col, val).execute()
        except Exception as e:
            print(f"[reset] {table}.{col}: {e}")
    print("Demo graph rows reset.")


def _run_sequence(db, user_id: str, token: str, session_id: str, target_id: str, target_label: str) -> None:
    import server as srv

    original_client = srv.client
    srv.client = ScriptedMistralMock(target_id, target_label)
    ScriptedMistralMock.chat._concept_id = target_id
    ScriptedMistralMock.chat._concept_label = target_label

    from fastapi.testclient import TestClient

    http = TestClient(srv.app)
    history: list[dict] = []

    try:
        print(f"\nRunning {len(SCRIPT)}-turn demo sequence on {target_label} ({target_id})…")
        for i, spec in enumerate(SCRIPT, start=1):
            status, _ = _post_library_turn(http, session_id, token, spec, history)
            print(f"  Turn {i} [{spec.mode}]: HTTP {status} — {spec.note or spec.message[:50]}")
            if status != 200:
                raise RuntimeError(f"Turn {i} failed: HTTP {status}")
            history.append({"role": "user", "content": spec.message})
            history.append({"role": "assistant", "content": "Réponse tutor de test."})
    finally:
        srv.client = original_client


def _dashboard_evidence(db, user_id: str, session_id: str) -> dict:
    snap = _snapshot(db, user_id, session_id)
    learning_state = compute_learning_state(db, user_id)
    orchestrator = get_orchestrator_recommendation(db, user_id, COURSE_ID, session_id=session_id)
    mastery = _mastery_for_concept(snap["concept_mastery"], TARGET_CONCEPT_ID)
    load_rows = [r for r in snap["cognitive_load_log"] if r.get("session_id") == session_id]
    latest_load = load_rows[-1] if load_rows else None

    defaults_used = {
        "overall_mastery_71": learning_state.get("overall_mastery") == 0.71 and learning_state.get("source") != "computed",
        "cognitive_load_moderate": learning_state.get("cognitive_load") == "moderate" and learning_state.get("defaults_used", {}).get("cognitive_load"),
        "zpd_optimal": learning_state.get("zpd_state") == "optimal" and learning_state.get("defaults_used", {}).get("zpd_state"),
    }

    return {
        "demo_student_id": user_id,
        "demo_email": DEMO_EMAIL,
        "course_id": COURSE_ID,
        "target_concept": {"id": TARGET_CONCEPT_ID, "label": TARGET_CONCEPT_LABEL},
        "learning_state": {
            "source": learning_state.get("source"),
            "overall_mastery": learning_state.get("overall_mastery"),
            "cognitive_load": learning_state.get("cognitive_load"),
            "zpd_state": learning_state.get("zpd_state"),
            "defaults_used": learning_state.get("defaults_used"),
            "signals_computed": learning_state.get("signals_computed"),
        },
        "concept_mastery_target": mastery,
        "cognitive_load_latest": {
            "load_zone": latest_load.get("load_zone") if latest_load else None,
            "total_load_score": latest_load.get("total_load_score") if latest_load else None,
            "session_rows": len(load_rows),
        },
        "orchestrator": orchestrator,
        "honesty_check": {
            "no_placeholder_defaults": not any(defaults_used.values()),
            "source_is_computed": learning_state.get("source") == "computed",
            "orchestrator_socratic_on_target": (
                orchestrator.get("recommendation") == "suggest_socratic_mode"
                and orchestrator.get("concept_id") == TARGET_CONCEPT_ID
                and orchestrator.get("suggested_mode") == "socratique"
            ),
        },
        "counts": snap["counts"],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Monday demo sequence prep")
    parser.add_argument(
        "--state-only",
        action="store_true",
        help="Skip chat turns; print current dashboard evidence only (fallback pre-seed check)",
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Clear demo student graph rows before running sequence",
    )
    args = parser.parse_args()

    db = get_db()
    if not db:
        print("FAIL: Supabase not configured")
        return 1

    user_id, token = _ensure_demo_student(db)
    doc_id = _find_finance_document(db)
    session_id = _ensure_demo_session(db, user_id, doc_id)

    if args.reset and not args.state_only:
        _reset_demo_graph(db, user_id, session_id)

    if not args.state_only:
        _run_sequence(db, user_id, token, session_id, TARGET_CONCEPT_ID, TARGET_CONCEPT_LABEL)

    evidence = _dashboard_evidence(db, user_id, session_id)
    _print_block("Dashboard evidence (real mode)", evidence)

    ok = (
        evidence["honesty_check"]["source_is_computed"]
        and evidence["honesty_check"]["no_placeholder_defaults"]
        and evidence["honesty_check"]["orchestrator_socratic_on_target"]
        and evidence["concept_mastery_target"] is not None
    )

    print("\n=== DEMO READINESS ===")
    print(f"Honesty (no 71%/Modérée/Optimal placeholders): {evidence['honesty_check']['no_placeholder_defaults']}")
    print(f"Learning state source: {evidence['learning_state']['source']}")
    print(f"Mastery on {TARGET_CONCEPT_LABEL}: {evidence['concept_mastery_target']}")
    print(f"Load zone: {evidence['cognitive_load_latest']['load_zone']}")
    print(f"Orchestrator: {evidence['orchestrator'].get('recommendation')} → {evidence['orchestrator'].get('concept_id')}")
    print(f"\nMonday demo rehearsable end-to-end today: {'YES' if ok else 'NO'}")

    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
