#!/usr/bin/env python3
"""Verify practice exercises differ across two courses/concepts (prod-mode-suite pattern)."""
from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime, timezone

import httpx

API = os.getenv("PROD_RENDER_API", "https://kapsul.onrender.com")

SCENARIOS = [
    {
        "name": "ppp",
        "doc_filter": lambda d: "ppp" in (d.get("filename") or "").lower()
        or "ppp" in (d.get("display_name") or "").lower(),
        "concept_fr": "la parité des taux d'intérêt (PPP)",
        "concept_id_hint": "ppp",
        "mention_keys": ("parité", "ppp", "purchasing", "taux", "interest rate"),
        "forbidden_keys": ("seuil de rentabilité", "100 000", "coûts fixes"),
    },
    {
        "name": "cdg",
        "doc_filter": lambda d: any(
            k in (d.get("filename") or "").lower() + (d.get("display_name") or "").lower()
            for k in ("contrôle", "controle", "cdg", "gestion", "seuil", "rentabilit")
        ),
        "concept_fr": "le seuil de rentabilité et les coûts fixes",
        "concept_id_hint": "seuil",
        "mention_keys": ("seuil", "rentabilit", "coût", "couts", "marge", "fixe"),
        "forbidden_keys": ("purchasing power", "parité des taux", "ppp absolue"),
    },
]


def _practice(client, headers, sid, message, concept_id=None, course_id=None):
    body = {"message": message, "difficulty": "facile"}
    if concept_id:
        body["concept_id"] = concept_id
    if course_id:
        body["course_id"] = course_id
    t0 = time.perf_counter()
    res = client.post(f"{API}/api/practice/{sid}", json=body, headers=headers)
    payload = res.json() if res.headers.get("content-type", "").startswith("application/json") else {"raw": res.text[:400]}
    return {
        "status": res.status_code,
        "ms": round((time.perf_counter() - t0) * 1000),
        "payload": payload,
    }


def main() -> int:
    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    email = f"practice-two-{tag}@kapsul.test"
    password = "PracticeTwo2026!"
    out: dict = {"api": API, "scenarios": {}, "errors": []}

    with httpx.Client(timeout=120.0) as client:
        reg = client.post(
            f"{API}/api/v1/auth/register",
            json={
                "email": email,
                "password": password,
                "full_name": f"Practice Two {tag}",
                "institution": "SKEMA",
            },
        )
        if reg.status_code not in (200, 201):
            out["errors"].append(f"register {reg.status_code}: {reg.text[:200]}")
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 1
        token = reg.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}

        lib = client.get(f"{API}/api/library", headers=headers)
        docs = lib.json().get("documents") or []
        if not docs:
            out["errors"].append("no library documents")
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 1

        contexts = []
        for scenario in SCENARIOS:
            matched = [d for d in docs if scenario["doc_filter"](d)]
            pick = matched or docs[:2]
            doc_ids = [d["id"] for d in pick if d.get("id")][:3]
            if not doc_ids:
                out["errors"].append(f"{scenario['name']}: no document ids")
                continue

            sess = client.post(
                f"{API}/api/library/session",
                json={"document_ids": doc_ids},
                headers=headers,
            )
            sid = sess.json().get("session_id")
            course_id = pick[0].get("course_id") or pick[0].get("subject") or scenario["name"]
            user_msg = f"Entraîne-moi sur {scenario['concept_fr']}"

            # Cold-start simulation: practice without prior library_chat (server may still have warm cache from session create)
            result = _practice(
                client,
                headers,
                sid,
                user_msg,
                concept_id=scenario.get("concept_id_hint"),
                course_id=str(course_id) if course_id else None,
            )
            blob = json.dumps(result.get("payload") or {}, ensure_ascii=False).lower()
            contexts.append(result["payload"].get("context", "") if isinstance(result.get("payload"), dict) else "")

            out["scenarios"][scenario["name"]] = {
                "document_ids": doc_ids,
                "document_names": [d.get("display_name") for d in pick[:3]],
                "session_id": sid,
                "course_id": course_id,
                "practice": result,
                "mentions_expected": any(k.lower() in blob for k in scenario["mention_keys"]),
                "forbidden_absent": not any(k.lower() in blob for k in scenario["forbidden_keys"]),
            }

        if len(contexts) >= 2 and contexts[0].strip() and contexts[1].strip():
            out["contexts_differ"] = contexts[0].strip() != contexts[1].strip()
        else:
            out["contexts_differ"] = False

    print(json.dumps(out, indent=2, ensure_ascii=False))
    ok = (
        not out["errors"]
        and out.get("contexts_differ")
        and all(s.get("practice", {}).get("status") == 200 for s in out["scenarios"].values())
        and all(s.get("mentions_expected") for s in out["scenarios"].values())
    )
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
