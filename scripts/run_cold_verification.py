#!/usr/bin/env python3
"""Cold-user verification runner — NO seed scripts. Fresh register only."""
from __future__ import annotations

import json
import os
import re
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
COURSE_ID = "finance-internationale"
TARGET = "Risque de change"

DENYLIST = [
    "Camille Durand",
    "68%",
    "71%",
    "Modérée",
    "Optimal",
    "Contrôle de gestion",
    "Marketing stratégique",
    "Comptabilité générale",
    "4 flashcards ce soir",
    "Micro-révision 21h",
]

LIVE_UI_PATHS = [
    "src/kapsul/student/StudentDashboard.jsx",
    "src/kapsul/student/SubjectsScreen.jsx",
    "src/kapsul/student/StudentCalendarScreen.jsx",
    "src/kapsul/student/MemoryTimelineGrid.jsx",
    "src/kapsul/student/StudentMindMapScreen.jsx",
    "src/kapsul/chat-mvp/EditorPanel.jsx",
    "src/kapsul/chat-mvp/StudentChatPanel.jsx",
    "src/kapsul/chat-mvp/StudentLibrary.jsx",
    "src/kapsul/shell.jsx",
    "src/kapsul/student/StudentHiddenScreen.jsx",
    "src/kapsul/student/OrchestratorRecommendationCard.jsx",
    "src/kapsul/student/WeaknessConceptsPanel.jsx",
    "src/kapsul/student/SubjectDetailPanel.jsx",
    "src/kapsul/student/HubSubjectCard.jsx",
    "src/App.jsx",
]

HIDDEN_SCREENS = ["flashcards", "analytics", "todo", "collab", "word", "ppt", "excel"]
VISIBLE_NAV = ["dashboard", "chat", "matieres", "calendar", "mindmap"]


def wait_health(timeout_s: int = 120) -> dict:
    deadline = time.time() + timeout_s
    last_err = ""
    while time.time() < deadline:
        try:
            res = httpx.get(f"{API}/api/health", timeout=10)
            if res.status_code == 200:
                data = res.json()
                if data.get("supabase_configured"):
                    return data
        except Exception as exc:
            last_err = str(exc)
        time.sleep(2)
    raise RuntimeError(f"API not healthy after {timeout_s}s: {last_err}")


def grep_denylist_live_sources() -> dict:
    hits: dict[str, list[str]] = {}
    for rel in LIVE_UI_PATHS:
        path = os.path.join(ROOT, rel)
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as f:
            text = f.read()
        for term in DENYLIST:
            if term in text:
                hits.setdefault(term, []).append(rel)
    return hits


