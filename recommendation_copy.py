"""
LLM copywriting for guided-action recommendations.

The rule engine (recommendation_engine.recommend_next_action) owns ACTION selection.
This module only phrases rationale / why / prompt / estimated_time_minutes.
On any LLM failure → resolve_static_copy + generated_by='default_fallback'.
"""
from __future__ import annotations

import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Any, Optional

from recommendation_engine import ESTIMATED_MINUTES, resolve_static_copy

logger = logging.getLogger(__name__)

# Card appears after the chat answer; 4s is enough for a tiny JSON copy call and
# short enough that a hang never leaves GuidedActionCard on its skeleton.
RECOMMEND_COPY_TIMEOUT_S = 4.0

_REQUIRED_KEYS = ("rationale_text", "why_text", "estimated_time_minutes", "prompt_text")


def summarize_evidence(events: list[dict], limit: int = 5) -> str:
    """Short evidence summary for the copywriting prompt (not for action selection)."""
    if not events:
        return "no learning_events yet"
    parts = []
    for ev in events[:limit]:
        activity = ev.get("activity_type") or ev.get("tutor_mode") or "?"
        clf = ev.get("classification") or ("correct" if ev.get("correct") is True else "n/a")
        parts.append(f"{activity}/{clf}")
    return ", ".join(parts)


def _strip_json_fences(raw: str) -> str:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def parse_llm_copy_json(raw: str) -> dict:
    """Parse structured JSON only — rejects prose / malformed payloads."""
    text = _strip_json_fences(raw)
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("LLM copy must be a JSON object")
    return data


def validate_llm_copy_payload(data: dict) -> dict[str, Any]:
    """
    Validate LLM copy contract.
    Raises ValueError on any violation (caller maps to default_fallback).
    """
    if not isinstance(data, dict):
        raise ValueError("payload must be a dict")
    for key in _REQUIRED_KEYS:
        if key not in data:
            raise ValueError(f"missing key: {key}")

    rationale = data["rationale_text"]
    why = data["why_text"]
    prompt = data["prompt_text"]
    minutes = data["estimated_time_minutes"]

    if not isinstance(rationale, str) or not rationale.strip():
        raise ValueError("rationale_text must be a non-empty string")
    if not isinstance(why, str) or not why.strip():
        raise ValueError("why_text must be a non-empty string")
    if not isinstance(prompt, str) or not prompt.strip():
        raise ValueError("prompt_text must be a non-empty string")
    if isinstance(minutes, bool) or not isinstance(minutes, (int, float)):
        raise ValueError("estimated_time_minutes must be a number")
    minutes_i = int(minutes)
    if minutes_i != minutes:
        # reject 3.5 etc. — keep simple ints for UI
        if abs(float(minutes) - minutes_i) > 1e-9:
            raise ValueError("estimated_time_minutes must be an integer 1–60")
    if minutes_i < 1 or minutes_i > 60:
        raise ValueError("estimated_time_minutes out of range (1–60)")

    return {
        "rationale_text": rationale.strip(),
        "why_text": why.strip(),
        "prompt_text": prompt.strip(),
        "estimated_time_minutes": minutes_i,
    }


def _build_copy_prompt(
    *,
    concept_name: str,
    evidence_summary: str,
    action: str,
    reason_code: str,
    lang: str,
    next_concept_name: str = "",
) -> str:
    locale = "en" if (lang or "").lower().startswith("en") else "fr"
    next_line = ""
    if action == "continue" and next_concept_name:
        next_line = f"Next concept name: {next_concept_name}\n"
    return (
        "You write short student-facing copy for a learning coach card.\n"
        "Return STRUCTURED JSON ONLY — no markdown, no fences, no prose outside JSON.\n"
        "Schema: "
        '{"rationale_text": string, "why_text": string, '
        '"estimated_time_minutes": number, "prompt_text": string}\n'
        "Rules: estimated_time_minutes integer 1–60; all strings non-empty; "
        "prompt_text is what the student will send in chat (editable).\n"
        "Do NOT choose or change the recommended action — it is already decided.\n"
        f"Language: {'French' if locale == 'fr' else 'English'}\n"
        f"Concept: {concept_name}\n"
        f"Chosen action (fixed): {action}\n"
        f"Reason code (fixed): {reason_code}\n"
        f"Recent evidence summary: {evidence_summary}\n"
        f"{next_line}"
    )


def _call_mistral_copy(client: Any, prompt: str) -> str:
    response = client.chat.complete(
        model="mistral-small-latest",
        messages=[{"role": "user", "content": prompt}],
        max_tokens=400,
        temperature=0.3,
    )
    return response.choices[0].message.content or ""


def generate_recommendation_copy(
    *,
    action: str,
    reason_code: str,
    concept_name: str,
    evidence_summary: str,
    lang: str = "fr",
    next_concept_name: str = "",
    client: Any = None,
    timeout_s: float = RECOMMEND_COPY_TIMEOUT_S,
) -> dict[str, Any]:
    """
    LLM copy on success (generated_by='llm'); otherwise static fallback.

    Never raises to the caller for LLM/validation failures — always returns usable copy.
    Never changes `action` / `reason_code`.
    """
    static = resolve_static_copy(
        action=action,
        reason_code=reason_code,
        concept_name=concept_name,
        lang=lang,
    )
    fallback = {
        "rationale_text": static["rationale_text"],
        "why_text": static["why_text"],
        "prompt_text": static["prompt_text"],
        "action_label": static["action_label"],
        "estimated_time_minutes": ESTIMATED_MINUTES.get(action, 5),
        "generated_by": "default_fallback",
        "fallback_cause": None,
        "lang": static["lang"],
    }

    if client is None:
        # Copy degraded (no model) — WARNING, not ERROR (ERROR is reserved for p8 persist).
        logger.warning(
            "[recommend.copy.fallback] cause=no_client — static copy used "
            "(generated_by=default_fallback)"
        )
        return {**fallback, "fallback_cause": "no_client"}

    prompt = _build_copy_prompt(
        concept_name=concept_name or "",
        evidence_summary=evidence_summary or "no learning_events yet",
        action=action,
        reason_code=reason_code,
        lang=lang,
        next_concept_name=next_concept_name or "",
    )

    try:
        with ThreadPoolExecutor(max_workers=1) as pool:
            fut = pool.submit(_call_mistral_copy, client, prompt)
            raw = fut.result(timeout=timeout_s)
        parsed = parse_llm_copy_json(raw)
        validated = validate_llm_copy_payload(parsed)
        return {
            **validated,
            "action_label": static["action_label"],
            "generated_by": "llm",
            "fallback_cause": None,
            "lang": static["lang"],
        }
    except FuturesTimeoutError:
        logger.warning(
            "[recommend.copy.fallback] cause=timeout after %ss — static copy used "
            "(generated_by=default_fallback; lower cap or check model latency)",
            timeout_s,
        )
        return {**fallback, "fallback_cause": "timeout"}
    except Exception as exc:
        if isinstance(exc, (json.JSONDecodeError, ValueError, TypeError, KeyError)):
            cause = "parse_or_validation"
        else:
            cause = "api_or_other"
        logger.warning(
            "[recommend.copy.fallback] cause=%s — static copy used "
            "(generated_by=default_fallback): %s",
            cause,
            exc,
        )
        return {**fallback, "fallback_cause": cause}
