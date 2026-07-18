"""Unit tests for chat → calendar schedule intent + relative dates."""
from __future__ import annotations

from datetime import date

from schedule_intent import (
    detect_schedule_intent,
    resolve_relative_date,
    confirmation_message,
    infer_review_type,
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
