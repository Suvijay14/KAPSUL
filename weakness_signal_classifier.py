"""
Phase 2 weakness turn-signal classifier — separate from tutor prompt.

Judges ONE turn only (never standing weakness). Defaults to no signal.
The tutor LLM must never receive this prompt or its output.
"""

from __future__ import annotations

import json
import re
from typing import Any, Optional

from interpretation_layer import _parse_json_object

# --- Per-turn weight ceilings (enforced in code after classifier) ---
LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN = 0.35

WEIGHT_CAP_CONFUSION_MARKER = 0.35
WEIGHT_CAP_SHALLOW_LOOP = 0.25
WEIGHT_CAP_CORRECTION_REPEAT = 0.30

SIGNAL_WEIGHT_CAPS: dict[str, float] = {
    "confusion_marker": WEIGHT_CAP_CONFUSION_MARKER,
    "shallow_loop": WEIGHT_CAP_SHALLOW_LOOP,
    "correction_repeat": WEIGHT_CAP_CORRECTION_REPEAT,
}

VALID_SIGNAL_TYPES = frozenset(SIGNAL_WEIGHT_CAPS.keys())

# Shallow-loop deterministic gate: need this many prior explication touches (incl. current)
SHALLOW_LOOP_MIN_EXPLICATION_TOUCHES = 4

CORRECTION_MARKERS = re.compile(
    r"(incorrect|not quite|actually|ce n'est pas|pas tout à fait|correction|"
    r"en fait|wrong|erreur|mal|confus)",
    re.IGNORECASE,
)


def _phrase_in_message(phrase: str, message: str) -> bool:
    if not phrase or not message:
        return False
    return phrase.strip().lower() in message.lower()


def clamp_llm_signal_weight(signal_type: str, proposed: float) -> float:
    """Hard cap per signal type and global per-turn ceiling."""
    cap = SIGNAL_WEIGHT_CAPS.get(signal_type, LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN)
    return round(min(max(proposed, 0.0), cap, LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN), 4)


def validate_and_clamp_signal(
    signal: dict,
    *,
    message: str,
    signal_type: str,
) -> Optional[dict]:
    """Drop uncertain signals; require grounded trigger_phrase in student message."""
    phrase = (signal.get("trigger_phrase") or "").strip()
    if not phrase or not _phrase_in_message(phrase, message):
        return None
    confidence = (signal.get("confidence") or "").strip().lower()
    if confidence == "low":
        return None
    if signal.get("emit") is False:
        return None
    weight = clamp_llm_signal_weight(signal_type, float(signal.get("weight") or 0))
    if weight <= 0:
        return None
    return {
        "type": signal_type,
        "weight": weight,
        "trigger_phrase": phrase[:200],
        "classifier_reason": (signal.get("reason") or "")[:300],
        "confidence": confidence or "medium",
    }


def _count_explication_touches(events: list[dict]) -> int:
    n = 0
    for e in events:
        mode = (e.get("tutor_mode") or e.get("activity_type") or "").lower()
        if mode == "explication" and e.get("concept_id"):
            n += 1
    return n


def _has_deep_modes(events: list[dict]) -> bool:
    deep = {"verification", "entrainement", "teach_back", "correction"}
    for e in events:
        mode = (e.get("tutor_mode") or e.get("activity_type") or "").lower()
        if mode in deep:
            return True
    return False


def _last_assistant_text(history: Optional[list[dict]]) -> str:
    for h in reversed(history or []):
        if h.get("role") == "assistant" and h.get("content"):
            return str(h["content"])[:1500]
    return ""


def classify_weakness_turn_signals(
    mistral_client,
    *,
    message: str,
    history: Optional[list[dict]] = None,
    concept_id: Optional[str],
    concept_label: str = "",
    tutor_mode: str = "explication",
    prior_concept_events: Optional[list[dict]] = None,
) -> list[dict]:
    """
    Classify at most one instance of each LLM signal type for this turn.
    Returns [] when no concept match or classifier unavailable (default: no signal).
    """
    if not mistral_client or not concept_id or not (message or "").strip():
        return []

    prior = prior_concept_events or []
    explication_touches = _count_explication_touches(prior) + (
        1 if (tutor_mode or "").lower() == "explication" else 0
    )
    allow_shallow = (
        explication_touches >= SHALLOW_LOOP_MIN_EXPLICATION_TOUCHES
        and not _has_deep_modes(prior)
    )
    last_assistant = _last_assistant_text(history)
    allow_correction = bool(last_assistant) and bool(CORRECTION_MARKERS.search(last_assistant))

    eligible = ["confusion_marker"]
    if allow_shallow:
        eligible.append("shallow_loop")
    if allow_correction:
        eligible.append("correction_repeat")

    prompt = f"""Analyze this ONE student chat turn for weakness TURN signals only.
You judge this message only — NOT overall mastery or standing weakness.

CONCEPT: {concept_label or concept_id}
TUTOR MODE: {tutor_mode}
ELIGIBLE SIGNAL TYPES THIS TURN: {json.dumps(eligible)}

STUDENT MESSAGE:
{message[:1500]}

PRIOR ASSISTANT MESSAGE (if any):
{last_assistant[:1200] or "(none)"}

PRIOR CONTEXT:
- Explication touches on this concept (incl. this turn): {explication_touches}
- Deep assessment modes used before: {"yes" if _has_deep_modes(prior) else "no"}

Return ONLY JSON:
{{
  "signals": [
    {{
      "type": "confusion_marker"|"shallow_loop"|"correction_repeat",
      "emit": true|false,
      "trigger_phrase": "exact substring copied from STUDENT MESSAGE only",
      "confidence": "high"|"medium"|"low",
      "weight": 0.0-0.35,
      "reason": "one short sentence"
    }}
  ]
}}

RULES — bias toward NO signal (under-flagging is correct):
- confusion_marker: ONLY if student expresses genuine confusion/frustration ("I don't understand", "wait why", re-asking because lost). NOT plain curiosity ("what is X?", "explain X", "how does X work?").
- shallow_loop: ONLY if eligible AND message stays at basic definitional level after many prior explication returns — NOT a first or second question.
- correction_repeat: ONLY if eligible AND student repeats the same misunderstanding after tutor correction — NOT a new question.
- If unsure, set emit:false or return empty signals array.
- trigger_phrase MUST be copied verbatim from STUDENT MESSAGE; if you cannot quote one, emit:false.
- Never emit more than one entry per type.
- Default when nothing applies: {{"signals": []}}"""

    default: list[dict] = []
    try:
        resp = mistral_client.chat.complete(
            model="mistral-small-latest",
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You detect per-turn learning weakness signals. "
                        "Default to no signal. JSON only. Never diagnose standing weakness."
                    ),
                },
                {"role": "user", "content": prompt},
            ],
            max_tokens=400,
            temperature=0.1,
        )
        parsed = _parse_json_object(resp.choices[0].message.content)
        raw_signals = parsed.get("signals") or []
    except Exception as e:
        print(f"[weakness_clf] classification failed: {e}")
        return default

    if not isinstance(raw_signals, list):
        return default

    seen_types: set[str] = set()
    validated: list[dict] = []

    for raw in raw_signals:
        if not isinstance(raw, dict):
            continue
        stype = (raw.get("type") or "").strip().lower()
        if stype not in VALID_SIGNAL_TYPES or stype not in eligible:
            continue
        if stype in seen_types:
            continue
        if raw.get("emit") is False:
            continue
        cleaned = validate_and_clamp_signal(raw, message=message, signal_type=stype)
        if cleaned:
            seen_types.add(stype)
            validated.append(cleaned)

    return validated
