"""
Rule-based next-action recommendations (pure function, no I/O).

The LLM layer (Phase 2) may phrase copy, but must not override the Continue
hard gate or invent mastery without learning_events evidence.
"""
from __future__ import annotations

import logging
from typing import Any, Optional

logger = logging.getLogger(__name__)

ACTIONS = ("understand", "apply", "test", "memorize", "continue")

REASON_CODES = (
    "no_evidence",
    "explanation_only",
    "applied_untested",
    "tested_exam_relevant",
    "tested_continue",
    "continue_gate_downgrade",
    "legacy_score_without_evidence",
)

# Static time estimates (minutes) — LLM may refine later
ESTIMATED_MINUTES = {
    "understand": 5,
    "apply": 8,
    "test": 6,
    "memorize": 5,
    "continue": 3,
}

# ---------------------------------------------------------------------------
# Evidence vocabulary
# Adding a new activity_type (or tutor_mode alias) requires updating
# ACTIVITY_TYPE_CATEGORY below. The normalizer will fail loudly until you do —
# unrecognized values must never silently bucket into explanation/apply/test.
# ---------------------------------------------------------------------------

# Spec five + internal "explanation_received" for explain-only evidence.
CANONICAL_EVENT_TYPES = frozenset({
    "exercise_completed",
    "correct_answer",
    "quiz_passed",
    "explained_unassisted",
    "flashcard_session_completed",
    "explanation_received",
})

# Category → how the row ladders into CANONICAL_EVENT_TYPES.
# Values observed in live learning_events (2026-07) are all listed here.
ACTIVITY_TYPE_CATEGORY: dict[str, str] = {
    # explain family
    "explication": "explain",
    "explain": "explain",
    "explanation": "explain",
    "mini_check": "explain",
    "teach_back": "explain",
    "correction": "explain",
    "debat": "explain",
    "metacognition": "explain",
    # apply / practice
    "entrainement": "apply",
    "practice": "apply",
    "exercise": "apply",
    "exercice": "apply",
    "entrelacement": "apply",
    # flashcards (apply subtype)
    "flashcard": "flashcard",
    "flashcards": "flashcard",
    # independent test / recall
    "verification": "test",
    "verify": "test",
    "check": "test",
    "quiz": "test",
    "socratique": "test",
    "socratic": "test",
    "rappel_libre": "test",
}

KNOWN_CLASSIFICATIONS = frozenset({
    "correct",
    "partially_correct",
    "incorrect",
    "confused",
    "not_applicable",
    "explained_unassisted",
})

_MASTERY_CLASSIFICATIONS = frozenset({"correct", "partially_correct"})
_TEST_ACTIVITIES = frozenset(
    k for k, cat in ACTIVITY_TYPE_CATEGORY.items() if cat == "test"
)


class UnrecognizedLearningSignalError(ValueError):
    """Raised when activity_type / event_type / classification is not in the map."""


def _event_type(event: dict) -> Optional[str]:
    """
    Normalize to a canonical evidence bucket.

    Raises UnrecognizedLearningSignalError on unknown activity_type, tutor_mode,
    event_type, or classification — never silently defaults into a bucket.
    """
    explicit = (event.get("event_type") or "").strip().lower()
    if explicit:
        if explicit in CANONICAL_EVENT_TYPES:
            return explicit
        raise UnrecognizedLearningSignalError(
            f"unrecognized event_type={explicit!r}"
        )

    activity = (
        event.get("activity_type")
        or event.get("tutor_mode")
        or ""
    ).strip().lower()
    classification = (event.get("classification") or "").strip().lower()
    correct = event.get("correct")

    if activity and activity not in ACTIVITY_TYPE_CATEGORY:
        raise UnrecognizedLearningSignalError(
            f"unrecognized activity_type/tutor_mode={activity!r} "
            f"(update ACTIVITY_TYPE_CATEGORY)"
        )

    if classification and classification not in KNOWN_CLASSIFICATIONS:
        raise UnrecognizedLearningSignalError(
            f"unrecognized classification={classification!r}"
        )

    category = ACTIVITY_TYPE_CATEGORY.get(activity) if activity else None

    if category == "explain":
        # Graded explain-mode turns stay explanation evidence (not independent test).
        return "explanation_received"

    if category == "flashcard":
        return "flashcard_session_completed"

    if category == "apply":
        return "exercise_completed"

    if category == "test":
        if classification in _MASTERY_CLASSIFICATIONS or correct is True:
            return "quiz_passed"
        # Attempted a test without pass — applied evidence for the ladder
        return "exercise_completed"

    if classification == "explained_unassisted":
        return "explained_unassisted"

    if classification in _MASTERY_CLASSIFICATIONS or correct is True:
        return "correct_answer"

    # Known non-mastery classification with no activity (or empty): turn happened,
    # but only as weak explanation-level evidence.
    if classification:
        return "explanation_received"

    return None


