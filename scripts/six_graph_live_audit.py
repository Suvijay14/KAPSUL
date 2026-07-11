#!/usr/bin/env python3
"""Live six-graph evidence audit — read-only, no fixes."""
from __future__ import annotations

import json
import os
import re
import sys
import uuid
from collections import Counter
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

import httpx

from auth import login_user, register_user
from db import get_db
from db_library import lib_create_student_session, lib_get_indexed_documents
from learning_engine import compute_learning_state
from orchestrator import get_orchestrator_recommendation

COURSE = "finance-internationale"
TARGET_CONCEPT = "2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79"
API = os.getenv("COLD_TEST_API", "http://127.0.0.1:8000")
UUID_PAT = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.I,
)


def j(x):
    return json.dumps(x, indent=2, default=str)


def section(title: str) -> None:
    print("\n" + "=" * 70)
    print(title)
    print("=" * 70)


def main() -> int:
    db = get_db()
    if not db:
        print("FATAL: Supabase not configured")
        return 1

    report: dict = {}

    # ── GRAPH 1 ──────────────────────────────────────────────────────────
    section("GRAPH 1 — Knowledge Map")
    c_res = (
        db.table("concepts")
        .select("id,label,course_id", count="exact")
        .eq("course_id", COURSE)
        .execute()
    )
    concept_count = c_res.count or len(c_res.data or [])
    sample_concepts = (
        db.table("concepts")
        .select("id,label,course_id,created_at")
        .eq("course_id", COURSE)
        .limit(5)
        .execute()
    )
    all_c = db.table("concepts").select("id").eq("course_id", COURSE).execute()
    course_ids = {r["id"] for r in (all_c.data or [])}
    all_rels = (
        db.table("concept_relations")
        .select("id,source_id,target_id,relation_type,weight")
        .execute()
    )
    course_rels = [
        r for r in (all_rels.data or [])
        if r.get("source_id") in course_ids and r.get("target_id") in course_ids
    ]
    rel_count = len(course_rels)
    sample_rels_data = course_rels[:5]
    non_uuid = [
        r["id"]
        for r in (all_c.data or [])
        if not UUID_PAT.match(str(r.get("id", "")))
    ]
    print(f"concepts count ({COURSE}): {concept_count}")
    print("Sample concepts:", j(sample_concepts.data))
    print(f"concept_relations count (in-course): {rel_count}")
    print("Sample relations:", j(sample_rels_data))
    print(f"Non-UUID concept ids: {len(non_uuid)}")
    report["graph1"] = {
        "concept_count": concept_count,
        "relation_count": rel_count,
        "non_uuid_concepts": len(non_uuid),
        "sample_concepts": sample_concepts.data,
        "sample_relations": sample_rels_data,
    }

    # ── GRAPH 3 ──────────────────────────────────────────────────────────
    section("GRAPH 3 — Learning Events")
    le_total = db.table("learning_events").select("id", count="exact").execute()
    total_le = le_total.count or 0
    print(f"Total rows: {total_le}")

    all_events: list[dict] = []
    offset = 0
    while True:
        batch = (
            db.table("learning_events")
            .select(
                "classification,concept_id,correct,graph_source,turn_id,created_at,user_id"
            )
            .range(offset, offset + 999)
            .execute()
        )
        rows = batch.data or []
        if not rows:
            break
        all_events.extend(rows)
        if len(rows) < 1000:
            break
        offset += 1000

    clf_dist = Counter((r.get("classification") or "NULL") for r in all_events)
    print("Classification distribution:")
    for k, v in clf_dist.most_common():
        print(f"  {k}: {v}")

    n = len(all_events) or 1
    null_concept = sum(1 for r in all_events if not r.get("concept_id"))
    not_applicable = sum(
        1 for r in all_events if (r.get("classification") or "") == "not_applicable"
    )
    gradable = sum(
        1
        for r in all_events
        if r.get("concept_id")
        and (r.get("classification") or "")
        not in ("", "not_applicable", "NULL")
    )
    with_turn = sum(1 for r in all_events if r.get("turn_id"))
    hardcoded = [
        r
        for r in all_events
        if r.get("correct") is True
        and (r.get("classification") or "") in ("not_applicable", "", None)
    ]

    print(f"concept_id NULL: {null_concept}/{n} = {100 * null_concept / n:.1f}%")
    print(
        f"not_applicable: {not_applicable}/{n} = {100 * not_applicable / n:.1f}%"
    )
    print(
        f"concept_id + gradable clf: {gradable}/{n} = {100 * gradable / n:.1f}%"
    )
    print(f"correct=true + not_applicable: {len(hardcoded)}")
    print(f"turn_id populated: {with_turn}/{n} = {100 * with_turn / n:.1f}%")

    earliest_with = (
        db.table("learning_events")
        .select("id,created_at,turn_id")
        .not_.is_("turn_id", "null")
        .order("created_at")
        .limit(3)
        .execute()
    )
    latest_without = (
        db.table("learning_events")
        .select("id,created_at,turn_id")
        .is_("turn_id", "null")
        .order("created_at", desc=True)
        .limit(3)
        .execute()
    )
    print("Earliest WITH turn_id:", j(earliest_with.data))
    print("Latest WITHOUT turn_id:", j(latest_without.data))

    sample_le = (
        db.table("learning_events")
        .select(
            "user_id,concept_id,classification,graph_source,turn_id,created_at,correct"
        )
        .order("created_at", desc=True)
        .limit(5)
        .execute()
    )
    print("5 recent rows:", j(sample_le.data))

    users_le = Counter(r.get("user_id") for r in all_events if r.get("user_id"))
    top_user = users_le.most_common(1)[0][0] if users_le else None

    report["graph3"] = {
        "total": total_le,
        "classification_dist": dict(clf_dist),
        "null_concept_pct": round(100 * null_concept / n, 1),
        "not_applicable_pct": round(100 * not_applicable / n, 1),
        "gradable_pct": round(100 * gradable / n, 1),
        "hardcoded_correct_true_na": len(hardcoded),
        "turn_id_pct": round(100 * with_turn / n, 1),
        "cutover_earliest_with_turn_id": earliest_with.data,
        "cutover_latest_without_turn_id": latest_without.data,
        "sample_rows": sample_le.data,
        "top_user": top_user,
    }

    # ── GRAPH 2 ──────────────────────────────────────────────────────────
    section("GRAPH 2 — Mastery")
    cm_total = db.table("concept_mastery").select("id", count="exact").execute()
    sample_cm = (
        db.table("concept_mastery")
        .select(
            "user_id,student_id,concept_id,mastery_score,uncertainty,event_count,updated_at"
        )
        .order("updated_at", desc=True)
        .limit(5)
        .execute()
    )
    all_cm = db.table("concept_mastery").select("user_id,student_id").execute()
    mm_all = sum(
        1
        for r in (all_cm.data or [])
        if r.get("user_id")
        and r.get("student_id")
        and str(r["user_id"]) != str(r["student_id"])
    )
    rm_total = db.table("relation_mastery").select("id", count="exact").execute()
    print(f"concept_mastery rows: {cm_total.count}")
    print("Sample:", j(sample_cm.data))
    print(f"user_id != student_id mismatches: {mm_all}")
    print(f"relation_mastery rows: {rm_total.count}")
    report["graph2"] = {
        "concept_mastery_count": cm_total.count,
        "relation_mastery_count": rm_total.count,
        "mismatches": mm_all,
        "sample": sample_cm.data,
    }

    # ── GRAPH 4 ──────────────────────────────────────────────────────────
    section("GRAPH 4 — Psychopedagogical")
    cl_total = db.table("cognitive_load_log").select("id", count="exact").execute()
    print(f"cognitive_load_log total: {cl_total.count}")
    sample_cl = (
        db.table("cognitive_load_log")
        .select(
            "student_id,session_id,load_zone,total_load_score,response_time_ms,error_count,retry_count,session_duration_s,created_at"
        )
        .order("created_at", desc=True)
        .limit(5)
        .execute()
    )
    print("5 sample cognitive_load_log:", j(sample_cl.data))

    # library sessions only
    lib_sessions = (
        db.table("student_sessions").select("id").limit(500).execute()
    )
    lib_ids = {r["id"] for r in (lib_sessions.data or [])}
    cl_all = (
        db.table("cognitive_load_log")
        .select("session_id")
        .execute()
    )
    lib_cl = sum(
        1 for r in (cl_all.data or []) if r.get("session_id") in lib_ids
    )
    print(f"cognitive_load_log tied to library student_sessions: {lib_cl}")

    zpd_total = db.table("zpd_calibration").select("id", count="exact").execute()
    sample_zpd = (
        db.table("zpd_calibration")
        .select("*")
        .order("last_updated", desc=True)
        .limit(5)
        .execute()
    )
    print(f"zpd_calibration total: {zpd_total.count}")
    print("Sample zpd:", j(sample_zpd.data))

    report["graph4"] = {
        "cognitive_load_log_count": cl_total.count,
        "library_session_cl_rows": lib_cl,
        "sample_cl": sample_cl.data,
        "zpd_count": zpd_total.count,
        "sample_zpd": sample_zpd.data,
    }

    # learning state for top user or monday-demo
    section("GRAPH 4b — learning-state READ path")
    demo_login = login_user("monday-demo@kapsul.local", "monday-demo-2026")
    demo_uid = demo_login.get("user", {}).get("id") if demo_login.get("success") else None
    read_uid = demo_uid or top_user
    if read_uid:
        state = compute_learning_state(db, read_uid)
        print(f"compute_learning_state for {read_uid}:")
        print(j({
            "cognitive_load": state.get("cognitive_load"),
            "cognitive_load_default": state.get("cognitive_load_default"),
            "defaults_used": state.get("defaults_used"),
            "zpd_state": state.get("zpd_state"),
            "overall_mastery": state.get("overall_mastery"),
            "mastery_source": state.get("mastery_source"),
            "signals_computed": state.get("signals_computed"),
        }))
        report["graph4"]["learning_state"] = {
            "user_id": read_uid,
            "cognitive_load": state.get("cognitive_load"),
            "cognitive_load_default": state.get("cognitive_load_default"),
            "defaults_used": state.get("defaults_used"),
        }

    # ── WEAKNESS ─────────────────────────────────────────────────────────
    section("WEAKNESS ENGINE")
    try:
        we_total = (
            db.table("concept_weakness_evidence")
            .select("id", count="exact")
            .execute()
        )
        we_count = we_total.count or 0
        sample_we = (
            db.table("concept_weakness_evidence")
            .select("*")
            .order("updated_at", desc=True)
            .limit(5)
            .execute()
        )
        print(f"concept_weakness_evidence rows: {we_count}")
        print("5 samples:", j(sample_we.data))

        # evidence quality
        all_we = (
            db.table("concept_weakness_evidence")
            .select("evidence,failed_checks,band,source")
            .execute()
        )
        usable_turn = 0
        chat_only = 0
        rule_violations = 0
        for row in (all_we.data or []):
            ev = row.get("evidence") or []
            if isinstance(ev, str):
                try:
                    ev = json.loads(ev)
                except Exception:
                    ev = []
            has_turn = any(
                (item or {}).get("turn_id") for item in (ev if isinstance(ev, list) else [])
            )
            if has_turn:
                usable_turn += 1
            if (row.get("source") or "") == "chat_only":
                chat_only += 1
            fc = row.get("failed_checks") or 0
            band = (row.get("band") or "").lower()
            if fc == 0 and band not in ("", "low", "none"):
                rule_violations += 1
        print(f"Rows with turn_id in evidence: {usable_turn}/{we_count}")
        print(f"chat_only source rows: {chat_only}")
        print(f"Rule violations (0 failed_checks, band > low): {rule_violations}")

        # test user_id column does NOT exist
        try:
            db.table("concept_weakness_evidence").select("user_id").limit(1).execute()
            print("WARNING: user_id column exists (unexpected)")
        except Exception as e:
            print(f"user_id column absent (expected): {str(e)[:120]}")

        report["weakness"] = {
            "count": we_count,
            "usable_turn_id_evidence": usable_turn,
            "chat_only_rows": chat_only,
            "rule_violations": rule_violations,
            "samples": sample_we.data,
        }
    except Exception as e:
        print(f"weakness query failed: {e}")
        report["weakness"] = {"error": str(e)}

    # ── ORCHESTRATOR ─────────────────────────────────────────────────────
    section("ORCHESTRATOR")
    orch_uid = read_uid or top_user
    if orch_uid:
        orch = get_orchestrator_recommendation(db, orch_uid, COURSE)
        print(f"get_orchestrator_recommendation({orch_uid}, {COURSE}):")
        print(j(orch))
        report["orchestrator"] = orch

    # ── GRAPHS 5 & 6 tables check ────────────────────────────────────────
    section("GRAPHS 5 & 6 — deferred check")
    g5_tables = [
        "metacognitive_insights",
        "student_goals",
        "reflection_memory",
        "recurring_errors",
    ]
    g6_tables = ["competencies", "career_skills", "skill_gaps"]
    for t in g5_tables + g6_tables:
        try:
            r = db.table(t).select("id", count="exact").limit(1).execute()
            print(f"  {t}: EXISTS count={r.count}")
        except Exception as e:
            print(f"  {t}: NOT FOUND ({str(e)[:80]})")
    report["graph5_6"] = "no tables found (expected)"

    # ── LIVE mastery before/after (cold user) ─────────────────────────────
    section("GRAPH 2 LIVE — mastery before/after verification turn")
    try:
        health = httpx.get(f"{API}/api/health", timeout=10)
        print(f"API health: {health.status_code} {health.text[:200]}")
    except Exception as e:
        print(f"API unreachable at {API}: {e}")
        report["mastery_live"] = {"error": str(e)}
        _print_summary(report)
        return 0

    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    email = f"audit-{tag}@kapsul.test"
    password = "Audit2026!"
    reg = register_user(email, password, f"Audit {tag}", "SKEMA Test")
    if not reg.get("success"):
        print(f"Cold user registration failed: {reg.get('error')}")
        report["mastery_live"] = {"error": reg.get("error")}
        _print_summary(report)
        return 0

    user_id = reg["user"]["id"]
    token = reg.get("token") or login_user(email, password).get("token")
    print(f"Cold user: {email} id={user_id}")

    docs = lib_get_indexed_documents()
    doc_ids = [d["id"] for d in (docs or [])[:2]]
    if not doc_ids:
        print("No indexed documents — skipping live chat test")
        report["mastery_live"] = {"skipped": "no docs"}
        _print_summary(report)
        return 0

    sess = lib_create_student_session(user_id, doc_ids, title="audit-session")
    session_id = sess["id"]
    print(f"Session: {session_id}")

    def mastery_row():
        r = (
            db.table("concept_mastery")
            .select("*")
            .eq("user_id", user_id)
            .eq("concept_id", TARGET_CONCEPT)
            .limit(1)
            .execute()
        )
        return (r.data or [None])[0]

    def cl_count():
        r = (
            db.table("cognitive_load_log")
            .select("id", count="exact")
            .eq("student_id", user_id)
            .execute()
        )
        return r.count or 0

    before_m = mastery_row()
    before_cl = cl_count()
    print("BEFORE mastery:", j(before_m) if before_m else "null")
    print(f"BEFORE cognitive_load_log count: {before_cl}")

    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "message": "En vérification : explique la couverture contre le risque de change et donne un mauvais exemple volontairement.",
        "mode": "verification",
        "history": [],
        "enabled_sources": [],
    }
    try:
        res = httpx.post(
            f"{API}/api/library/chat/{session_id}",
            json=payload,
            headers=headers,
            timeout=120,
        )
        print(f"Library chat status: {res.status_code}")
        print(f"Response snippet: {res.text[:500]}")
    except Exception as e:
        print(f"Chat failed: {e}")
        report["mastery_live"] = {"error": str(e)}
        _print_summary(report)
        return 0

    after_m = mastery_row()
    after_cl = cl_count()
    after_le = (
        db.table("learning_events")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(3)
        .execute()
    )
    print("AFTER mastery:", j(after_m) if after_m else "null")
    print(f"AFTER cognitive_load_log count: {before_cl} -> {after_cl}")
    print("Recent learning_events:", j(after_le.data))

    if before_m and after_m:
        delta = float(after_m.get("mastery_score", 0)) - float(
            before_m.get("mastery_score", 0)
        )
        print(f"Mastery delta: {delta:+.3f}")
    elif after_m and not before_m:
        print(f"New mastery row created: {after_m.get('mastery_score')}")
    else:
        print("NO mastery change detected")

    after_state = compute_learning_state(db, user_id)
    print("AFTER learning_state:", j({
        "cognitive_load": after_state.get("cognitive_load"),
        "cognitive_load_default": after_state.get("cognitive_load_default"),
        "defaults_used": after_state.get("defaults_used"),
    }))

    orch2 = get_orchestrator_recommendation(db, user_id, COURSE, session_id=session_id)
    print("AFTER orchestrator:", j(orch2))

    report["mastery_live"] = {
        "user_id": user_id,
        "session_id": session_id,
        "before_mastery": before_m,
        "after_mastery": after_m,
        "before_cl": before_cl,
        "after_cl": after_cl,
        "after_events": after_le.data,
        "after_learning_state": {
            "cognitive_load": after_state.get("cognitive_load"),
            "cognitive_load_default": after_state.get("cognitive_load_default"),
        },
        "after_orchestrator": orch2,
    }

    _print_summary(report)
    return 0


def _print_summary(report: dict) -> None:
    section("AUDIT SUMMARY JSON")
    print(j(report))


if __name__ == "__main__":
    raise SystemExit(main())
