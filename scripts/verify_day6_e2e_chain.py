#!/usr/bin/env python3
"""
Day 6 end-to-end chain verification — LIVE library chat path.

Proves: message → learning_event → mastery → cognitive_load_log → orchestrator
via POST /api/library/chat/{session_id} and GET /api/v1/orchestrator/next-action.

Run: python3 scripts/verify_day6_e2e_chain.py

Uses a deterministic Mistral mock (same pattern as verify_interpretation_layer.py)
so classifications are scripted; all Supabase rows are real.
"""

from __future__ import annotations

import json
import os
import sys
import uuid
from dataclasses import dataclass
from typing import Any, Optional

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from auth import generate_token, register_user
from db import get_db
from db_library import lib_create_student_session
from knowledge_graph_store import get_course_graph
from orchestrator import CONFUSION_MIN_COUNT, SOCRATIC_MODE_KEY

COURSE_ID = os.getenv("P2_COURSE_ID", "finance-internationale")
# Confirmed in verify_orchestrator_v1.py Day 5 audit
TARGET_CONCEPT_ID = os.getenv(
    "DAY6_TARGET_CONCEPT_ID",
    "2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79",
)
TARGET_CONCEPT_LABEL = os.getenv("DAY6_TARGET_CONCEPT_LABEL", "Risque de change")


@dataclass
class TurnSpec:
    mode: str
    message: str
    expect_classification: str
    note: str = ""


@dataclass
class TurnResult:
    turn: int
    mode: str
    message: str
    classification: Optional[str] = None
    concept_id: Optional[str] = None
    graph_source: Optional[str] = None
    correct: Optional[bool] = None
    event_id: Optional[str] = None
    http_status: Optional[int] = None
    error: Optional[str] = None


@dataclass
class LinkVerdict:
    link: str
    status: str  # REAL | TRIVIAL | BROKEN
    before: Any
    after: Any
    evidence: str