def _has_real_mastery_evidence(events: list[dict]) -> bool:
    """
    Continue may only fire when these evidence types exist for THIS concept.
    Gate exists so an LLM layer cannot advance a student on fabricated confidence.
    """
    for ev in events:
        et = _event_type(ev)
        if et in ("quiz_passed", "explained_unassisted"):
            return True
        # Also accept correct_answer on a test activity
        if et == "correct_answer":
            activity = (ev.get("activity_type") or ev.get("tutor_mode") or "").lower()
            if activity in _TEST_ACTIVITIES:
                return True
    return False


def _scan_evidence(events: list[dict]) -> dict[str, bool]:
    has_explanation = False
    has_applied = False
    has_tested = False

    for ev in events:
        et = _event_type(ev)
        if et is None:
            continue
        if et in ("explanation_received",):
            has_explanation = True
        elif et in ("exercise_completed", "flashcard_session_completed"):
            has_applied = True
            has_explanation = True
        elif et == "correct_answer":
            # Naive path may treat any correct as "tested"; the Continue hard
            # gate still requires quiz_passed / explained_unassisted (or a
            # correct_answer on an explicit test activity).
            has_applied = True
            has_explanation = True
            has_tested = True
        elif et in ("quiz_passed", "explained_unassisted"):
            has_tested = True
            has_applied = True
            has_explanation = True

    return {
        "has_explanation": has_explanation,
        "has_applied": has_applied,
        "has_tested": has_tested,
    }


def _no_evidence_result(reason: str = "no_evidence") -> dict[str, Any]:
    return {
        "recommended_action": "understand",
        "reason_code": reason,
        "estimated_time_minutes": ESTIMATED_MINUTES["understand"],
    }


