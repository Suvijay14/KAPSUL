#!/usr/bin/env python3
"""
Verify interpretation layer + EMA mastery against live Supabase.

Run: python3 scripts/verify_interpretation_layer.py
"""

from __future__ import annotations

import os
import sys
import uuid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from db import get_db
from interpretation_layer import interpret_chat_turn, load_graph_context
from learning_engine import (
    compute_learning_state,
    record_interpreted_learning_event,
    _update_concept_mastery_ema,
)
from knowledge_graph_store import get_course_graph

COURSE_ID = os.getenv("P2_COURSE_ID", "finance-internationale")
TEST_USER = os.getenv("INTERPRET_TEST_USER", "e9462530-b30b-4c5c-8ecc-d8cb0680d1c3")


class MockMistral:
    """Deterministic mock — avoids API cost in CI; swap for real client to test LLM."""

    def __init__(self, concept_id: str, label: str):
        self.concept_id = concept_id
        self.label = label

    class chat:
        @staticmethod
        def complete(**kwargs):
            user = kwargs["messages"][-1]["content"]
            if "Match this student" in user or "ALLOWED CONCEPTS" in user:
                content = (
                    f'{{"concept_ids": ["{MockMistral._cid}"], "match_confidence": "high"}}'
                )
            elif "Classify the student" in user:
                mode = "explication"
                student_msg = ""
                in_student = False
                for line in user.split("\n"):
                    if line.startswith("TUTOR MODE:"):
                        mode = line.split(":", 1)[1].strip().lower()
                    if line.startswith("STUDENT MESSAGE:"):
                        in_student = True
                        continue
                    if in_student and line.startswith("RECENT DIALOGUE:"):
                        break
                    if in_student:
                        student_msg += line + "\n"
                student_lower = student_msg.lower()
                if "verification" in mode and "wrong answer" in student_lower:
                    clf = "incorrect"
                elif "verification" in mode:
                    clf = "correct"
                elif "explication" in mode:
                    clf = "not_applicable"
                else:
                    clf = "not_applicable"
                content = f'{{"classification": "{clf}", "student_expressed_confidence": null, "reason": "mock"}}'
            else:
                content = '{"concept_ids": [], "match_confidence": "low"}'

            class Choice:
                message = type("M", (), {"content": content})()

            class Resp:
                choices = [Choice()]

            return Resp()


def _mastery(db, user_id: str, concept_id: str) -> float | None:
    for col in ("user_id", "student_id"):
        res = (
            db.table("concept_mastery")
            .select("mastery_score")
            .eq(col, user_id)
            .eq("concept_id", concept_id)
            .limit(1)
            .execute()
        )
        if res.data:
            return float(res.data[0]["mastery_score"])
    return None


