#!/usr/bin/env python3
"""Prod French five-mode thread verification — structured payload capture."""
from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime, timezone

import httpx

API = os.getenv("PROD_RENDER_API", "https://kapsul.onrender.com")
CONCEPT_FR = "la parité des taux d'intérêt (PPP)"
USER_MSG = f"Entraîne-moi sur {CONCEPT_FR}"


def main() -> int:
    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    email = f"mode-suite-{tag}@kapsul.test"
    password = "ModeSuite2026!"
    out: dict = {"api": API, "concept": CONCEPT_FR, "modes": {}, "errors": []}

    with httpx.Client(timeout=120.0) as client:
        reg = client.post(
            f"{API}/api/v1/auth/register",
            json={
                "email": email,
                "password": password,
                "full_name": f"Mode Suite {tag}",
                "institution": "SKEMA",
            },
        )
        if reg.status_code not in (200, 201):
            out["errors"].append(f"register {reg.status_code}: {reg.text[:200]}")
            print(json.dumps(out, indent=2, ensure_ascii=False))
            return 1
        token = reg.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}

        health = client.get(f"{API}/api/health").json()
        out["health"] = health

        lib = client.get(f"{API}/api/library", headers=headers)
        docs = lib.json().get("documents") or []
        ppp_docs = [
            d for d in docs
            if "ppp" in (d.get("filename") or "").lower()
            or "ppp" in (d.get("display_name") or "").lower()
        ]
        doc_ids = [d["id"] for d in (ppp_docs or docs[:3]) if d.get("id")]
        out["document_ids"] = doc_ids
        out["document_names"] = [d.get("display_name") for d in (ppp_docs or docs[:3])]

        sess = client.post(
            f"{API}/api/library/session",
            json={"document_ids": doc_ids},
            headers=headers,
        )
        sid = sess.json().get("session_id")
        out["session_id"] = sid

        # Explication — SSE stream (first 800 chars)
        t0 = time.perf_counter()
        with client.stream(
            "POST",
            f"{API}/api/library/chat/{sid}",
            json={
                "message": f"Explique-moi {CONCEPT_FR}",
                "history": [],
                "enabled_sources": [],
                "mode": "explication",
            },
            headers={**headers, "Content-Type": "application/json"},
        ) as stream:
            buf = ""
            for chunk in stream.iter_text():
                buf += chunk
        text = ""
        for line in buf.split("\n"):
            if line.startswith("data: ") and line[6:].strip() not in ("[DONE]", ""):
                try:
                    ev = json.loads(line[6:])
                    if ev.get("token"):
                        text += ev["token"]
                except json.JSONDecodeError:
                    pass
        out["modes"]["explication"] = {
            "endpoint": f"/api/library/chat/{sid}",
            "ms": round((time.perf_counter() - t0) * 1000),
            "content_preview": text[:600],
            "mentions_concept": any(
                k in text.lower()
                for k in ("parité", "ppp", "purchasing power", "taux")
            ),
        }

        structured = [
            ("socratique", "socratic", {"message": f"Aide-moi à comprendre {CONCEPT_FR}", "history": [], "question_number": 1}),
            ("entrainement", "practice", {"message": USER_MSG, "difficulty": "facile"}),
            ("verification", "verify", {"message": f"Quiz sur {CONCEPT_FR}", "lang": "fr"}),
            ("revision", "revision", {"message": f"Flashcards sur {CONCEPT_FR}"}),
        ]

        for mode_key, path, body in structured:
            t1 = time.perf_counter()
            res = client.post(
                f"{API}/api/{path}/{sid}",
                json=body,
                headers=headers,
            )
            payload = res.json() if res.headers.get("content-type", "").startswith("application/json") else {"raw": res.text[:400]}
            blob = json.dumps(payload, ensure_ascii=False).lower()
            out["modes"][mode_key] = {
                "endpoint": f"/api/{path}/{sid}",
                "status": res.status_code,
                "ms": round((time.perf_counter() - t1) * 1000),
                "payload": payload,
                "mentions_concept": any(
                    k in blob for k in ("parité", "ppp", "purchasing", "taux", "interest rate")
                ),
                "generic_fallback_signals": {
                    "seuil_rentabilite": "seuil" in blob and "rentabilit" in blob,
                    "couts_fixes_100k": "100 000" in blob or "100000" in blob,
                    "coûts fixes": "coûts fixes" in blob or "couts fixes" in blob,
                },
            }

    print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