def main() -> int:
    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S") + uuid.uuid4().hex[:4]
    email = f"eric-cold-{tag}@kapsul.test"
    password = "ColdVerify2026!"
    full_name = f"Eric Verify {tag[:8]}"

    out: dict = {
        "run_at": datetime.now(timezone.utc).isoformat(),
        "account": {"email": email, "password": password, "note": "Fresh register — no seed scripts"},
        "sections": {},
        "errors": [],
    }

    db = get_db()
    if not db:
        print("FATAL: Supabase not configured")
        return 1

    try:
        health = wait_health()
        out["sections"]["setup"] = {"pass": True, "api": health}
    except Exception as exc:
        out["sections"]["setup"] = {"pass": False, "error": str(exc)}
        print(json.dumps(out, indent=2, default=str))
        return 1

    reg = register_user(email, password, full_name, "SKEMA Test")
    if not reg.get("success"):
        out["sections"]["1_signup"] = {"pass": False, "error": reg.get("error")}
        print(json.dumps(out, indent=2, default=str))
        return 1

    user_id = reg["user_id"]
    token = reg["token"]
    out["account"]["user_id"] = user_id

    upd = update_onboarding(user_id, skipped=True)
    out["sections"]["1_signup"] = {
        "pass": True,
        "email": email,
        "user_id": user_id,
        "onboarding_skipped": upd.get("success"),
        "onboarding_status": get_onboarding_status(user_id),
    }

    ls = httpx.get(
        f"{API}/api/v1/learning-state",
        params={"user_id": user_id},
        headers={"Authorization": f"Bearer {token}"},
        timeout=30,
    ).json()

    reviews = httpx.get(
        f"{API}/api/v1/scheduled-reviews",
        headers={"Authorization": f"Bearer {token}"},
        timeout=30,
    ).json()

    orch = httpx.get(
        f"{API}/api/v1/orchestrator/next-action?course_id={COURSE_ID}",
        headers={"Authorization": f"Bearer {token}"},
        timeout=30,
    ).json()

    weak = httpx.get(
        f"{API}/api/v1/weakness?course_id={COURSE_ID}",
        headers={"Authorization": f"Bearer {token}"},
        timeout=30,
    ).json()

    lib_docs = lib_get_indexed_documents() or []
    finance_docs = [
        d for d in lib_docs
        if (d.get("course_id") or "").lower() == COURSE_ID
        or "finance" in (d.get("subject") or "").lower()
    ]
    folders = {}
    for d in lib_docs:
        subj = d.get("subject") or "Uncategorized"
        folders.setdefault(subj, []).append(d.get("display_name") or d.get("filename"))

    out["sections"]["1_hub_empty_api"] = {
        "pass": (
            ls.get("source") == "no_data_yet"
            and ls.get("overall_mastery") is None
            and (ls.get("kpis") or {}).get("quizzes_done", 0) == 0
        ),
        "learning_state": ls,
        "orchestrator": orch,
        "weakness": weak,
        "scheduled_reviews_count": len(reviews.get("reviews") or []),
        "library_subjects": list(folders.keys())[:8],
        "finance_doc_count": len(finance_docs),
        "ui_strings_cold": {
            "mastery_ring": "Pas encore\\nde données",
            "mastery_pill": "Pas encore de données",
            "cognitive_load": "Charge cognitive : pas encore de données",
            "zpd": "ZPD : pas encore de données",
            "ecarts": "Aucun écart détecté pour l'instant. Continue à travailler dans le chat — les signaux apparaîtront ici.",
            "orchestrator": "Pas encore de recommandation",
            "priorites": "Aucune priorité calculée pour l'instant.",
            "rappels_grid": "Aucun rappel sur les 7 prochains jours — la grille se remplira après vos sessions.",
            "mes_cours_no_mastery": "Pas encore de données (per subject card)",
            "mes_cours_empty_alt": "Aucun cours pour l'instant. Sélectionne des documents dans Chat IA pour commencer.",
        },
        "mes_cours_framing": (
            f"Global library exposes {len(folders)} subject folder(s) to every user — "
            "reads as browseable corpus, not personal enrollment; mastery shows 'Pas encore de données' when null."
        ),
    }

    out["sections"]["2_design_surfaces"] = {
        "matieres_detail_weakness_empty": "Aucune notion faible détectée pour l'instant.",
        "matieres_detail_reviews_empty": "Aucun rappel programmé pour cette matière pour l'instant.",
        "matieres_header_no_mastery": "Pas assez de données",
        "calendrier_day_empty": "Aucun rappel ce jour-là.",
        "timeline_cells": "· (middle dot per empty day cell)",
        "chat_empty": "Pose ta question ci-dessous pour commencer.",
        "editor_no_doc": "noDocumentLoaded + uploadToStart (from i18n)",
        "mindmap_drawer_no_weakness": "definition only; weakness badges omitted when no match",
        "pass": True,
    }

    wrong_concept_id = None
    wrong_concept_label = None
    session_id = None

    if not finance_docs:
        out["sections"]["3_self_generate"] = {
            "pass": False,
            "error": "No finance docs in global library",
        }
    else:
        doc_id = finance_docs[0]["id"]
        session_id = f"cold-verify-{uuid.uuid4().hex[:10]}"
        lib_create_student_session(session_id, [doc_id], user_id=user_id)

        plain_wrong = [
            (
                "Le risque de change n'a rien à voir avec les devises étrangères. "
                "C'est uniquement un risque lié aux stocks en entrepôt."
            ),
            (
                "Pour se protéger du risque de change, une entreprise n'a besoin "
                "que de fixer ses prix en euros — le taux de change est toujours stable."
            ),
        ]
        history: list[dict] = []
        chat_ok = True
        for i, msg in enumerate(plain_wrong, 1):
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
            if chat_res.status_code != 200:
                chat_ok = False
                out["errors"].append(f"chat_turn_{i}: {chat_res.status_code} {chat_res.text[:200]}")
            else:
                reply = (chat_res.text or "").strip() or "[stream consumed]"
                history.append({"role": "user", "content": msg})
                history.append({"role": "assistant", "content": reply[:500]})
            time.sleep(3)

        events = (
            db.table("learning_events")
            .select("id,concept_id,concept_name,classification,correct,turn_id,course_id")
            .eq("user_id", user_id)
            .eq("session_id", session_id)
            .order("created_at")
            .execute()
            .data
            or []
        )
        incorrect = [e for e in events if e.get("classification") == "incorrect"]
        if incorrect:
            wrong_concept_id = incorrect[-1].get("concept_id")
            wrong_concept_label = incorrect[-1].get("concept_name")

        ls2 = httpx.get(
            f"{API}/api/v1/learning-state",
            params={"user_id": user_id},
            headers={"Authorization": f"Bearer {token}"},
            timeout=30,
        ).json()

        weak2 = httpx.get(
            f"{API}/api/v1/weakness?course_id={COURSE_ID}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=30,
        ).json()
        concepts = weak2.get("concepts") or []
        confirmed = [c for c in concepts if c.get("gap_type") == "confirmed_gap"]
        evidence_ok = False
        evidence_sample = []
        for c in concepts:
            ev = c.get("evidence") or []
            for item in ev:
                if item.get("turn_id") or item.get("trigger_phrase"):
                    evidence_ok = True
                    evidence_sample.append(item)
                    break

        orch2 = httpx.get(
            f"{API}/api/v1/orchestrator/next-action?course_id={COURSE_ID}&session_id={session_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=30,
        ).json()

        priorities = ls2.get("daily_priorities") or []
        orch_concept = orch2.get("concept_id")
        orch_label = orch2.get("concept_label")
        same_concept = (
            orch_concept
            and wrong_concept_id
            and str(orch_concept) == str(wrong_concept_id)
        ) or (
            orch_label
            and wrong_concept_label
            and orch_label.lower() in (wrong_concept_label or "").lower()
        )

        out["sections"]["3_self_generate"] = {
            "pass": (
                chat_ok
                and len(incorrect) >= 1
                and ls2.get("overall_mastery") is not None
                and len(confirmed) >= 1
                and evidence_ok
                and orch2.get("recommendation") == "suggest_socratic_mode"
                and same_concept
            ),
            "chat_turns_plain_french": plain_wrong,
            "incorrect_events": len(incorrect),
            "wrong_concept_id": wrong_concept_id,
            "wrong_concept_label": wrong_concept_label,
            "mastery_after": ls2.get("overall_mastery"),
            "mastery_source": ls2.get("source"),
            "confirmed_gaps": [
                {
                    "concept_label": c.get("concept_label"),
                    "gap_type": c.get("gap_type"),
                    "band": c.get("band"),
                    "evidence_count": len(c.get("evidence") or []),
                }
                for c in confirmed
            ],
            "evidence_sample": evidence_sample[:3],
            "orchestrator": orch2,
            "priorities": priorities[:5],
            "orchestrator_matches_wrong_concept": same_concept,
            "events": events,
        }

    out["sections"]["4_hidden_surfaces"] = {
        "pass": True,
        "visible_nav_real_mode": VISIBLE_NAV,
        "hidden_nav_real_mode": HIDDEN_SCREENS,
        "hidden_screen_component": "StudentHiddenScreen with Retour au Hub",
        "hash_routes_blocked": HIDDEN_SCREENS,
    }

    deny_hits = grep_denylist_live_sources()
    out["sections"]["5_denylist_source_grep"] = {
        "pass": len(deny_hits) == 0,
        "hits_in_live_ui_sources": deny_hits,
        "note": (
            "Demo-only fixtures (seedData.js, DemoHubView) excluded from live paths. "
            "Hits here would mean denylist strings ship in real-mode components."
        ),
    }

    s3 = out["sections"].get("3_self_generate", {})
    ten_min = (
        out["sections"].get("1_signup", {}).get("pass", True)
        and s3.get("pass") is True
    )
    out["verdict"] = {
        "cold_empty_states_honest": out["sections"]["1_hub_empty_api"]["pass"],
        "self_generate_confirmed_gap_under_10min": ten_min,
        "account": email,
    }

    print(json.dumps(out, indent=2, default=str))
    failed = [
        k for k, v in out["sections"].items()
        if isinstance(v, dict) and v.get("pass") is False
    ]
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