class ScriptedMistralMock:
    """Deterministic mock — drives interpretation + streams a stub tutor reply."""

    def __init__(self, concept_id: str, concept_label: str):
        self.concept_id = concept_id
        self.concept_label = concept_label

    class chat:
        _concept_id = TARGET_CONCEPT_ID
        _concept_label = TARGET_CONCEPT_LABEL

        @staticmethod
        def complete(**kwargs):
            user = kwargs["messages"][-1]["content"]
            if "ALLOWED CONCEPTS" in user or "Match this student" in user:
                if "OFF_TOPIC" in user:
                    content = '{"concept_ids": [], "match_confidence": "low"}'
                else:
                    cid = ScriptedMistralMock.chat._concept_id
                    content = json.dumps(
                        {"concept_ids": [cid], "match_confidence": "high"},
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
                if "wrong_marker" in student_lower and "verification" in mode:
                    clf = "incorrect"
                elif "correct_marker" in student_lower and "verification" in mode:
                    clf = "correct"
                elif "verification" in mode:
                    clf = "incorrect"
                elif "explication" in mode:
                    clf = "not_applicable"
                else:
                    clf = "not_applicable"
                content = json.dumps(
                    {
                        "classification": clf,
                        "student_expressed_confidence": None,
                        "reason": "day6_scripted_mock",
                    },
                )
            else:
                content = '{"concept_ids": [], "match_confidence": "low"}'

            class Choice:
                message = type("M", (), {"content": content})()

            return type("Resp", (), {"choices": [Choice()]})()

        @staticmethod
        def stream(**kwargs):
            class Delta:
                content = "Réponse tutor de test."

            class Choice:
                delta = Delta()

            class Data:
                choices = [Choice()]

            class Event:
                data = Data()

            return iter([Event()])

    class embeddings:
        @staticmethod
        def create(**kwargs):
            dim = 1024
            return type(
                "Emb",
                (),
                {"data": [type("E", (), {"embedding": [0.0] * dim})()]},
            )()


SCRIPT: list[TurnSpec] = [
    TurnSpec(
        "explication",
        f"Explique-moi {TARGET_CONCEPT_LABEL}",
        "not_applicable",
        "setup — should match concept but not move mastery",
    ),
    TurnSpec(
        "verification",
        f"WRONG_MARKER: mauvaise réponse sur {TARGET_CONCEPT_LABEL}",
        "incorrect",
        f"confusion arm #{1} on {TARGET_CONCEPT_LABEL}",
    ),
    TurnSpec(
        "verification",
        f"WRONG_MARKER: encore une erreur sur {TARGET_CONCEPT_LABEL}",
        "incorrect",
        f"confusion arm #{2} — hits CONFUSION_MIN_COUNT={CONFUSION_MIN_COUNT}",
    ),
    TurnSpec(
        "verification",
        f"CORRECT_MARKER: {TARGET_CONCEPT_LABEL} découle de la volatilité des taux de change",
        "correct",
        "mastery up after two incorrect",
    ),
]


def _print_block(title: str, data: Any) -> None:
    print(f"\n=== {title} ===")
    print(json.dumps(data, indent=2, default=str))


def _ensure_token(db, user_id: str) -> str:
    res = (
        db.table("auth_tokens")
        .select("token")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if res.data:
        return res.data[0]["token"]
    token = generate_token()
    db.table("auth_tokens").insert({"user_id": user_id, "token": token}).execute()
    return token


def _count_rows(db, table: str, user_id: str, *, session_id: Optional[str] = None) -> int:
    try:
        if table == "learning_events":
            q = db.table(table).select("id", count="exact").eq("user_id", user_id)
            if session_id:
                q = q.eq("session_id", session_id)
            q = q.eq("course_id", COURSE_ID)
            return q.execute().count or 0
        if table == "concept_mastery":
            total = 0
            for col in ("user_id", "student_id"):
                q = (
                    db.table(table)
                    .select("id", count="exact")
                    .eq(col, user_id)
                    .eq("course_id", COURSE_ID)
                )
                total = max(total, q.execute().count or 0)
            return total
        if table == "cognitive_load_log":
            q = db.table(table).select("id", count="exact").eq("student_id", user_id)
            if session_id:
                q = q.eq("session_id", session_id)
            return q.execute().count or 0
    except Exception as e:
        print(f"[count] {table}: {e}")
    return 0


def _snapshot(db, user_id: str, session_id: Optional[str] = None) -> dict:
    mastery_rows = []
    for col in ("user_id", "student_id"):
        try:
            res = (
                db.table("concept_mastery")
                .select(
                    "id,concept_id,concept,course_id,mastery_score,event_count,"
                    "updated_at,user_id,student_id",
                )
                .eq(col, user_id)
                .eq("course_id", COURSE_ID)
                .execute()
            )
            for row in (res.data or []):
                if row not in mastery_rows:
                    mastery_rows.append(row)
        except Exception:
            pass

    ev_q = (
        db.table("learning_events")
        .select(
            "id,concept_id,classification,correct,course_id,graph_source,"
            "tutor_mode,created_at,session_id",
        )
        .eq("user_id", user_id)
        .eq("course_id", COURSE_ID)
    )
    if session_id:
        ev_q = ev_q.eq("session_id", session_id)
    events = (ev_q.order("created_at").execute()).data or []

    load_q = (
        db.table("cognitive_load_log")
        .select(
            "id,load_zone,total_load_score,session_id,concept_id,created_at,student_id",
        )
        .eq("student_id", user_id)
    )
    if session_id:
        load_q = load_q.eq("session_id", session_id)
    load_rows = (load_q.order("created_at").execute()).data or []

    return {
        "counts": {
            "concept_mastery": len(mastery_rows),
            "learning_events": len(events),
            "cognitive_load_log": len(load_rows),
        },
        "concept_mastery": mastery_rows,
        "learning_events": events,
        "cognitive_load_log": load_rows,
    }


def _mastery_for_concept(rows: list[dict], concept_id: str) -> Optional[dict]:
    for row in rows:
        if (row.get("concept_id") or "").strip() == concept_id:
            return row
    return None


def _find_finance_document(db) -> str:
    res = (
        db.table("library_documents")
        .select("id,course_id,subject,display_name")
        .eq("course_id", COURSE_ID)
        .limit(1)
        .execute()
    )
    if res.data:
        return res.data[0]["id"]
    res = (
        db.table("library_documents")
        .select("id,course_id,subject,display_name")
        .ilike("subject", "%finance%")
        .limit(1)
        .execute()
    )
    if res.data:
        return res.data[0]["id"]
    raise RuntimeError(
        f"No library_documents row for course_id={COURSE_ID}. Run P2/P3 ingest first.",
    )


def _create_ephemeral_student(db) -> tuple[str, str]:
    tag = uuid.uuid4().hex[:10]
    email = f"day6-e2e-{tag}@verify.kapsul.local"
    result = register_user(email, "day6-verify-pass", f"Day6 Verify {tag}")
    if not result.get("success"):
        raise RuntimeError(f"register_user failed: {result.get('error')}")
    user_id = result["user_id"]
    token = result.get("token") or _ensure_token(db, user_id)
    return user_id, token


def _post_library_turn(
    client,
    session_id: str,
    token: str,
    spec: TurnSpec,
    history: list[dict],
) -> tuple[int, str]:
    body = {
        "message": spec.message,
        "history": history,
        "mode": spec.mode,
        "enabled_sources": [],
    }
    res = client.post(
        f"/api/library/chat/{session_id}",
        json=body,
        headers={"Authorization": f"Bearer {token}"},
    )
    # Consume SSE body so cognitive logging inside generator completes
    text = res.text or ""
    return res.status_code, text


def _latest_events_for_session(
    db, user_id: str, session_id: str, limit: int,
) -> list[dict]:
    res = (
        db.table("learning_events")
        .select(
            "id,concept_id,classification,correct,graph_source,tutor_mode,created_at",
        )
        .eq("user_id", user_id)
        .eq("session_id", session_id)
        .eq("course_id", COURSE_ID)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return list(reversed(res.data or []))


def _call_orchestrator(client, token: str, course_id: str, session_id: str) -> dict:
    res = client.get(
        f"/api/v1/orchestrator/next-action?course_id={course_id}&session_id={session_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    if res.status_code != 200:
        raise RuntimeError(f"orchestrator {res.status_code}: {res.text}")
    return res.json()


def _cleanup(
    db,
    user_id: str,
    session_id: str,
    token: Optional[str],
) -> dict:
    deleted: dict[str, int] = {}

    def _del(table: str, **filters) -> None:
        try:
            q = db.table(table).delete()
            for k, v in filters.items():
                q = q.eq(k, v)
            r = q.execute()
            deleted[table] = deleted.get(table, 0) + len(r.data or [])
        except Exception as e:
            deleted[f"{table}_error"] = str(e)

    for col in ("user_id", "student_id"):
        _del("concept_mastery", **{col: user_id})
    _del("learning_events", user_id=user_id)
    _del("cognitive_load_log", student_id=user_id)
    _del("agent_interactions", student_id=user_id)
    _del("engagement_signals", student_id=user_id)
    _del("scheduled_reviews", user_id=user_id)
    _del("student_messages", session_id=session_id)
    _del("student_sessions", id=session_id)
    if token:
        _del("auth_tokens", token=token)
    _del("kapsul_users", id=user_id)

    return deleted


def _assess_links(
    before: dict,
    after: dict,
    turns: list[TurnResult],
    target_concept_id: str,
    orchestrator: dict,
    session_id: str,
) -> list[LinkVerdict]:
    verdicts: list[LinkVerdict] = []

    # L1 — message → learning_event
    new_events = after["learning_events"]
    event_count_delta = after["counts"]["learning_events"] - before["counts"]["learning_events"]
    classifications = [t.classification for t in turns if t.classification]
    has_varied = "incorrect" in classifications and "correct" in classifications
    all_hardcoded_true = (
        new_events
        and all(e.get("correct") is True for e in new_events if e.get("classification") != "not_applicable")
        and "incorrect" in classifications
    )
    null_concept_turns = [t for t in turns if t.classification == "not_applicable" and not t.concept_id]
    if event_count_delta >= len(SCRIPT) and has_varied and not all_hardcoded_true:
        l1_status = "REAL"
        l1_ev = (
            f"{event_count_delta} new events; classifications={classifications}; "
            f"per-turn concept_ids={[t.concept_id for t in turns]}"
        )
    elif event_count_delta > 0:
        l1_status = "TRIVIAL"
        l1_ev = f"events written ({event_count_delta}) but missing varied classifications"
    else:
        l1_status = "BROKEN"
        l1_ev = "no new learning_events rows"
    if null_concept_turns:
        l1_ev += (
            f"; null-concept turns (legit explication): "
            f"{[t.turn for t in null_concept_turns]}"
        )
    verdicts.append(
        LinkVerdict(
            "L1 message→learning_event",
            l1_status,
            before["counts"]["learning_events"],
            after["counts"]["learning_events"],
            l1_ev,
        ),
    )

    # L2 — event → mastery
    before_m = _mastery_for_concept(before["concept_mastery"], target_concept_id)
    after_m = _mastery_for_concept(after["concept_mastery"], target_concept_id)
    b_score = before_m.get("mastery_score") if before_m else None
    a_score = after_m.get("mastery_score") if after_m else None
    b_ec = before_m.get("event_count") if before_m else 0
    a_ec = after_m.get("event_count") if after_m else 0
    incorrect_count = sum(1 for t in turns if t.classification == "incorrect")
    if after_m and a_ec > (b_ec or 0) and a_score is not None:
        if b_score is None or a_score != b_score:
            l2_status = "REAL"
            l2_ev = (
                f"concept {target_concept_id}: mastery {b_score}→{a_score}, "
                f"event_count {b_ec}→{a_ec} ({incorrect_count} incorrect turns)"
            )
        else:
            l2_status = "BROKEN"
            l2_ev = f"mastery unchanged at {a_score} despite {incorrect_count} incorrect"
    elif after_m:
        l2_status = "TRIVIAL"
        l2_ev = f"row exists but no meaningful move: {before_m} → {after_m}"
    else:
        l2_status = "BROKEN"
        l2_ev = "no concept_mastery row for target concept after graded turns"
    verdicts.append(
        LinkVerdict(
            "L2 event→mastery",
            l2_status,
            {"mastery_score": b_score, "event_count": b_ec},
            {"mastery_score": a_score, "event_count": a_ec},
            l2_ev,
        ),
    )

    # L3 — cognitive signal
    load_rows = [
        r for r in after["cognitive_load_log"]
        if r.get("session_id") == session_id
    ]
    load_delta = len(load_rows) - len(
        [r for r in before["cognitive_load_log"] if r.get("session_id") == session_id],
    )
    if load_delta >= len(SCRIPT) and load_rows:
        sample = load_rows[-1]
        l3_status = "REAL"
        l3_ev = (
            f"{load_delta} cognitive_load_log rows for session; "
            f"latest load_zone={sample.get('load_zone')} "
            f"total_load_score={sample.get('total_load_score')}"
        )
    elif load_rows:
        l3_status = "TRIVIAL"
        l3_ev = f"only {len(load_rows)} load row(s), expected one per chat turn"
    else:
        l3_status = "BROKEN"
        l3_ev = "no cognitive_load_log rows for library session"
    verdicts.append(
        LinkVerdict(
            "L3 cognitive_load_log",
            l3_status,
            before["counts"]["cognitive_load_log"],
            after["counts"]["cognitive_load_log"],
            l3_ev,
        ),
    )

    # L4 — orchestrator
    rec = orchestrator.get("recommendation")
    orch_cid = orchestrator.get("concept_id")
    suggested = orchestrator.get("suggested_mode")
    if (
        rec == "suggest_socratic_mode"
        and orch_cid == target_concept_id
        and suggested == SOCRATIC_MODE_KEY
    ):
        l4_status = "REAL"
        l4_ev = (
            f"recommendation={rec}, concept_id={orch_cid}, "
            f"suggested_mode={suggested}, reason={orchestrator.get('reason')}"
        )
    elif rec in ("continue", "no_recommendation", "review_concept"):
        l4_status = "TRIVIAL" if rec == "continue" else "BROKEN"
        l4_ev = (
            f"orchestrator returned {rec} for concept_id={orch_cid}; "
            f"expected suggest_socratic_mode on {target_concept_id}"
        )
    else:
        l4_status = "BROKEN"
        l4_ev = f"unexpected orchestrator payload: {orchestrator}"
    verdicts.append(
        LinkVerdict(
            "L4 orchestrator",
            l4_status,
            "n/a (pre-chain)",
            orchestrator,
            l4_ev,
        ),
    )

    return verdicts


def _causal_assertion(
    target_concept_id: str,
    turns: list[TurnResult],
    after: dict,
    orchestrator: dict,
    session_id: str,
) -> dict:
    incorrect_on_x = [
        t for t in turns
        if t.classification == "incorrect" and t.concept_id == target_concept_id
    ]
    n_incorrect = len(incorrect_on_x)
    events_on_x = [
        e for e in after["learning_events"]
        if e.get("concept_id") == target_concept_id
        and e.get("classification") in ("incorrect", "confused")
        and e.get("session_id") == session_id
    ]
    mastery = _mastery_for_concept(after["concept_mastery"], target_concept_id)
    load_for_session = [
        r for r in after["cognitive_load_log"] if r.get("session_id") == session_id
    ]
    orch_cid = orchestrator.get("concept_id")
    checks = {
        "a_events_on_X": len(events_on_x) >= n_incorrect and n_incorrect >= CONFUSION_MIN_COUNT,
        "b_mastery_moved": mastery is not None and (mastery.get("event_count") or 0) > 0,
        "c_cognitive_log": len(load_for_session) > 0,
        "d_orchestrator_names_X": (
            orchestrator.get("recommendation") == "suggest_socratic_mode"
            and orch_cid == target_concept_id
        ),
    }
    passed = all(checks.values()) and orch_cid == target_concept_id
    return {
        "concept_id": target_concept_id,
        "incorrect_turns": n_incorrect,
        "events_incorrect_on_X": len(events_on_x),
        "orchestrator_concept_id": orch_cid,
        "checks": checks,
        "pass": passed,
        "statement": (
            f"Turns targeting concept {target_concept_id} with {n_incorrect} incorrect "
            f"classifications produced (a) {len(events_on_x)} learning_events rows on X, "
            f"(b) mastery row event_count={mastery.get('event_count') if mastery else None}, "
            f"(c) {len(load_for_session)} cognitive_load_log entries, "
            f"(d) orchestrator recommendation naming {orch_cid}"
        ),
    }


def main() -> int:
    db = get_db()
    if not db:
        print("FAIL: Supabase not configured (SUPABASE_URL + SUPABASE_SERVICE_KEY)")
        return 1

    graph = get_course_graph(db, COURSE_ID)
    if not graph.nodes:
        print(f"FAIL: no P2 concepts for {COURSE_ID}")
        return 1

    concept_ids = {n.id for n in graph.nodes}
    if TARGET_CONCEPT_ID not in concept_ids:
        fallback = next(
            (n for n in graph.nodes if "risque" in n.label.lower() and "change" in n.label.lower()),
            graph.nodes[0],
        )
        print(
            f"WARN: TARGET_CONCEPT_ID {TARGET_CONCEPT_ID} not in graph; "
            f"using {fallback.label} ({fallback.id})",
        )
        ScriptedMistralMock.chat._concept_id = fallback.id
        target_id = fallback.id
        target_label = fallback.label
    else:
        ScriptedMistralMock.chat._concept_id = TARGET_CONCEPT_ID
        target_id = TARGET_CONCEPT_ID
        target_label = TARGET_CONCEPT_LABEL

    print("Day 6 E2E chain — LIVE library chat path")
    print(f"Course: {COURSE_ID} ({len(graph.nodes)} P2 concepts)")
    print(f"Target concept: {target_label} ({target_id})")
    print(
        "Join keys: learning_events.user_id; "
        "concept_mastery user_id+student_id; cognitive_load_log.student_id",
    )

    user_id, token = _create_ephemeral_student(db)
    session_id = f"day6-e2e-{uuid.uuid4().hex[:8]}"
    doc_id = _find_finance_document(db)
    lib_create_student_session(session_id, [doc_id])
    print(f"Ephemeral student: {user_id}")
    print(f"Session: {session_id} (doc {doc_id})")

    before = _snapshot(db, user_id, session_id)
    _print_block("BEFORE-state snapshot", before)

    import server as srv

    original_client = srv.client
    srv.client = ScriptedMistralMock(target_id, target_label)
    ScriptedMistralMock.chat._concept_id = target_id
    ScriptedMistralMock.chat._concept_label = target_label

    from fastapi.testclient import TestClient

    http = TestClient(srv.app)
    turn_results: list[TurnResult] = []
    history: list[dict] = []

    try:
        for i, spec in enumerate(SCRIPT, start=1):
            status, _body = _post_library_turn(http, session_id, token, spec, history)
            events = _latest_events_for_session(db, user_id, session_id, limit=i)
            ev = events[-1] if len(events) >= i else (events[-1] if events else None)
            tr = TurnResult(
                turn=i,
                mode=spec.mode,
                message=spec.message[:80],
                http_status=status,
                classification=ev.get("classification") if ev else None,
                concept_id=ev.get("concept_id") if ev else None,
                graph_source=ev.get("graph_source") if ev else None,
                correct=ev.get("correct") if ev else None,
                event_id=ev.get("id") if ev else None,
                error=None if status == 200 else f"HTTP {status}",
            )
            turn_results.append(tr)
            history.append({"role": "user", "content": spec.message})
            history.append({"role": "assistant", "content": "Réponse tutor de test."})
            print(
                f"Turn {i} [{spec.mode}]: http={status} "
                f"clf={tr.classification} concept={tr.concept_id} "
                f"src={tr.graph_source} correct={tr.correct}",
            )
            if status != 200:
                print(f"  FAIL body snippet: {_body[:300]}")

        after = _snapshot(db, user_id, session_id)
        orchestrator = _call_orchestrator(http, token, COURSE_ID, session_id)

        _print_block("Per-turn capture", [t.__dict__ for t in turn_results])
        _print_block("AFTER-state snapshot", after)
        _print_block("Orchestrator JSON", orchestrator)

        verdicts = _assess_links(
            before, after, turn_results, target_id, orchestrator, session_id,
        )
        causal = _causal_assertion(target_id, turn_results, after, orchestrator, session_id)

        print("\n=== Per-link verdicts ===")
        print(f"{'Link':<28} {'Status':<8} Before → After  Evidence")
        print("-" * 100)
        for v in verdicts:
            print(f"{v.link:<28} {v.status:<8} {v.before!s:.60} → {v.after!s:.60}")
            print(f"  {v.evidence}")

        trivial_links = [v.link for v in verdicts if v.status == "TRIVIAL"]
        broken_links = [v.link for v in verdicts if v.status == "BROKEN"]

        print("\n=== Causal assertion ===")
        print(causal["statement"])
        print(f"Checks: {json.dumps(causal['checks'], indent=2)}")
        print(f"CAUSAL ASSERTION: {'PASS' if causal['pass'] else 'FAIL'}")
        if orchestrator.get("concept_id") != target_id:
            print(
                f"FINDING: orchestrator concept_id {orchestrator.get('concept_id')} "
                f"≠ driven concept {target_id} — chain not fully connected",
            )

        if trivial_links:
            print(f"\nTRIVIAL links (do not count as pass): {trivial_links}")
        if broken_links:
            print(f"BROKEN links: {broken_links}")

    finally:
        srv.client = original_client

    after_cleanup_snap = _snapshot(db, user_id, session_id)
    cleanup = _cleanup(db, user_id, session_id, token)
    final_snap = _snapshot(db, user_id, session_id)

    _print_block("Cleanup deleted counts", cleanup)
    _print_block("Final counts (expect 0)", final_snap["counts"])

    cleanup_ok = (
        final_snap["counts"]["learning_events"] == 0
        and final_snap["counts"]["concept_mastery"] == 0
        and final_snap["counts"]["cognitive_load_log"] == 0
    )
    print(f"\nCleanup confirmation: {'OK — baseline restored' if cleanup_ok else 'INCOMPLETE'}")

    all_real = all(v.status == "REAL" for v in verdicts)
    chain_real = causal["pass"] and all_real and cleanup_ok

    print("\n=== ONE-LINE VERDICT ===")
    if chain_real:
        print("Day 6 end-to-end chain: REAL — all links exercised with evidence.")
    elif trivial_links:
        print(
            f"Day 6 end-to-end chain: NOT REAL — "
            f"{', '.join(trivial_links)} only TRIVIAL (plumbing without signal).",
        )
    else:
        print(
            f"Day 6 end-to-end chain: NOT REAL — broken at "
            f"{', '.join(broken_links) or 'causal assertion'}.",
        )

    return 0 if chain_real else 1


if __name__ == "__main__":
    raise SystemExit(main())