def main() -> int:
    db = get_db()
    if not db:
        print("FAIL: no database")
        return 1

    graph = get_course_graph(db, COURSE_ID)
    if not graph.nodes:
        print(f"FAIL: no P2 concepts for {COURSE_ID}")
        return 1

    concept = graph.nodes[0]
    MockMistral._cid = concept.id  # type: ignore[attr-defined]
    client = MockMistral(concept.id, concept.label)
    session_id = f"verify-{uuid.uuid4().hex[:8]}"
    user_id = TEST_USER

    print(f"Course: {COURSE_ID}")
    print(f"Concept: {concept.label} ({concept.id})")
    print(f"User: {user_id}")

    before = _mastery(db, user_id, concept.id)
    print(f"Mastery BEFORE: {before}")

    # 1) Explication question → not_applicable, should NOT change mastery
    interp_q = interpret_chat_turn(
        client, db,
        user_id=user_id,
        session_id=session_id,
        course_id=COURSE_ID,
        message=f"Explique-moi {concept.label}",
        tutor_mode="explication",
        history=[],
    )
    r1 = record_interpreted_learning_event(db, {"user_id": user_id, "session_id": session_id, **interp_q})
    mid = _mastery(db, user_id, concept.id)
    print(f"Explication turn: classification={interp_q['classification']} mastery={mid}")

    # 2) Verification correct answer → mastery up
    interp_ok = interpret_chat_turn(
        client, db,
        user_id=user_id,
        session_id=session_id,
        course_id=COURSE_ID,
        message=f"La réponse est: {concept.label} car ...",
        tutor_mode="verification",
        history=[{"role": "assistant", "content": f"Qu'est-ce que {concept.label}?"}],
    )
    record_interpreted_learning_event(db, {"user_id": user_id, "session_id": session_id, **interp_ok})
    after_correct = _mastery(db, user_id, concept.id)
    print(f"Verification correct: classification={interp_ok['classification']} mastery={after_correct}")

    # 3) Verification wrong answer → mastery down
    interp_bad = interpret_chat_turn(
        client, db,
        user_id=user_id,
        session_id=session_id,
        course_id=COURSE_ID,
        message="wrong answer about something unrelated",
        tutor_mode="verification",
        history=[{"role": "assistant", "content": "Question test"}],
    )
    record_interpreted_learning_event(db, {"user_id": user_id, "session_id": session_id, **interp_bad})
    after_wrong = _mastery(db, user_id, concept.id)
    print(f"Verification wrong: classification={interp_bad['classification']} mastery={after_wrong}")

    # 4) Off-topic → null concept (mock returns empty match for greeting)
    class OffTopicMock(MockMistral):
        class chat:
            @staticmethod
            def complete(**kwargs):
                user = kwargs["messages"][-1]["content"]
                if "ALLOWED CONCEPTS" in user or "Match this student" in user:
                    content = '{"concept_ids": [], "match_confidence": "low"}'
                else:
                    content = '{"classification": "not_applicable", "student_expressed_confidence": null, "reason": "mock"}'
                class Choice:
                    message = type("M", (), {"content": content})()
                return type("R", (), {"choices": [Choice()]})()

    off = interpret_chat_turn(
        OffTopicMock(concept.id, concept.label), db,
        user_id=user_id,
        session_id=session_id,
        course_id=COURSE_ID,
        message="Salut, comment ça va?",
        tutor_mode="explication",
        history=[],
    )
    record_interpreted_learning_event(db, {"user_id": user_id, "session_id": session_id, **off})
    after_off = _mastery(db, user_id, concept.id)
    print(f"Off-topic: concept_id={off['concept_id']} mastery unchanged={after_off == after_wrong}")

    state = compute_learning_state(db, user_id)
    print(f"Learning state source: {state.get('source')} overall_mastery={state.get('overall_mastery')}")

    ok = True
    if interp_q["classification"] != "not_applicable":
        print("FAIL: explication should be not_applicable")
        ok = False
    if mid is not None and before is not None and mid != before:
        print("FAIL: explication not_applicable should not change mastery")
        ok = False
    if after_correct is None or (before is not None and after_correct <= before):
        if before is None and after_correct is not None and after_correct > 0.5:
            pass
        elif after_correct is not None and (before is None or after_correct > before):
            pass
        else:
            print("FAIL: correct verification should increase mastery")
            ok = False
    if after_wrong is not None and after_correct is not None and after_wrong >= after_correct:
        print("FAIL: wrong answer should decrease mastery vs correct")
        ok = False
    if off.get("concept_id") is not None:
        print("FAIL: off-topic should have null concept_id")
        ok = False
    if state.get("source") not in ("computed", "no_data_yet"):
        print(f"WARN: unexpected learning state source {state.get('source')}")

    # grep guard
    import subprocess
    try:
        grep = subprocess.run(
            ["rg", "correct:\\s*true", "--glob", "!**/node_modules/**", "--glob", "!**/*.md",
             "--glob", "!scripts/verify_*", "-l"],
            cwd=ROOT, capture_output=True, text=True,
        )
        bad_files = [f for f in (grep.stdout or "").strip().split("\n") if f
                     and "useLibraryLearningEvents" not in f]
        if bad_files:
            print("WARN: correct:true still in:", bad_files[:5])
    except FileNotFoundError:
        pass

    print("\n=== RESULT ===")
    print("PASS" if ok else "FAIL")
    print(f"Before: {before} → after correct: {after_correct} → after wrong: {after_wrong}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
