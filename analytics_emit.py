"""Fire-and-forget LearningEvent v2 emissions for analytics pilot."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Optional

from learning_event_models import LearningEventCreate, LEGACY_EVENT_TYPE_MAP

logger = logging.getLogger("kapsul.analytics_emit")


def hints_to_guidance_level(hints: int) -> int:
    """Provisional mapping — guidance-mapping-0.1."""
    if hints <= 0:
        return 0
    if hints == 1:
        return 3
    return 4


def emit_analytics_event(
    db,
    *,
    user_id: str,
    course_id: str,
    event_type: str,
    idempotency_key: str,
    activity_type: str = "practice",
    target_type: str = "concept",
    target_id: Optional[str] = None,
    session_id: Optional[str] = None,
    task_id: Optional[str] = None,
    score: Optional[float] = None,
    guidance_level: Optional[int] = None,
    hints_requested: int = 0,
    self_reported_effort: Optional[int] = None,
    self_reported_confidence: Optional[str] = None,
    time_spent_sec: Optional[int] = None,
    attempts: int = 1,
    metadata: Optional[dict[str, Any]] = None,
    payload: Optional[dict[str, Any]] = None,
) -> Optional[dict]:
    """Insert one analytics event; never raises to callers."""
    if not db or not user_id or not event_type or not idempotency_key:
        return None
    try:
        from learning_event_store import insert_learning_event_row

        now = datetime.now(timezone.utc)
        row = {
            "user_id": user_id,
            "course_id": course_id or "unknown",
            "activity_type": activity_type,
            "target_type": target_type,
            "target_id": target_id or course_id or "unknown",
            "session_id": session_id,
            "event_type": event_type,
            "schema_version": "2.0",
            "task_id": task_id,
            "guidance_level": guidance_level if guidance_level is not None else hints_to_guidance_level(hints_requested),
            "occurred_at": now.isoformat(),
            "ingested_at": now.isoformat(),
            "idempotency_key": idempotency_key,
            "score": score,
            "hints_requested": hints_requested,
            "self_reported_effort": self_reported_effort,
            "self_reported_confidence": self_reported_confidence,
            "time_spent_sec": time_spent_sec,
            "attempts": attempts,
        }
        if metadata:
            import json
            row["misconception"] = json.dumps(metadata, ensure_ascii=False)[:500]
        if payload is not None:
            row["payload"] = payload
        result = insert_learning_event_row(db, row)
        return result
    except Exception as e:
        logger.warning("[analytics_emit] %s failed: %s", event_type, e)
        return None


def resolve_event_type(row: dict) -> Optional[str]:
    explicit = (row.get("event_type") or "").strip()
    if explicit:
        return explicit
    activity = (row.get("activity_type") or "").strip().lower()
    return LEGACY_EVENT_TYPE_MAP.get(activity)
