"""Session-end learning_mode.used roll-ups (Wave 1.6)."""

from __future__ import annotations

import logging
from collections import defaultdict
from typing import Any, Optional

from analytics_emit import emit_analytics_event
from analytics_time import active_time_between

logger = logging.getLogger("kapsul.analytics_session_modes")

ACTIVITY_TO_MODE = {
    "practice": "practice",
    "quiz": "verify",
    "explanation": "explain",
    "socratic": "socratic",
    "flashcard": "revision",
    "free_recall": "recall",
    "case_study": "case",
    "debate": "debate",
}


def _mode_from_event(row: dict) -> str:
    activity = (row.get("activity_type") or "").strip().lower()
    if activity in ACTIVITY_TO_MODE:
        return ACTIVITY_TO_MODE[activity]
    event_type = (row.get("event_type") or "").strip().lower()
    if event_type == "mode_changed":
        return activity or "unknown"
    return activity or "unknown"


def _session_result(events: list[dict]) -> str:
    if not events:
        return "abandoned"
    abandoned = any((e.get("event_type") or "") == "activity_abandoned" for e in events)
    if abandoned:
        return "abandoned"
    scores = [e.get("score") for e in events if e.get("score") is not None]
    if not scores:
        return "partial"
    avg = sum(float(s) for s in scores) / len(scores)
    if avg >= 0.65:
        return "succeeded"
    if avg >= 0.4:
        return "partial"
    return "abandoned"


def emit_learning_mode_rollups(
    db,
    *,
    user_id: str,
    session_id: str,
    course_id: str,
) -> list[dict]:
    """Emit one learning_mode.used event per mode observed in the session."""
    if not db or not user_id or not session_id:
        return []
    try:
        res = (
            db.table("learning_events")
            .select("*")
            .eq("user_id", user_id)
            .eq("session_id", session_id)
            .order("occurred_at")
            .execute()
        )
        rows = list(res.data or [])
    except Exception as e:
        logger.warning("[learning_mode.used] fetch failed: %s", e)
        return []

    by_mode: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        mode = _mode_from_event(row)
        by_mode[mode].append(row)

    emitted: list[dict] = []
    for mode, mode_events in by_mode.items():
        concept_ids = sorted({
            str(e.get("target_id"))
            for e in mode_events
            if e.get("target_id") and e.get("target_type") == "concept"
        })
        payload = {
            "mode": mode,
            "active_time": active_time_between(mode_events),
            "result": _session_result(mode_events),
            "concept_ids": concept_ids,
            "n_turns": len(mode_events),
        }
        result = emit_analytics_event(
            db,
            user_id=user_id,
            course_id=course_id or "unknown",
            event_type="learning_mode.used",
            idempotency_key=f"{session_id}:mode_used:{mode}",
            activity_type=mode if mode in ACTIVITY_TO_MODE else "practice",
            target_type="session",
            target_id=session_id,
            session_id=session_id,
            payload=payload,
        )
        if result:
            emitted.append(result)
    return emitted


def emit_session_completed_with_rollups(
    db,
    *,
    user_id: str,
    session_id: str,
    course_id: str,
    activity_type: str = "practice",
) -> None:
    """Emit session_completed then per-mode roll-ups."""
    emit_analytics_event(
        db,
        user_id=user_id,
        course_id=course_id or "unknown",
        event_type="session_completed",
        idempotency_key=f"{session_id}:completed",
        activity_type=activity_type,
        target_type="session",
        target_id=session_id,
        session_id=session_id,
    )
    emit_learning_mode_rollups(
        db,
        user_id=user_id,
        session_id=session_id,
        course_id=course_id,
    )
