#!/usr/bin/env python3
"""Manual UI checklist on prod — French five-mode thread in one browser session."""
from __future__ import annotations

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

try:
    from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
except ImportError:
    print("Install: pip install playwright && playwright install chromium", file=sys.stderr)
    raise

API = "https://kapsul.onrender.com"
APP = "https://kapsul-one.vercel.app"
CONCEPT = "la parité des taux d'intérêt (PPP)"
MODES = [
    ("Explication", "explain", f"Explique-moi {CONCEPT}"),
    ("Socratique", "socratic", f"Aide-moi à comprendre {CONCEPT}"),
    ("Entraînement", "practice", f"Entraîne-moi sur {CONCEPT}"),
    ("Vérification", "check", f"Quiz sur {CONCEPT}"),
    ("Révision", "recall", f"Flashcards sur {CONCEPT}"),
]
OUT_DIR = Path("tmp/verify-ui-checklist")


def api_setup() -> dict:
    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    email = f"ui-check-{tag}@kapsul.test"
    password = "UiCheck2026!"
    with httpx.Client(timeout=120.0) as client:
        reg = client.post(
            f"{API}/api/v1/auth/register",
            json={
                "email": email,
                "password": password,
                "full_name": f"UI Check {tag}",
                "institution": "SKEMA",
            },
        )
        reg.raise_for_status()
        body = reg.json()
        token = body["token"]
        user_id = body["user_id"]
        headers = {"Authorization": f"Bearer {token}"}

        client.patch(
            f"{API}/api/v1/students/{user_id}/onboarding",
            json={"skipped": True},
            headers=headers,
        )

        lib = client.get(f"{API}/api/library", headers=headers).json()
        docs = lib.get("documents") or []
        ppp = [
            d for d in docs
            if "ppp" in (d.get("filename") or "").lower()
            or "ppp" in (d.get("display_name") or "").lower()
        ]
        doc_ids = [d["id"] for d in (ppp or docs[:3]) if d.get("id")]

        sess = client.post(
            f"{API}/api/library/session",
            json={"document_ids": doc_ids},
            headers=headers,
        )
        sess.raise_for_status()
        sid = sess.json()["session_id"]

        health = client.get(f"{API}/api/health").json()
        return {
            "email": email,
            "password": password,
            "token": token,
            "session_id": sid,
            "doc_ids": doc_ids,
            "health": health,
        }


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ctx = api_setup()
    results = {"context": ctx, "checks": [], "errors": []}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.goto(f"{APP}/app#v1/student/chat/fr", wait_until="domcontentloaded", timeout=60_000)

        page.evaluate(
            """([token, sid]) => {
              localStorage.setItem('kapsul_token', token);
              localStorage.setItem('kapsul_library_session', sid);
              sessionStorage.setItem('kapsul_library_session', sid);
            }""",
            [ctx["token"], ctx["session_id"]],
        )
        page.reload(wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_timeout(3000)

        # Auth fallback if bootstrap cleared token
        if page.locator('input[type="email"]').count():
            page.locator('input[type="email"]').fill(ctx["email"])
            page.locator('input[type="password"]').fill(ctx["password"])
            page.get_by_role("button", name="Se connecter").click()
            page.wait_for_timeout(4000)

        # Skip onboarding overlay if present
        for label in ("Passer", "Skip", "Continuer", "Commencer"):
            btn = page.get_by_role("button", name=label)
            if btn.count() and btn.first.is_visible():
                btn.first.click()
                page.wait_for_timeout(800)

        # Open Finance Internationale subject chat (includes PPP docs)
        subject_chat = page.get_by_text("Cliquer pour chat sur toute la matière", exact=False).first
        if subject_chat.count():
            subject_chat.click()
            page.wait_for_timeout(4000)

        # Document picker fallback
        start_btn = page.get_by_role("button", name="Commencer le chat →")
        if start_btn.count() and start_btn.first.is_visible():
            search = page.get_by_placeholder("Chercher partout…")
            if search.count():
                search.fill("PPP")
                page.wait_for_timeout(600)
            start_btn.first.click()
            page.wait_for_timeout(2000)

        page.wait_for_selector("textarea", timeout=60_000)
        page.screenshot(path=str(OUT_DIR / "00-ready.png"), full_page=True)

        stale_socratic = 0
        waiting_labels = 0

        for idx, (label, mode_id, message) in enumerate(MODES):
            tab = page.get_by_role("button", name=label, exact=True)
            if not tab.count():
                tab = page.locator(f'button:has-text("{label}")').first
            tab.click()
            page.wait_for_timeout(400)

            textarea = page.locator("textarea").last
            textarea.fill(message)
            textarea.press("Enter")
            page.wait_for_timeout(500)
            send = page.get_by_role("button", name="Demander à Kapsul")
            if send.count() and send.last.is_enabled():
                send.last.click()

            page.wait_for_timeout(12_000 if mode_id == "explain" else 18_000)
            shot = OUT_DIR / f"{idx + 1:02d}-{mode_id}.png"
            page.screenshot(path=str(shot), full_page=True)

            body = page.locator("body").inner_text()
            waiting_labels += body.count("En attente…")
            if mode_id != "socratic" and "Question 1/3" in body and "Socratique" not in label:
                stale_socratic += 1

            ok_signals = {
                "explanation_stream": mode_id == "explain" and any(
                    k in body.lower() for k in ("parité", "ppp", "taux")
                ),
                "socratic_card": mode_id == "socratic" and ("1/3" in body or "Question" in body),
                "practice_card": mode_id == "practice" and (
                    "Exercice" in body or "exercice" in body.lower() or "questions" in body.lower()
                ),
                "verify_card": mode_id == "check" and ("Quiz" in body or "question" in body.lower()),
                "revision_card": mode_id == "recall" and ("Flashcard" in body or "RECTO" in body or "carte" in body.lower()),
                "no_break_even_fallback": "100 000" not in body and "seuil de rentabilité" not in body.lower(),
            }
            results["checks"].append({
                "mode": label,
                "screenshot": str(shot),
                "signals": ok_signals,
                "passed": all(ok_signals.values()),
            })

        results["summary"] = {
            "waiting_labels_count": waiting_labels,
            "stale_socratic_after_switch": stale_socratic,
            "all_modes_passed": all(c["passed"] for c in results["checks"]),
            "no_stuck_waiting": waiting_labels == 0,
            "no_stale_socratic": stale_socratic == 0,
        }
        browser.close()

    out_json = OUT_DIR / "results.json"
    out_json.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(results["summary"], indent=2, ensure_ascii=False))
    print(f"Artifacts: {OUT_DIR}/")
    return 0 if results["summary"]["all_modes_passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
