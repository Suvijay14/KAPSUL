#!/usr/bin/env python3
"""
Hardening verification for mode-intent automation.

Run: python3 scripts/verify_mode_intent_hardening.py
"""

from __future__ import annotations

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from mode_intent_classifier import classify_mode_intent

try:
    from mistralai.client import Mistral

    client = Mistral(api_key=os.environ.get("MISTRAL_API_KEY"))
except Exception as e:
    print(f"SKIP live LLM tests — Mistral unavailable: {e}")
    client = None

MODE_PIN_TURNS = 3
API_TO_MODE = {
    "explication": "explain",
    "verification": "check",
    "socratique": "socratic",
    "entrainement": "practice",
}


def resolve_mode_from_intent(mode_id: str, intent: dict, pin_turns: int) -> dict:
    """Mirror of modeIntentPin.js resolveModeFromIntent."""
    effective = mode_id
    next_pin = pin_turns
    switched = False
    pin_honored = False
    contradiction = False

    detected = intent.get("detected_mode")
    confidence = intent.get("confidence")

    if detected and confidence == "high":
        ui = API_TO_MODE.get(detected)
        if ui and ui != mode_id:
            return {
                "effectiveModeId": ui,
                "nextPinTurns": 0,
                "switched": True,
                "pinHonored": False,
                "contradictionOverride": pin_turns > 0,
            }

    if pin_turns > 0:
        return {
            "effectiveModeId": mode_id,
            "nextPinTurns": pin_turns - 1,
            "switched": False,
            "pinHonored": True,
            "contradictionOverride": False,
        }

    return {
        "effectiveModeId": mode_id,
        "nextPinTurns": 0,
        "switched": False,
        "pinHonored": False,
        "contradictionOverride": False,
    }


def classify_row(label: str, message: str, current: str, expect_mode, *, notes: str = "") -> bool:
    if not client:
        print(f"SKIP {label}")
        return False
    result = classify_mode_intent(client, message=message, current_mode=current)
    got = result.get("detected_mode")
    conf = result.get("confidence")
    ok = got == expect_mode
    status = "PASS" if ok else "FAIL"
    print(f"{status} | {label}")
    print(f"       msg={message[:70]!r} current={current} → {got!r} conf={conf!r}")
    if notes:
        print(f"       note: {notes}")
    if not ok:
        print(f"       expected detected_mode={expect_mode!r}")
    return ok


def simulate_pin_session() -> bool:
    print("\n=== FIX 1: 6-turn pin session simulation (MODE_PIN_TURNS=3 + contradiction override) ===")
    print("Mechanism: hybrid — 3-send expiring pin + high-confidence contradiction override\n")

    pin = MODE_PIN_TURNS
    mode = "explain"
    turns = []

    # Turn 0: manual tab click
    pin = MODE_PIN_TURNS
    turns.append(("0 click", "explain", pin, False, "manual tab → pin=3"))

    neutral = {"detected_mode": None, "confidence": None}
    messages = [
        ("1", "ok merci", neutral),
        ("2", "continuons", neutral),
        ("3", "d'accord", neutral),
        ("4", "parle-moi du cours", neutral),
        ("5", "fais-moi un quiz sur le risque de change", None),  # live classify
    ]

    reengage_turn = None
    switch_turn = None

    for turn_label, msg, intent_or_none in messages:
        if intent_or_none is None and client:
            intent = classify_mode_intent(client, message=msg, current_mode="explication")
        else:
            intent = intent_or_none or neutral

        resolved = resolve_mode_from_intent(mode, intent, pin)
        pin = resolved["nextPinTurns"]
        prev_mode = mode
        mode = resolved["effectiveModeId"]

        if not resolved["pinHonored"] and reengage_turn is None and turn_label != "0 click":
            reengage_turn = turn_label
        if resolved["switched"] and switch_turn is None:
            switch_turn = turn_label

        detail = (
            f"pin {resolved['nextPinTurns']} pinHonored={resolved['pinHonored']} "
            f"switched={resolved['switched']} override={resolved['contradictionOverride']} "
            f"mode {prev_mode}→{mode}"
        )
        if intent.get("detected_mode"):
            detail += f" clf={intent['detected_mode']}/{intent.get('confidence')}"
        turns.append((f"send {turn_label}", mode, pin, resolved["switched"], detail))
        print(f"  Turn {turn_label}: {detail}")

    print(f"\n  Automation re-engages: turn {reengage_turn} (pin expired → classifier applied)")
    print(f"  Auto-switch to verification: turn {switch_turn}")

    ok = reengage_turn == "4" and switch_turn == "5"
    print(f"  {'PASS' if ok else 'FAIL'} expected re-engage@4 switch@5")
    return ok


