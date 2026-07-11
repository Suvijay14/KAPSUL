#!/usr/bin/env python3
"""Supplemental live audit queries — monday-demo, weakness, mastery before/after."""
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

from auth import login_user, register_user
from db import get_db
from db_library import lib_create_student_session, lib_get_indexed_documents
from learning_engine import compute_learning_state
from orchestrator import get_orchestrator_recommendation
from weakness_engine import compute_weakness_band

API = "http://127.0.0.1:8000"
COURSE = "finance-internationale"
TARGET = "2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79"


def j(x):
    return json.dumps(x, indent=2, default=str)


def main() -> None:
    db = get_db()

    print("=== MONDAY-DEMO STUDENT ===")
    login = login_user("monday-demo@kapsul.local", "monday-demo-2026")
    if login.get("success"):
        uid = login["user_id"]
        token = login.get("token")
        print(f"user_id: {uid}")
        state = compute_learning_state(db, uid)
        print(
            "learning_state:",
            j(
                {
                    "overall_mastery": state.get("overall_mastery"),
                    "mastery_source": state.get("mastery_source"),
                    "cognitive_load": state.get("cognitive_load"),
                    "cognitive_load_default": state.get("cognitive_load_default"),
                    "defaults_used": state.get("defaults_used"),
                    "zpd_state": state.get("zpd_state"),
                    "zpd_default": state.get("zpd_default"),
                }
            ),
        )
        cl_rows = (
            db.table("cognitive_load_log")
            .select("id", count="exact")
            .eq("student_id", uid)
            .execute()
        )
        print(f"cognitive_load_log rows for monday-demo: {cl_rows.count}")
        orch = get_orchestrator_recommendation(db, uid, COURSE)
        print("orchestrator:", j(orch))
        if token:
            hres = httpx.get(
                f"{API}/api/v1/learning-state",
                headers={"Authorization": f"Bearer {token}"},
                timeout=15,
            )
            print(f"GET /api/v1/learning-state HTTP {hres.status_code}")
            print(hres.text[:2000])
            ores = httpx.get(
                f"{API}/api/v1/orchestrator/next-action?course_id={COURSE}",
                headers={"Authorization": f"Bearer {token}"},
                timeout=15,
            )
            print(f"GET orchestrator HTTP {ores.status_code}")
            print(ores.text)
    else:
        print("monday-demo login failed:", login)

    print("\n=== WEAKNESS ENGINE ===")
    we_total = (
        db.table("concept_weakness_evidence").select("id", count="exact").execute()
    )
    print(f"row count: {we_total.count}")
    samples = (
        db.table("concept_weakness_evidence")
        .select("*")
        .order("updated_at", desc=True)
        .limit(5)
        .execute()
    )
    print("5 samples:", j(samples.data))
    all_we = db.table("concept_weakness_evidence").select("*").execute()
    usable_turn = 0
    usable_phrase = 0
    chat_only_capped = 0
    rule_violations = 0
    for row in (all_we.data or []):
        ev = row.get("evidence") or []
        n_fails = sum(
            1
            for item in ev
            if (item or {}).get("type")
            in ("incorrect", "confused", "partially_correct")
        )
        has_turn = any((item or {}).get("turn_id") for item in ev)
        has_phrase = any((item or {}).get("trigger_phrase") for item in ev)
        if has_turn:
            usable_turn += 1
        if has_phrase:
            usable_phrase += 1
        band = compute_weakness_band(float(row.get("weakness_score") or 0), n_fails)
        if n_fails == 0 and band not in ("none", "low"):
            rule_violations += 1
        if n_fails == 0 and float(row.get("weakness_score") or 0) > 0:
            chat_only_capped += 1
    print(f"rows with turn_id in evidence: {usable_turn}/{we_total.count}")
    print(f"rows with trigger_phrase in evidence: {usable_phrase}/{we_total.count}")
    print(f"chat-only rows (score>0, 0 failed_checks): {chat_only_capped}")
    print(f"band rule violations (0 fails, band>low): {rule_violations}")
    try:
        db.table("concept_weakness_evidence").select("user_id").limit(1).execute()
        print("user_id column: EXISTS (bad)")
    except Exception as e:
        print(f"user_id column absent: {str(e)[:100]}")

    wts = (
        db.table("weakness_turn_signals").select("id", count="exact").execute()
    )
    print(f"weakness_turn_signals rows: {wts.count}")
    if wts.count:
        wts_sample = (
            db.table("weakness_turn_signals")
            .select("turn_id,trigger_phrase,signal_type,weight,created_at")
            .order("created_at", desc=True)
            .limit(5)
            .execute()
        )
        print("weakness_turn_signals sample:", j(wts_sample.data))

    print("\n=== LIVE MASTERY BEFORE/AFTER ===")
    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    email = f"audit-live-{tag}@kapsul.test"
    password = "Audit2026!"
    reg = register_user(email, password, f"Audit Live {tag}", "SKEMA Test")
    uid = reg["user_id"]
    token = reg.get("token") or login_user(email, password).get("token")
    print(f"cold user: {email} id={uid}")
    docs = lib_get_indexed_documents()
    doc_ids = [d["id"] for d in (docs or [])[:1]]
    sid = f"audit-live-{uuid.uuid4().hex[:8]}"
    lib_create_student_session(sid, doc_ids, user_id=uid)
    print(f"session: {sid} docs={doc_ids}")

    def mastery():
        r = (
            db.table("concept_mastery")
            .select("*")
            .eq("user_id", uid)
            .eq("concept_id", TARGET)
            .limit(1)
            .execute()
        )
        return (r.data or [None])[0]

    def cl_cnt():
        return (
            db.table("cognitive_load_log")
            .select("id", count="exact")
            .eq("student_id", uid)
            .execute()
        ).count or 0

    before_m = mastery()
    before_cl = cl_cnt()
    print("BEFORE mastery:", j(before_m) if before_m else "null")
    print(f"BEFORE cl count: {before_cl}")

    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "message": (
            "En mode vérification : qu'est-ce que le risque de change ? "
            "Je pense que c'est uniquement lié aux taux d'intérêt, pas aux devises."
        ),
        "mode": "verification",
        "history": [],
    }
    res = httpx.post(
        f"{API}/api/library/chat/{sid}",
        json=payload,
        headers=headers,
        timeout=180,
    )
    print(f"chat HTTP {res.status_code}")
    learning_ev = None
    for line in res.text.split("\n"):
        if line.startswith("data: ") and "learning_event" in line:
            try:
                d = json.loads(line[6:])
                learning_ev = d.get("learning_event")
            except Exception:
                pass
    print("learning_event from stream:", j(learning_ev) if learning_ev else "not found")

    after_m = mastery()
    after_cl = cl_cnt()
    after_le = (
        db.table("learning_events")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", desc=True)
        .limit(2)
        .execute()
    )
    print("AFTER mastery:", j(after_m) if after_m else "null")
    print(f"AFTER cl count: {before_cl} -> {after_cl}")
    print("AFTER events:", j(after_le.data))
    if before_m and after_m:
        print(
            f"DELTA mastery_score: "
            f"{float(after_m['mastery_score']) - float(before_m['mastery_score']):+.3f}"
        )
    elif after_m:
        print(f"NEW row mastery_score: {after_m['mastery_score']}")
    else:
        print("NO MASTERY CHANGE")

    after_state = compute_learning_state(db, uid)
    print(
        "AFTER learning_state cognitive:",
        j(
            {
                "cognitive_load": after_state.get("cognitive_load"),
                "cognitive_load_default": after_state.get("cognitive_load_default"),
                "defaults_used": after_state.get("defaults_used"),
            }
        ),
    )
    orch2 = get_orchestrator_recommendation(db, uid, COURSE, session_id=sid)
    print("AFTER orchestrator:", j(orch2))

    gs: dict[str, int] = {}
    for r in (db.table("learning_events").select("graph_source").execute().data or []):
        k = r.get("graph_source") or "NULL"
        gs[k] = gs.get(k, 0) + 1
    print("\ngraph_source distribution:", gs)

    zpd_lib = [
        r
        for r in (db.table("zpd_calibration").select("*").execute().data or [])
        if r.get("student_id")
    ]
    print(f"zpd_calibration with student_id set: {len(zpd_lib)}")


if __name__ == "__main__":
    main()
