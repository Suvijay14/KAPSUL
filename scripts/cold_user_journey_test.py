#!/usr/bin/env python3
"""Cold first-time-user journey — no seeding."""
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

from auth import get_onboarding_status, register_user, update_onboarding
from db import get_db
from db_library import lib_create_student_session, lib_get_indexed_documents

API = os.getenv("COLD_TEST_API", "http://127.0.0.1:8000")
COURSE_ID = os.getenv("P2_COURSE_ID", "finance-internationale")
TARGET = "Risque de change"


def main() -> int:
    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S") + uuid.uuid4().hex[:4]
    email = f"eric-cold-{tag}@kapsul.test"
    password = "ColdTest2026!"
    full_name = f"Eric Cold {tag[:8]}"

    report: dict = {"steps": {}, "errors": [], "user": {"email": email}}

    def step(name: str, ok: bool, detail: str, extra: dict | None = None) -> None:
        report["steps"][name] = {"pass": ok, "detail": detail, **(extra or {})}
        mark = "PASS" if ok else "FAIL"
        print(f"\n=== STEP {name}: {mark} ===")
        print(detail)
        if extra:
            for key, val in extra.items():
                if key == "pass":
                    continue
                text = (
                    json.dumps(val, indent=2, default=str)
                    if isinstance(val, (dict, list))
                    else str(val)
                )
                if len(text) > 1200:
                    text = text[:1200] + "..."
                print(f"  {key}: {text}")

    db = get_db()
    if not db:
        print("FATAL: Supabase not configured")
        return 1

    try:
        res = httpx.get(f"{API}/api/health", timeout=15)
        health = res.json()
        step(
            "0_health",
            res.status_code == 200 and health.get("supabase_configured"),
            f"API health {res.status_code}",
            {"health": health},
        )
    except Exception as exc:
        step("0_health", False, str(exc))
        return 1

    reg = register_user(email, password, full_name, "SKEMA Test")
    if not reg.get("success"):
        step("1_signup", False, f"register_user error: {reg.get('error')}")
        report["errors"].append(str(reg.get("error")))
        _summary(report, email, password)
        return 1

    user_id = reg["user_id"]
    token = reg["token"]
    report["user"]["id"] = user_id
    step(
        "1_signup",
        True,
        f"Registered {email}",
        {"user_id": user_id, "onboarding_completed": reg.get("onboarding_completed")},
    )

    dup = httpx.post(
        f"{API}/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
        timeout=15,
    ).json()
    step("1_signup_duplicate", not dup.get("success"), f"Duplicate rejected: {dup.get('error', dup)}")

    obs = get_onboarding_status(user_id)
    step("1_onboarding_check", obs is not None, f"get_onboarding_status (kapsul_users): {obs}")

    r3 = httpx.get(
        f"{API}/api/v1/students/{user_id}/onboarding-status",
        headers={"Authorization": f"Bearer {token}"},
        timeout=15,
    )
    if r3.status_code != 200:
        err = r3.text[:400]
        step("1_onboarding_api", False, f"HTTP {r3.status_code}: {err}")
        report["errors"].append(err)
    else:
        step("1_onboarding_api", True, "onboarding-status OK", r3.json())

    upd = update_onboarding(user_id, skipped=True)
    step("1_onboarding_complete", upd.get("success"), f"skip onboarding: {upd}")

    login = httpx.post(
        f"{API}/api/v1/auth/login",
        json={"email": email, "password": password},
        timeout=15,
    ).json()
    step("1_login", login.get("success"), "Login after signup", login)

    ls_res = httpx.get(
        f"{API}/api/v1/learning-state/{user_id}",
        headers={"Authorization": f"Bearer {token}"},
        timeout=15,
    )
    ls = ls_res.json() if ls_res.status_code == 200 else {"error": ls_res.text[:300]}
    source = ls.get("source")
    ring = ls.get("overall_mastery")
    defaults = ls.get("defaults_used") or {}
    kpis = ls.get("kpis") or {}
    no_fake = (
        source == "no_data_yet"
        and ring is None
        and not defaults.get("overall_mastery")
        and (kpis.get("quizzes_done") or 0) == 0
    )
    step(
        "2_hub_learning_state",
        ls_res.status_code == 200 and no_fake,
        f"source={source}, mastery={ring}, kpis={kpis}, defaults_used={defaults}",
        {"subjects": ls.get("subjects"), "daily_priorities": ls.get("daily_priorities")},
    )

    orch = httpx.get(
        f"{API}/api/v1/orchestrator/next-action?course_id={COURSE_ID}",
        headers={"Authorization": f"Bearer {token}"},
        timeout=15,
    ).json()
    orch_ok = orch.get("source") == "no_data_yet" or orch.get("recommendation") in (
        "no_recommendation",
        "continue",
        None,
    )
    step("2_hub_orchestrator_empty", orch_ok, f"orchestrator: {orch}")

    weak = httpx.get(
        f"{API}/api/v1/weakness?course_id={COURSE_ID}",
        headers={"Authorization": f"Bearer {token}"},
        timeout=15,
    ).json()
    weak_ok = weak.get("source") == "no_data_yet" or not (weak.get("concepts") or [])
    step("2_hub_gaps_empty", weak_ok, f"weakness: {weak}")

    lib_docs = lib_get_indexed_documents()
    finance_docs = [
        d
        for d in (lib_docs or [])
        if (d.get("course_id") or "").lower() == COURSE_ID.lower()
        or "finance" in (d.get("subject") or "").lower()
    ]
    step(
        "3_library_access",
        len(lib_docs or []) > 0,
        (
            f"Library is GLOBAL: {len(lib_docs or [])} indexed docs, "
            f"{len(finance_docs)} finance-related. No per-user enrollment."
        ),
        {
            "finance_sample": [
                {
                    "id": d.get("id"),
                    "subject": d.get("subject"),
                    "course_id": d.get("course_id"),
                    "name": d.get("display_name"),
                }
                for d in finance_docs[:3]
            ]
        },
    )

    if not finance_docs:
        step("3_course_reachable", False, "BLOCKER: no finance docs in library")
    else:
        doc_id = finance_docs[0]["id"]
        session_id = f"cold-{uuid.uuid4().hex[:10]}"
        lib_create_student_session(session_id, [doc_id], user_id=user_id)
        step("3_course_reachable", True, f"Session {session_id} on doc {doc_id}")

        history: list[dict] = []
        turns = [
            f"WRONG_MARKER: mauvaise réponse sur {TARGET} — le risque de change n'existe pas",
            f"WRONG_MARKER: encore faux sur {TARGET} — les devises n'ont aucun impact",
        ]
        for i, msg in enumerate(turns, 1):
            body = {
                "message": msg,
                "history": history,
                "mode": "verification",
                "enabled_sources": [],
            }
            with httpx.Client(timeout=180.0) as client:
                chat_res = client.post(
                    f"{API}/api/library/chat/{session_id}",
                    json=body,
                    headers={"Authorization": f"Bearer {token}"},
                )
            ok = chat_res.status_code == 200
            detail = f"HTTP {chat_res.status_code}"
            if not ok:
                detail += f" body={chat_res.text[:300]}"
                report["errors"].append(chat_res.text[:300])
            step(f"4_chat_turn_{i}", ok, detail)
            history.append({"role": "user", "content": msg})
            history.append({"role": "assistant", "content": "ok"})
            time.sleep(2)

        events = (
            db.table("learning_events")
            .select(
                "id,concept_id,classification,correct,tutor_mode,turn_id,course_id,graph_source"
            )
            .eq("user_id", user_id)
            .eq("session_id", session_id)
            .order("created_at")
            .execute()
            .data
            or []
        )
        incorrect = [e for e in events if e.get("classification") == "incorrect"]
        step(
            "4_learning_events",
            len(events) >= 2,
            f"{len(events)} events, {len(incorrect)} incorrect",
            {"events": events},
        )

        mastery_rows = (
            db.table("concept_mastery")
            .select("concept_id,mastery_score,event_count,updated_at")
            .eq("user_id", user_id)
            .execute()
            .data
            or []
        )
        if not mastery_rows:
            mastery_rows = (
                db.table("concept_mastery")
                .select("concept_id,mastery_score,event_count,updated_at")
                .eq("student_id", user_id)
                .execute()
                .data
                or []
            )
        step(
            "4_concept_mastery",
            len(mastery_rows) > 0 and any(r.get("event_count", 0) > 0 for r in mastery_rows),
            f"{len(mastery_rows)} rows",
            {"rows": mastery_rows},
        )

        weakness_rows = (
            db.table("concept_weakness_evidence")
            .select("*")
            .eq("user_id", user_id)
            .execute()
            .data
            or []
        )
        real_turn_ids: list[str] = []
        for row in weakness_rows:
            ev = row.get("evidence") or []
            if isinstance(ev, str):
                try:
                    ev = json.loads(ev)
                except json.JSONDecodeError:
                    ev = []
            for item in ev or []:
                tid = item.get("turn_id")
                if tid:
                    real_turn_ids.append(tid)
        step(
            "4_weakness_evidence_db",
            len(weakness_rows) > 0 and len(real_turn_ids) > 0,
            f"{len(weakness_rows)} rows, turn_ids={real_turn_ids}",
            {"rows": weakness_rows},
        )

        ls2 = httpx.get(
            f"{API}/api/v1/learning-state/{user_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        ).json()
        step(
            "4_hub_mastery_after",
            ls2.get("overall_mastery") is not None,
            f"source={ls2.get('source')}, mastery={ls2.get('overall_mastery')}",
            {"subjects": ls2.get("subjects")},
        )

        weak2 = httpx.get(
            f"{API}/api/v1/weakness?course_id={COURSE_ID}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        ).json()
        concepts = weak2.get("concepts") or []
        confirmed = [c for c in concepts if c.get("gap_type") == "confirmed_gap"]
        step(
            "4_gaps_panel",
            len(confirmed) > 0,
            f"{len(concepts)} concepts, confirmed={len(confirmed)}",
            {"concepts": concepts},
        )

        orch2 = httpx.get(
            f"{API}/api/v1/orchestrator/next-action?course_id={COURSE_ID}&session_id={session_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        ).json()
        step(
            "4_orchestrator_socratic",
            orch2.get("recommendation") == "suggest_socratic_mode",
            f"rec={orch2.get('recommendation')}",
            orch2,
        )

    step(
        "5_cross_session_limits",
        True,
        "NOT in one session: concept_return (3+ sessions); very_high band; "
        "hub cognitive load meter; scheduled reviews; Graph 5/6.",
    )

    _summary(report, email, password)
    failed = [k for k, v in report["steps"].items() if not v["pass"]]
    return 1 if failed else 0


def _summary(report: dict, email: str, password: str) -> None:
    print("\n========== SUMMARY ==========")
    for key, val in report["steps"].items():
        print(f"  {key}: {'PASS' if val['pass'] else 'FAIL'}")
    print(f"\nTest account: {email} / {password}")
    print(f"Errors: {report['errors'] or 'none'}")


if __name__ == "__main__":
    raise SystemExit(main())