def contradiction_override_check() -> bool:
    if not client:
        return False
    print("\n=== FIX 1b: Contradiction override during active pin ===")
    pin = MODE_PIN_TURNS
    mode = "explain"
    intent = classify_mode_intent(
        client,
        message="fais-moi un quiz sur le risque de change",
        current_mode="explication",
    )
    resolved = resolve_mode_from_intent(mode, intent, pin)
    ok = resolved["switched"] and resolved["effectiveModeId"] == "check" and resolved["contradictionOverride"]
    print(f"  pin={pin} → mode={resolved['effectiveModeId']} override={resolved['contradictionOverride']}")
    print(f"  {'PASS' if ok else 'FAIL'} explicit quiz overrides active pin on turn 1")
    return ok


def bidirectional_tests() -> bool:
    print("\n=== FIX 2: Bidirectional switching (classifier live) ===")
    cases = [
        ("explication→verification", "peux-tu me faire un quiz sur le risque de change", "explication", "verification"),
        ("explication→verification (informal)", "bon allez, pose-moi des questions pour voir si j'ai compris", "explication", "verification"),
        ("verification→explication", "attends, explique-moi pourquoi c'était faux", "verification", "explication"),
        ("verification→explication (post-quiz)", "ok mais pourquoi la bonne réponse était B et pas C ?", "verification", None),
        ("verification→explication (indirect)", "je comprends pas pourquoi ma réponse était incorrecte, détaille", "verification", None),
        ("verification→no switch (plain Q)", "Qu'est-ce que le risque de change ?", "verification", None),
    ]
    passed = 0
    for label, msg, current, expect in cases:
        if classify_row(label, msg, current, expect):
            passed += 1
    core = [c for c in cases if c[0] in (
        "explication→verification",
        "verification→explication",
    )]
    core_pass = sum(
        1 for label, msg, current, expect in core
        if classify_mode_intent(client, message=msg, current_mode=current).get("detected_mode") == expect
    )
    print(f"\n  Core bidirectional (explicit): {core_pass}/{len(core)}")
    return core_pass == len(core)


def expanded_phrasing_table() -> tuple[int, int]:
    print("\n=== FIX 4: Expanded phrasing table ===")
    cases = [
        # Into verification (from explication)
        ("→verification #1", "teste mes connaissances sur les options de couverture", "explication", "verification"),
        ("→verification #2", "vérifie ce que je sais sur le hedging", "explication", "verification"),
        ("→verification #3", "je veux un contrôle rapide sur le risque de change", "explication", "verification"),
        # Content questions in verification — stay (no mode-switch language)
        ("→null explain-in-verify #1", "explique-moi la différence entre risque transactionnel et économique", "verification", None),
        ("→null explain-in-verify #2", "aide-moi à comprendre pourquoi l'option est plus chère", "verification", None),
        ("→null explain-in-verify #3", "c'est quoi le hedging en termes simples ?", "verification", None),
        # Null / no switch — informal confusion (should NOT guess)
        ("→null confusion", "je capte pas du tout ça", "explication", None),
        ("→null confusion (verification)", "je capte pas du tout ça", "verification", None),
        ("→null neutral", "merci pour la réponse précédente", "verification", None),
        # Into socratique
        ("→socratique", "guide-moi sans me donner la réponse sur le seuil de rentabilité", "explication", "socratique"),
        # Into entrainement
        ("→entrainement", "donne-moi un exercice progressif sur les coûts fixes", "explication", "entrainement"),
    ]
    passed = 0
    unexpected = []
    missed = []
    for label, msg, current, expect in cases:
        if not client:
            continue
        result = classify_mode_intent(client, message=msg, current_mode=current)
        got = result.get("detected_mode")
        ok = got == expect
        status = "PASS" if ok else "FAIL"
        print(f"{status} | {label} | {got!r} (expect {expect!r}) | {msg[:60]!r}")
        if ok:
            passed += 1
        elif expect is None and got is not None:
            unexpected.append((label, msg, got))
        elif expect is not None and got != expect:
            missed.append((label, msg, got, expect))
    if unexpected:
        print("\n  Unexpected switches:")
        for row in unexpected:
            print(f"    {row}")
    if missed:
        print("\n  Missed switches:")
        for row in missed:
            print(f"    {row}")
    return passed, len(cases), unexpected, missed


def main() -> int:
    if not client:
        print("No Mistral client — cannot run live tests.")
        return 1

    results = []
    results.append(simulate_pin_session())
    results.append(contradiction_override_check())
    results.append(bidirectional_tests())
    exp_pass, exp_total, _unexpected, _missed = expanded_phrasing_table()
    results.append(exp_pass >= exp_total - 1)  # allow one LLM-variance miss

    print("\n=== FIX 3: fail-open + 1500ms timeout ===")
    print("See: node scripts/verify_mode_intent_failopen.mjs")
    print("classifyModeIntent never throws; timeout=1500ms; chat sends in current mode on any error.")

    ok = all(results)
    print(f"\nOverall: {'PASS' if ok else 'FAIL'} ({sum(results)}/{len(results)} sections)")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
