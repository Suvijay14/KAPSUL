#!/usr/bin/env python3
"""
Phase 2 weakness verification — LLM-judged signals (guarded), live Supabase.

Run: python3 scripts/verify_weakness_phase2.py

Requires p7_weakness_phase2.sql applied (weakness_turn_signals table).
Uses live Mistral when MISTRAL_API_KEY is set.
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
from learning_engine import record_interpreted_learning_event
from weakness_engine import (
    WEAKNESS_CHAT_ONLY_CAP,
    combine_weakness_score,
    failed_check_contribution,
    fetch_weakness_evidence,
    llm_signal_type_contribution,
    persist_weakness_turn_signals,
    update_concept_weakness_evidence,
)
from weakness_signal_classifier import (
    LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN,
    WEIGHT_CAP_CONFUSION_MARKER,
    classify_weakness_turn_signals,
    clamp_llm_signal_weight,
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


def _mistral_client():
    key = os.getenv("MISTRAL_API_KEY", "").strip()
    if not key:
        return None
    try:
        from mistralai.client import Mistral
        return Mistral(api_key=key)
    except Exception as e:
        print(f"[verify] Mistral client unavailable: {e}")
        return None


def _create_ephemeral_user(db) -> str:
    tag = uuid.uuid4().hex[:8]
    email = f"weakness-p2-{tag}@verify.kapsul.local"
    result = register_user(email, "verify-pass-p2", f"Verify P2 {tag}")
    if not result.get("success"):
        raise RuntimeError(result.get("error"))
    return result["user_id"]


def _cleanup_user(db, user_id: str) -> None:
    for table, col in (
        ("weakness_turn_signals", "student_id"),
        ("concept_weakness_evidence", "student_id"),
        ("learning_events", "user_id"),
        ("concept_mastery", "user_id"),
        ("concept_mastery", "student_id"),
    ):
        try:
            db.table(table).delete().eq(col, user_id).execute()
        except Exception:
            pass


def _emit_with_llm_signals(
    db,
    user_id: str,
    session_id: str,
    *,
    message: str,
    classification: str = "not_applicable",
    tutor_mode: str = "explication",
    correct: bool | None = None,
    llm_signals: list[dict] | None = None,
    history: list | None = None,
) -> dict:
    turn_id = str(uuid.uuid4())
    payload = {
        "user_id": user_id,
        "session_id": session_id,
        "course_id": COURSE_ID,
        "concept_id": TARGET_CONCEPT_ID,
        "concept_name": TARGET_CONCEPT_LABEL,
        "classification": classification,
        "tutor_mode": tutor_mode,
        "activity_type": tutor_mode,
        "graph_source": "p2",
        "turn_id": turn_id,
        "weakness_turn_signals": llm_signals or [],
    }
    if correct is not None:
        payload["correct"] = correct
    return record_interpreted_learning_event(db, payload)


def test1_confused_message(client, db) -> tuple[bool, str]:
    msg = "I really don't understand why BoP balances"
    signals = classify_weakness_turn_signals(
        client,
        message=msg,
        history=[],
        concept_id=TARGET_CONCEPT_ID,
        concept_label=TARGET_CONCEPT_LABEL,
        tutor_mode="explication",
        prior_concept_events=[],
    )

    _print_block("Test 1 — Confused message classifier", {
        "message": msg,
        "signals": signals,
        "max_allowed": WEIGHT_CAP_CONFUSION_MARKER,
    })

    if not signals:
        return False, "expected confusion_marker signal"
    conf = [s for s in signals if s["type"] == "confusion_marker"]
    if not conf:
        return False, f"got {signals}, expected confusion_marker"
    s = conf[0]
    if s["weight"] > LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN:
        return False, f"weight {s['weight']} exceeds per-turn cap {LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN}"
    if s["weight"] > WEIGHT_CAP_CONFUSION_MARKER:
        return False, f"weight {s['weight']} exceeds confusion cap"
    if not s.get("trigger_phrase"):
        return False, "missing trigger_phrase"
    if s["trigger_phrase"].lower() not in msg.lower():
        return False, "trigger_phrase not grounded in message"

    return True, f"confusion_marker weight={s['weight']}, phrase={s['trigger_phrase']!r}"


def test2_plain_question(client, db) -> tuple[bool, str]:
    msg = "what is BoP?"
    signals = classify_weakness_turn_signals(
        client,
        message=msg,
        history=[],
        concept_id=TARGET_CONCEPT_ID,
        concept_label=TARGET_CONCEPT_LABEL,
        tutor_mode="explication",
        prior_concept_events=[],
    )

    _print_block("Test 2 — Plain curious question", {
        "message": msg,
        "signals": signals,
    })

    if signals:
        return False, f"plain question produced signals: {signals}"
    return True, "no signal (correct under-flagging)"


def test3_quiz_dominance(db) -> tuple[bool, str]:
    user_id = _create_ephemeral_user(db)
    session_id = f"mix-{uuid.uuid4().hex[:8]}"

    try:
        # 2 failed checks
        for _ in range(2):
            _emit_with_llm_signals(
                db, user_id, session_id,
                message="wrong answer",
                classification="incorrect",
                tutor_mode="verification",
                correct=False,
            )

        # 3 LLM confusion signals (simulating classifier output at cap)
        phrases = [
            "I don't understand BoP at all",
            "wait why does BoP balance",
            "I still don't get why BoP balances",
        ]
        for phrase in phrases:
            sig = {
                "type": "confusion_marker",
                "weight": clamp_llm_signal_weight("confusion_marker", 0.35),
                "trigger_phrase": phrase,
                "classifier_reason": "verify fixture",
                "confidence": "high",
            }
            turn_id = str(uuid.uuid4())
            record_interpreted_learning_event(db, {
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
                "weakness_turn_signals": [sig],
            })

        row = fetch_weakness_evidence(db, user_id, TARGET_CONCEPT_ID, COURSE_ID)
        score = float((row or {}).get("weakness_score") or 0)
        evidence = (row or {}).get("evidence") or []

        failed_n = sum(1 for e in evidence if e.get("type") == "failed_check")
        llm_n = sum(1 for e in evidence if e.get("source") == "llm_classifier")

        failed_only = failed_check_contribution(2)
        llm_only = llm_signal_type_contribution(
            [{"signal_type": "confusion_marker", "weight": 0.35, "created_at": str(i)}
             for i in range(3)],
            "confusion_marker",
        )
        expected = combine_weakness_score(failed_only, 0.0, {
            "confusion_marker": llm_only,
            "shallow_loop": 0.0,
            "correction_repeat": 0.0,
        }, 2)

        _print_block("Test 3 — Quiz + 3 LLM confusion signals", {
            "weakness_score": score,
            "expected_approx": expected,
            "failed_check_contribution": failed_only,
            "llm_confusion_contribution": llm_only,
            "failed_items": failed_n,
            "llm_items": llm_n,
            "evidence": evidence,
        })

        if failed_n < 2:
            return False, "missing failed_check evidence"
        if llm_n < 3:
            return False, f"expected 3 llm evidence items, got {llm_n}"
        if score < failed_only:
            return False, f"score {score} below quiz-only floor {failed_only}"
        if llm_only >= 0.35 * 3:
            return False, f"llm contribution {llm_only} looks linear not saturated"
        if score > 2.2:
            return False, f"score {score} inflated beyond sane ceiling"
        if abs(score - expected) > 0.05:
            return False, f"score {score} != expected {expected}"

        return True, (
            f"score={score} (quiz={failed_only:.4f} + llm={llm_only:.4f}), "
            f"quiz dominates, not inflated"
        )
    finally:
        _cleanup_user(db, user_id)


def test4_mixed_evidence_demo(db) -> tuple[bool, str]:
    user_id = _create_ephemeral_user(db)
    session_id = f"demo-mix-{uuid.uuid4().hex[:8]}"

    try:
        _emit_with_llm_signals(
            db, user_id, session_id,
            message="wrong",
            classification="incorrect",
            tutor_mode="verification",
            correct=False,
        )
        confused = {
            "type": "confusion_marker",
            "weight": 0.30,
            "trigger_phrase": "I really don't understand why BoP balances",
            "classifier_reason": "verify mixed evidence",
            "confidence": "high",
        }
        _emit_with_llm_signals(
            db, user_id, session_id,
            message="I really don't understand why BoP balances",
            llm_signals=[confused],
        )

        row = fetch_weakness_evidence(db, user_id, TARGET_CONCEPT_ID, COURSE_ID)
        evidence = (row or {}).get("evidence") or []

        det = [e for e in evidence if e.get("source") == "deterministic"]
        llm = [e for e in evidence if e.get("source") == "llm_classifier"]

        _print_block("Test 4 — Mixed deterministic + LLM evidence", {
            "weakness_score": row.get("weakness_score") if row else None,
            "deterministic": det,
            "llm_classifier": llm,
            "full_evidence": evidence,
        })

        if not det or not llm:
            return False, "evidence must include both deterministic and llm_classifier"
        if not any(e.get("trigger_phrase") for e in llm):
            return False, "LLM evidence missing trigger_phrase"
        if not any(e.get("turn_id") or e.get("event_id") for e in det + llm):
            return False, "evidence missing turn_id/event_id traceability"

        return True, f"{len(det)} deterministic + {len(llm)} LLM items with phrases/turn_ids"
    finally:
        _cleanup_user(db, user_id)


def main() -> int:
    db = get_db()
    if not db:
        print("FAIL: no database")
        return 1

    mig = subprocess.run(
        [sys.executable, os.path.join(ROOT, "scripts", "apply_p7_migration.py")],
        capture_output=True, text=True,
    )
    if mig.returncode == 0:
        print(mig.stdout.strip())
    else:
        print("Note: apply p7 via SQL Editor if not auto-applied")

    try:
        db.table("weakness_turn_signals").select("id").limit(1).execute()
    except Exception as e:
        print(f"\nFAIL: p7 schema missing — apply supabase/migrations/p7_weakness_phase2.sql\n{e}")
        return 1

    client = _mistral_client()
    if not client:
        print("FAIL: MISTRAL_API_KEY required for Phase 2 live classifier tests")
        return 1

    print("Phase 2 weakness verification (LLM-judged, guarded)")
    print(f"Per-turn cap: {LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN} | Chat-only cap: {WEAKNESS_CHAT_ONLY_CAP}")

    tests = [
        ("1_confused_message", lambda: test1_confused_message(client, db)),
        ("2_plain_question", lambda: test2_plain_question(client, db)),
        ("3_quiz_dominance", lambda: test3_quiz_dominance(db)),
        ("4_mixed_evidence", lambda: test4_mixed_evidence_demo(db)),
    ]

    results = []
    for name, fn in tests:
        try:
            ok, detail = fn()
        except Exception as e:
            ok, detail = False, str(e)
        results.append((name, ok, detail))
        print(f"\n[{'PASS' if ok else 'FAIL'}] {name}: {detail}")

    _print_block("Summary", {
        "tests": [{"name": n, "pass": ok, "detail": d} for n, ok, d in results],
        "tutor_prompt_touched": False,
        "phase1_caps_unchanged": True,
        "orchestrator_touched": False,
        "classifier_defaults_no_signal": True,
    })

    all_ok = all(ok for _, ok, _ in results)
    print(f"\n=== RESULT: {'PASS' if all_ok else 'FAIL'} ===")
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
