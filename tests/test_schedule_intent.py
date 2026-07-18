"""Unit tests for chat → calendar schedule intent + relative dates."""
from __future__ import annotations

from datetime import date

from schedule_intent import (
    detect_schedule_intent,
    resolve_relative_date,
    confirmation_message,
    infer_review_type,
    _looks_like_schedule_request,
)


GRAPH = [
    {"concept_id": "c-regime", "label": "Régime de change fixe"},
    {"concept_id": "c-ppp", "label": "Purchasing Power Parity"},
    {"concept_id": "c-bop", "label": "Balance des paiements"},
]


def test_resolve_tomorrow_en_fr():
    base = date(2026, 7, 16)
    assert resolve_relative_date("tomorrow", today=base) == "2026-07-17"
    assert resolve_relative_date("ajoute une session demain", today=base) == "2026-07-17"
    assert resolve_relative_date("today", today=base) == "2026-07-16"
    assert resolve_relative_date("dans 3 jours", today=base) == "2026-07-19"
    assert resolve_relative_date("in 2 days", today=base) == "2026-07-18"
    assert resolve_relative_date("this Friday", today=base) == "2026-07-17"  # Thu→Fri


def test_ambiguous_date_not_guessed():
    base = date(2026, 7, 16)
    assert resolve_relative_date("sometime next week", today=base) is None
    assert resolve_relative_date("cette semaine", today=base) is None


def test_detect_clear_schedule_graph_match():
    result = detect_schedule_intent(
        "Create a flashcard session on Régime de change fixe for this Friday",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 16),
    )
    assert result["is_schedule_intent"] is True
    assert result["needs_clarification"] is False
    assert result["scheduled_for"] == "2026-07-17"
    assert result["concept_id"] == "c-regime"
    assert result["review_type"] == "flashcard"
    assert result["origin_chat_message_id"]


def test_unknown_topic_asks_not_creates():
    result = detect_schedule_intent(
        "Add a session on Quantum Flubber Dynamics tomorrow",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 16),
    )
    assert result["is_schedule_intent"] is True
    assert result["needs_clarification"] is True
    assert "topic" in result["missing"]
    assert result["concept_id"] is None
    assert result["clarifying_question"]


def test_ambiguous_date_asks():
    result = detect_schedule_intent(
        "Schedule a review on Balance des paiements sometime next week",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 16),
    )
    assert result["is_schedule_intent"] is True
    assert result["needs_clarification"] is True
    assert "date" in result["missing"]
    assert result["scheduled_for"] is None


def test_infer_review_type():
    assert infer_review_type("flashcards on PPP") == "flashcard"
    assert infer_review_type("review PPP tomorrow") == "recall"


def test_resolve_bare_ordinal_day():
    base = date(2026, 7, 16)
    assert resolve_relative_date("add a quiz for 19th on the calendar", today=base) == "2026-07-19"
    assert resolve_relative_date("le 19", today=base) == "2026-07-19"
    # past day this month → next month
    assert resolve_relative_date("the 10th", today=base) == "2026-08-10"


def test_detect_quiz_on_calendar_phrase():
    """VERIFY phrasing: intent + date, but no Graph topic → clarify (never invent)."""
    result = detect_schedule_intent(
        "add a quiz for 19th on the calendar",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 16),
    )
    assert result["is_schedule_intent"] is True
    assert result["scheduled_for"] == "2026-07-19"
    assert result["needs_clarification"] is True
    assert "topic" in result["missing"]


def test_detect_quiz_on_calendar_with_concept_creates_ready():
    result = detect_schedule_intent(
        "add a quiz on Purchasing Power Parity for 19th on the calendar",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 16),
    )
    assert result["is_schedule_intent"] is True
    assert result["needs_clarification"] is False
    assert result["scheduled_for"] == "2026-07-19"
    assert result["concept_id"] == "c-ppp"


def test_detect_generate_verb_heuristic():
    """'generate' must hit the fast heuristic path (no LLM required)."""
    result = detect_schedule_intent(
        "generate a review session for balance of payments on 7th of August",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 17),
    )
    assert result["is_schedule_intent"] is True


def test_en_topic_synonym_matches_fr_graph():
    result = detect_schedule_intent(
        "add a review on balance of payments for August 7",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 17),
    )
    assert result["is_schedule_intent"] is True
    assert result["needs_clarification"] is False
    assert result["concept_id"] == "c-bop"
    assert result["scheduled_for"] == "2026-08-07"


def test_topic_extract_strips_date_and_calendar_tail():
    from schedule_intent import _extract_topic_heuristic
    assert (
        _extract_topic_heuristic(
            "add a quiz on Purchasing Power Parity for 19th on the calendar",
        )
        == "Purchasing Power Parity"
    )
    assert _extract_topic_heuristic("add a quiz for 19th on the calendar") is None


def test_confirmation_message_includes_type():
    msg = confirmation_message(
        concept_name="PPP",
        scheduled_for="2026-07-17",
        review_type="flashcard",
        lang="en",
    )
    assert "PPP" in msg
    assert "Flashcard" in msg
    assert "calendar" in msg.lower()


def test_flashcard_request_without_date_is_not_schedule():
    """Immediate flashcard/revision requests must NOT be schedule intent."""
    negatives = [
        "Create a short memorization (flashcard) session on « Multinationales (MNC) »",
        "Crée des flashcards sur la balance des paiements",
        "Lance une session de révision sur les taux de change",
        "Start a flashcard review on exchange rates",
        "Fais-moi des flashcards sur le chapitre 2",
        "Do a revision session on Multinationales",
    ]
    for msg in negatives:
        result = _looks_like_schedule_request(msg)
        assert not result, f"False positive on: {msg}"


def test_calendar_request_with_date_is_schedule():
    """Calendar scheduling with dates must still be detected."""
    positives = [
        "Ajoute une session demain sur les taux de change",
        "Schedule a flashcard session for next Monday on PPP",
        "Crée une session de révision pour vendredi",
        "Add a review to my calendar for July 25",
        "Planifie des flashcards pour la semaine prochaine",
    ]
    for msg in positives:
        result = _looks_like_schedule_request(msg)
        assert result, f"False negative on: {msg}"


def test_revision_mode_suppresses_heuristic_without_temporal():
    """Defense-in-depth: revision tab blocks schedule heuristic without date/calendar."""
    result = detect_schedule_intent(
        "Create a flashcard session on Régime de change fixe",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
        current_mode="revision",
    )
    assert result["is_schedule_intent"] is False


def test_missing_date_uses_simple_clarify_not_ambiguous():
    """Missing date entirely should ask 'which day', not 'not precise enough'."""
    result = detect_schedule_intent(
        "Add a flashcard session on Régime de change fixe to my calendar",
        known_concepts=GRAPH,
        mistral_client=None,
        lang="en",
    )
    assert result["is_schedule_intent"] is True
    assert result["needs_clarification"] is True
    assert "date" in result["missing"]
    assert result["clarifying_question"]
    assert "precise enough" not in result["clarifying_question"].lower()
    assert "which date" in result["clarifying_question"].lower()