def recommend_next_action(input_data: dict) -> dict[str, Any]:
    """
    Pure rule engine (normalization may log ERROR on unrecognized signals).

    Input:
      concept: { id, name, position_in_course?, next_concept_id?, is_exam_relevant }
      mastery: { score, has_real_evidence }
      recent_events: learning_events[] newest first (for THIS concept)
      revision_stage: new | learning | reviewing | mastered  (informational)

    Returns:
      { recommended_action, reason_code, estimated_time_minutes }
    """
    concept = input_data.get("concept") or {}
    mastery = input_data.get("mastery") or {}
    recent_events = list(input_data.get("recent_events") or [])

    has_real_evidence = bool(mastery.get("has_real_evidence"))
    # Legacy fake scores without evidence must never look "mastered"
    if not has_real_evidence:
        recent_events = []

    is_exam_relevant = bool(concept.get("is_exam_relevant"))

    if not recent_events:
        reason = (
            "legacy_score_without_evidence"
            if not has_real_evidence and mastery.get("score") not in (None, 0, 0.0)
            else "no_evidence"
        )
        return _no_evidence_result(reason)

    try:
        flags = _scan_evidence(recent_events)
    except UnrecognizedLearningSignalError as exc:
        # Prefer student-facing no_evidence over a 500 on /recommend-next-action.
        # Never degrade toward continue/memorize on unknown vocabulary.
        logger.error(
            "recommendation_engine: unrecognized learning signal — "
            "returning no_evidence. %s",
            exc,
        )
        return _no_evidence_result("no_evidence")

    if not flags["has_explanation"] and not flags["has_applied"] and not flags["has_tested"]:
        action, reason = "understand", "no_evidence"
    elif flags["has_explanation"] and not flags["has_applied"]:
        action, reason = "apply", "explanation_only"
    elif flags["has_applied"] and not flags["has_tested"]:
        action, reason = "test", "applied_untested"
    elif flags["has_tested"] and is_exam_relevant:
        action, reason = "memorize", "tested_exam_relevant"
    elif flags["has_tested"] and not is_exam_relevant:
        action, reason = "continue", "tested_continue"
    else:
        action, reason = "understand", "no_evidence"

    # HARD GATE — non-negotiable. Continue requires real mastery evidence on
    # the current concept. Prevents LLM layer (Phase 2+) from advancing on
    # fabricated confidence.
    try:
        if action == "continue" and not _has_real_mastery_evidence(recent_events):
            action = "test"
            reason = "continue_gate_downgrade"
    except UnrecognizedLearningSignalError as exc:
        logger.error(
            "recommendation_engine: unrecognized learning signal during continue "
            "gate — returning no_evidence. %s",
            exc,
        )
        return _no_evidence_result("no_evidence")

    return {
        "recommended_action": action,
        "reason_code": reason,
        "estimated_time_minutes": ESTIMATED_MINUTES[action],
    }


# Static prompt key stubs (frontend/i18n resolves copy). Kept here so Phase 2
# LLM can replace generation in one place.
PROMPT_KEYS = {
    "understand": "guidedAction.prompt.understand",
    "apply": "guidedAction.prompt.apply",
    "test": "guidedAction.prompt.test",
    "memorize": "guidedAction.prompt.memorize",
    "continue": "guidedAction.prompt.continue",
}

RATIONALE_KEYS = {
    "no_evidence": "guidedAction.reason.no_evidence",
    "explanation_only": "guidedAction.reason.explanation_only",
    "applied_untested": "guidedAction.reason.applied_untested",
    "tested_exam_relevant": "guidedAction.reason.tested_exam_relevant",
    "tested_continue": "guidedAction.reason.tested_continue",
    "continue_gate_downgrade": "guidedAction.reason.continue_gate_downgrade",
    "legacy_score_without_evidence": "guidedAction.reason.legacy_score_without_evidence",
}


def prompt_key_for_action(action: str) -> str:
    return PROMPT_KEYS.get(action, PROMPT_KEYS["test"])


def rationale_key_for_reason(reason_code: str) -> str:
    return RATIONALE_KEYS.get(reason_code, RATIONALE_KEYS["no_evidence"])


