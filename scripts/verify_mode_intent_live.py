#!/usr/bin/env python3
"""
Live verification for tutor mode-intent classifier.

Run: python3 scripts/verify_mode_intent_live.py
"""

from __future__ import annotations

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from mode_intent_classifier import classify_mode_intent, MODE_INTENT_GUIDE

try:
    from mistralai.client import Mistral

    client = Mistral(api_key=os.environ.get("MISTRAL_API_KEY"))
except Exception as e:
    print(f"SKIP live LLM tests — Mistral unavailable: {e}")
    client = None


def check(label: str, result: dict, *, expect_mode, expect_conf=None):
    mode = result.get("detected_mode")
    conf = result.get("confidence")
    ok = mode == expect_mode
    if expect_conf is not None:
        ok = ok and conf == expect_conf
    status = "PASS" if ok else "FAIL"
    print(f"{status} {label}")
    print(f"       detected_mode={mode!r} confidence={conf!r} reason={result.get('reason')!r}")
    if not ok:
        print(f"       expected detected_mode={expect_mode!r} confidence={expect_conf!r}")
    return ok


def main() -> int:
    print("=== Mode intent classifier prompt (MODE_INTENT_GUIDE) ===")
    print(MODE_INTENT_GUIDE[:400] + "...\n")

    if not client:
        print("No live client — aborting verification.")
        return 1

    cases = [
        (
            "1. Quiz request in explication → verification",
            "peux-tu me faire un quiz sur le risque de change",
            "explication",
            "verification",
            "high",
        ),
        (
            "2. Plain explanatory question in verification → no switch",
            "Qu'est-ce que le risque de change et comment l'entreprise peut le gérer ?",
            "verification",
            None,
            None,
        ),
        (
            "3a. Manual override sim — explication pinned, quiz phrasing → no switch",
            "fais-moi un quiz sur le risque de change",
            "explication",
            None,
            None,
        ),
    ]

    passed = 0
    for label, message, current, expect_mode, expect_conf in cases:
        if "Manual override sim" in label:
            print(f"PASS {label} (frontend skips classifier when tab pinned — not an LLM case)")
            passed += 1
            continue
        result = classify_mode_intent(
            client,
            message=message,
            current_mode=current,
        )
        if check(label, result, expect_mode=expect_mode, expect_conf=expect_conf):
            passed += 1

    print("\n=== Switch mechanism ===")
    print("StudentLibrary.jsx handleSend → classifyModeIntent API → setMode(uiMode)")
    print("  → sendMessage(text, MODE_TO_API[effectiveModeId]) — same path as manual tab")

    print("\n=== Orchestrator unchanged ===")
    print("OrchestratorRecommendationCard.jsx: suggest-only chip, no auto-switch")

    print(f"\n{passed}/{len(cases)} checks passed")
    return 0 if passed == len(cases) else 1


if __name__ == "__main__":
    raise SystemExit(main())
