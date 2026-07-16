"""Unit tests for chat → calendar schedule intent + relative dates."""
from __future__ import annotations

from datetime import date

from schedule_intent import (
    detect_schedule_intent,
    resolve_relative_date,
    confirmation_message,
)


def test_resolve_tomorrow_en_fr():
    base = date(2026, 7, 16)
    assert resolve_relative_date("tomorrow", today=base) == "2026-07-17"
    assert resolve_relative_date("ajoute une session demain", today=base) == "2026-07-17"
    assert resolve_relative_date("today", today=base) == "2026-07-16"
    assert resolve_relative_date("dans 3 jours", today=base) == "2026-07-19"


def test_detect_clear_schedule_creates_ready_payload():
    known = [{"concept_id": "fx-risk", "concept": "risque de change"}]
    result = detect_schedule_intent(
        "Add a session on risque de change tomorrow",
        known_concepts=known,
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 16),
    )
    assert result["is_schedule_intent"] is True
    assert result["needs_clarification"] is False
    assert result["scheduled_for"] == "2026-07-17"
    assert "change" in (result["concept_name"] or "").lower() or result["concept_id"]


def test_detect_ambiguous_asks_clarification():
    result = detect_schedule_intent(
        "Add a session tomorrow",
        known_concepts=[],
        mistral_client=None,
        lang="en",
        today=date(2026, 7, 16),
    )
    assert result["is_schedule_intent"] is True
    assert result["needs_clarification"] is True
    assert "topic" in result["missing"]
    assert result["clarifying_question"]


def test_non_schedule_message_ignored():
    result = detect_schedule_intent(
        "Explain exchange risk to me",
        known_concepts=[{"concept": "exchange risk"}],
        mistral_client=None,
        lang="en",
    )
    assert result["is_schedule_intent"] is False


def test_confirmation_message_mentions_calendar():
    msg = confirmation_message(
        concept_name="PPP",
        scheduled_for="2026-07-17",
        lang="en",
    )
    assert "PPP" in msg
    assert "2026-07-17" in msg
    assert "calendar" in msg.lower()