# Static FR/EN copy for Phase 1 (no LLM). Frontend chrome uses i18n keys;
# these fill rationale_text / prompt_text persisted on action_recommendations.
_STATIC_COPY = {
    "fr": {
        "rationale": {
            "no_evidence": "Commence par bien comprendre cette notion avant d’avancer.",
            "explanation_only": "Tu as une explication — passe à la pratique guidée.",
            "applied_untested": "Tu as pratiqué — vérifie maintenant ta compréhension.",
            "tested_exam_relevant": "Bonne maîtrise testée — ancre-la en mémoire pour l’examen.",
            "tested_continue": "Tu as démontré ta compréhension — tu peux passer à la suite.",
            "continue_gate_downgrade": "Vérifie d’abord ta compréhension avec des questions progressives.",
            "legacy_score_without_evidence": "Pas encore de preuve réelle — recommençons par comprendre.",
        },
        "why": {
            "no_evidence": "Aucune preuve d’apprentissage enregistrée pour cette notion.",
            "explanation_only": "Tu as reçu une explication, sans exercice appliqué.",
            "applied_untested": "Tu as appliqué, mais pas encore testé en autonomie.",
            "tested_exam_relevant": "Notion pertinente pour l’examen — la mémorisation aide.",
            "tested_continue": "Preuve de maîtrise présente — la suite est débloquée.",
            "continue_gate_downgrade": "Continue n’est possible qu’avec une vraie preuve de maîtrise.",
            "legacy_score_without_evidence": "Le score affiché n’est pas adossé à des learning_events.",
        },
        "prompt": {
            "understand": "Explique-moi clairement « {concept} » avec un exemple simple.",
            "apply": "Propose-moi un exercice guidé progressif sur « {concept} ».",
            "test": "Vérifie ma compréhension de « {concept} » avec trois questions progressives.",
            "memorize": "Crée une mini-session de mémorisation (flashcards) sur « {concept} ».",
            "continue": "Quelle est la prochaine notion après « {concept} » et comment y entrer ?",
        },
        "action_label": {
            "understand": "Comprendre",
            "apply": "Appliquer",
            "test": "Tester",
            "memorize": "Mémoriser",
            "continue": "Continuer",
        },
    },
    "en": {
        "rationale": {
            "no_evidence": "Start by understanding this concept before moving on.",
            "explanation_only": "You’ve seen an explanation — time for guided practice.",
            "applied_untested": "You’ve practiced — now check your understanding independently.",
            "tested_exam_relevant": "You’ve tested well — lock it in with spaced memorization.",
            "tested_continue": "You’ve shown mastery — you’re ready for the next concept.",
            "continue_gate_downgrade": "First check your understanding with three progressive questions.",
            "legacy_score_without_evidence": "No real evidence yet — start by understanding.",
        },
        "why": {
            "no_evidence": "No learning evidence recorded for this concept yet.",
            "explanation_only": "You received an explanation without applied practice.",
            "applied_untested": "You applied it, but haven’t been tested independently.",
            "tested_exam_relevant": "Exam-relevant concept — memorization helps retention.",
            "tested_continue": "Real mastery evidence exists — next concept is unlocked.",
            "continue_gate_downgrade": "Continue requires real mastery evidence for this concept.",
            "legacy_score_without_evidence": "Displayed score isn’t backed by learning_events.",
        },
        "prompt": {
            "understand": "Explain « {concept} » clearly with a simple example.",
            "apply": "Give me a guided progressive exercise on « {concept} ».",
            "test": "Check your understanding of « {concept} » with three progressive questions.",
            "memorize": "Create a short memorization (flashcard) session on « {concept} ».",
            "continue": "What’s the next concept after « {concept} » and how should I start it?",
        },
        "action_label": {
            "understand": "Understand",
            "apply": "Apply",
            "test": "Test",
            "memorize": "Memorize",
            "continue": "Continue",
        },
    },
}


def resolve_static_copy(
    *,
    action: str,
    reason_code: str,
    concept_name: str,
    lang: str = "fr",
) -> dict[str, str]:
    """Return student-facing rationale / why / prompt for Phase 1 (static)."""
    locale = "en" if (lang or "").lower().startswith("en") else "fr"
    pack = _STATIC_COPY[locale]
    concept = concept_name or ("cette notion" if locale == "fr" else "this concept")
    prompt_tpl = pack["prompt"].get(action) or pack["prompt"]["test"]
    return {
        "rationale_text": pack["rationale"].get(reason_code) or pack["rationale"]["no_evidence"],
        "why_text": pack["why"].get(reason_code) or pack["why"]["no_evidence"],
        "prompt_text": prompt_tpl.format(concept=concept),
        "action_label": pack["action_label"].get(action) or action,
        "lang": locale,
    }


def build_recommendation_payload(input_data: dict, lang: str = "fr") -> dict[str, Any]:
    """Rule engine + static copy in one call (still pure — no I/O)."""
    decision = recommend_next_action(input_data)
    concept = input_data.get("concept") or {}
    copy = resolve_static_copy(
        action=decision["recommended_action"],
        reason_code=decision["reason_code"],
        concept_name=concept.get("name") or concept.get("label") or "",
        lang=lang,
    )
    return {**decision, **copy}
