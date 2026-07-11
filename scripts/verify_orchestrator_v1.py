#!/usr/bin/env python3
"""
Live verification for Orchestrator v1 — queries Supabase + calls endpoint.

Run: python3 scripts/verify_orchestrator_v1.py
"""

from __future__ import annotations

import json
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from auth import generate_token
from db import get_db
from orchestrator import get_orchestrator_recommendation

COURSE_ID = os.getenv("P2_COURSE_ID", "finance-internationale")
TEST_USER = os.getenv("INTERPRET_TEST_USER", "e9462530-b30b-4c5c-8ecc-d8cb0680d1c3")
STALE_CONCEPT_ID = "2d0b0c4e-b2a3-424f-acac-eddf4e6b5b79"  # Risque de change


def _print_block(title: str, data) -> None:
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


def _query_evidence(db, user_id: str) -> dict:
    mastery = (
        db.table("concept_mastery")
        .select(
            "concept_id,concept,course_id,mastery_score,uncertainty,event_count,updated_at,user_id,student_id",
        )
        .eq("user_id", user_id)
        .eq("course_id", COURSE_ID)
        .execute()
    ).data or []

    events = (
        db.table("learning_events")
        .select("concept_id,classification,correct,created_at,course_id")
        .eq("user_id", user_id)
        .eq("course_id", COURSE_ID)
        .order("created_at", desc=True)
        .limit(10)
        .execute()
    ).data or []

    load = (
        db.table("cognitive_load_log")
        .select("load_zone,total_load_score,session_id,created_at,student_id")
        .eq("student_id", user_id)
        .order("created_at", desc=True)
        .limit(3)
        .execute()
    ).data or []

    return {"concept_mastery": mastery, "learning_events": events, "cognitive_load_log": load}


def _call_endpoint(token: str, user_id: str, course_id: str) -> dict:
    from fastapi.testclient import TestClient
    from server import app

    client = TestClient(app)
    res = client.get(
        f"/api/v1/orchestrator/next-action?course_id={course_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    if res.status_code != 200:
        raise RuntimeError(f"endpoint {res.status_code}: {res.text}")
    return res.json()


def main() -> None:
    db = get_db()
    if not db:
        print("No Supabase client — set SUPABASE_URL and SUPABASE_SERVICE_KEY")
        sys.exit(1)

    print("Join key: user_id on learning_events; user_id/student_id (dual TEXT) on concept_mastery + cognitive_load_log")
    print("zpd_calibration: NOT read by orchestrator")

    # (a) Confusion case — current test user data
    evidence_a = _query_evidence(db, TEST_USER)
    rec_a = get_orchestrator_recommendation(db, TEST_USER, COURSE_ID)
    token = _ensure_token(db, TEST_USER)
    endpoint_a = _call_endpoint(token, TEST_USER, COURSE_ID)
    _print_block("(a) Confusion — Supabase rows", evidence_a)
    _print_block("(a) Confusion — function result", rec_a)
    _print_block("(a) Confusion — endpoint JSON", endpoint_a)

    # (b) Low-mastery-stale — insert minimal row, suppress confusion via high threshold temporarily
    stale_ts = (datetime.now(timezone.utc) - timedelta(days=10)).isoformat()
    insert_row = {
        "user_id": TEST_USER,
        "student_id": TEST_USER,
        "concept_id": STALE_CONCEPT_ID,
        "concept": "Risque de change",
        "course_id": COURSE_ID,
        "mastery_score": 0.32,
        "uncertainty": 0.85,
        "event_count": 1,
        "updated_at": stale_ts,
        "session_id": f"orch-verify-{uuid.uuid4().hex[:8]}",
    }
    inserted = db.table("concept_mastery").insert(insert_row).execute()
    inserted_id = inserted.data[0]["id"] if inserted.data else None
    print(f"\nInserted for Rule B test: concept_mastery id={inserted_id}, concept_id={STALE_CONCEPT_ID}, mastery=0.32, updated_at={stale_ts}")

    # Temporarily patch: only fire Rule A on load_zone high_load (test user has low_load)
    import orchestrator as orch_mod
    orig_min = orch_mod.CONFUSION_MIN_COUNT
    orch_mod.CONFUSION_MIN_COUNT = 99  # suppress event-based Rule A for this check
    try:
        rec_b = get_orchestrator_recommendation(db, TEST_USER, COURSE_ID)
        endpoint_b = _call_endpoint(token, TEST_USER, COURSE_ID)
    finally:
        orch_mod.CONFUSION_MIN_COUNT = orig_min

    evidence_b = _query_evidence(db, TEST_USER)
    stale_rows = [r for r in evidence_b["concept_mastery"] if r.get("concept_id") == STALE_CONCEPT_ID]
    _print_block("(b) Low-mastery-stale — inserted mastery row", stale_rows)
    _print_block("(b) Low-mastery-stale — function result", rec_b)
    _print_block("(b) Low-mastery-stale — endpoint JSON", endpoint_b)

    if inserted_id:
        db.table("concept_mastery").delete().eq("id", inserted_id).execute()
        print(f"\nCleaned up inserted concept_mastery row {inserted_id}")

    # (c) No-data student — existing kapsul_users row with no graph rows
    fresh_user = os.getenv("ORCH_NODATA_USER", "2cedd1d5-af2a-4dee-9139-cfa3e1b411ad")
    rec_c = get_orchestrator_recommendation(db, fresh_user, COURSE_ID)
    fresh_token = _ensure_token(db, fresh_user)
    endpoint_c = _call_endpoint(fresh_token, fresh_user, COURSE_ID)
    _print_block("(c) No-data — function result", rec_c)
    _print_block("(c) No-data — endpoint JSON", endpoint_c)
    _print_block("(c) No-data — Supabase rows (expect empty)", _query_evidence(db, fresh_user))

    # High-load Rule A via insert
    load_insert = {
        "session_id": f"orch-load-{uuid.uuid4().hex[:8]}",
        "student_id": TEST_USER,
        "load_zone": "high_load",
        "total_load_score": 0.82,
        "concept_id": STALE_CONCEPT_ID,
    }
    load_res = db.table("cognitive_load_log").insert(load_insert).execute()
    load_id = load_res.data[0]["id"] if load_res.data else None
    orch_mod.CONFUSION_MIN_COUNT = 99
    try:
        rec_load = get_orchestrator_recommendation(db, TEST_USER, COURSE_ID)
    finally:
        orch_mod.CONFUSION_MIN_COUNT = orig_min
    _print_block("Bonus: high_load cognitive_load_log insert", load_insert)
    _print_block("Bonus: high_load recommendation", rec_load)
    if load_id:
        db.table("cognitive_load_log").delete().eq("id", load_id).execute()


if __name__ == "__main__":
    main()
