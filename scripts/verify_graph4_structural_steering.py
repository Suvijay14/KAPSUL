#!/usr/bin/env python3
"""Verify structural (not advisory) high-load prompt steering via direct Mistral call."""
from __future__ import annotations

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from cognitive_engine import get_cognitive_decision
from server import (
    _is_high_cognitive_load,
    _resolve_mode_prompt,
    build_system_content,
    mistral_complete,
)

QUESTION = "Explique-moi la balance des paiements."
RAG = (
    "SOURCES:\n"
    "(1) doc=Finance chunk=1\n"
    'Text: "La balance des paiements enregistre toutes les transactions économiques '
    "entre un pays et le reste du monde. Elle comprend le compte courant (biens, "
    'services, revenus) et le compte financier (investissements)."\n'
)


def cognitive(**kw):
    base = dict(
        message_length=len(QUESTION),
        error_count=None,
        retry_count=None,
        messages_in_session=kw.pop("messages_in_session", 1),
        session_duration_s=20,
        concept_difficulty=0.5,
        mode_switches=0,
        session_scores=[],
        current_mastery=0.5,
        abandoned=False,
        rage_clicks=0,
        copy_paste_detected=False,
        quality_scores=[],
        current_mode="explication",
        session_count=1,
    )
    base.update(kw)
    return get_cognitive_decision(**base)


def answer_for(cog, has_telemetry: bool) -> tuple[str, str, bool]:
    mode_prompt = _resolve_mode_prompt("explication", cog, has_telemetry=has_telemetry)
    system = build_system_content(mode_prompt, RAG, "")
    reduced = _is_high_cognitive_load(cog, has_telemetry=has_telemetry)
    text = mistral_complete(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": QUESTION},
        ],
        "mistral-small-latest",
    )
    return text, system, reduced


def main() -> int:
    normal = cognitive(response_time_ms=12000, session_duration_s=20)
    overload = cognitive(
        response_time_ms=150000,
        error_count=3,
        retry_count=2,
        messages_in_session=8,
        session_duration_s=3000,
        current_mastery=0.1,
        concept_difficulty=0.9,
    )

    print("=== NORMAL LOAD ===")
    print(f"zone={normal['load']['zone']} score={normal['load']['total_score']}")
    ans_n, _, red_n = answer_for(normal, has_telemetry=True)
    print(f"reduced_prompt={red_n} len={len(ans_n)}")
    print(ans_n)
    print()

    print("=== HIGH / OVERLOAD ===")
    print(f"zone={overload['load']['zone']} score={overload['load']['total_score']}")
    ans_h, sys_h, red_h = answer_for(overload, has_telemetry=True)
    print(f"reduced_prompt={red_h} len={len(ans_h)}")
    print(ans_h)
    print()

    ratio = len(ans_h) / len(ans_n) if ans_n else 1.0
    print(f"Length ratio (high/normal): {ratio:.2f} ({len(ans_h)} / {len(ans_n)})")
    diag = [p for p in ("surchargé", "tu sembles", "struggling", "confus") if p in ans_h.lower()]
    print(f"Diagnostic phrases in high-load answer: {diag or 'NONE'}")
    print(f"FORMAT OBLIGATOIRE in overload system prompt: {'FORMAT OBLIGATOIRE' in sys_h}")

    ok = red_h and not red_n and len(ans_h) < len(ans_n) * 0.6 and not diag
    print(f"\nOVERALL: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
