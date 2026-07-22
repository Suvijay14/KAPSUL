"""P1 LearningEvent persistence — dumb insert only, no scoring."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from learning_event_models import LearningEventCreate, LearningEventResponse


def _row_from_create(event: LearningEventCreate) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    row: dict[str, Any] = {
        "user_id": event.user_id,
        "course_id": event.course_id,
        "activity_type": event.activity_type,
        "target_type": event.target_type,
        "target_id": event.target_id,
        "score": event.score,
        "time_spent_sec": event.time_spent_sec,
        "attempts": event.attempts,
        "hints_requested": event.hints_requested,
        "self_reported_difficulty": event.self_reported_difficulty,
        "self_reported_confidence": event.self_reported_confidence,
        "free_text_answer": event.free_text_answer,
    }
    if event.session_id:
        row["session_id"] = event.session_id
    if event.event_type:
        row["event_type"] = event.event_type
    if event.schema_version:
        row["schema_version"] = event.schema_version
    if event.task_id:
        row["task_id"] = event.task_id
    if event.guidance_level is not None:
        row["guidance_level"] = event.guidance_level
    if event.self_reported_effort is not None:
        row["self_reported_effort"] = event.self_reported_effort
    if event.payload is not None:
        row["payload"] = event.payload
    row["occurred_at"] = (event.occurred_at or now).isoformat()
    row["ingested_at"] = now.isoformat()
    if event.idempotency_key:
        row["idempotency_key"] = event.idempotency_key
    return row


def insert_learning_event_row(db, row: dict[str, Any]) -> Optional[dict]:
    """Low-level insert with idempotency; returns {row, duplicate}."""
    from learning_push import notify_learning_event_written

    idem = (row.get("idempotency_key") or "").strip()
    if idem:
        try:
            existing = (
                db.table("learning_events")
                .select("*")
                .eq("idempotency_key", idem)
                .limit(1)
                .execute()
            )
            if existing.data:
                return {"row": existing.data[0], "duplicate": True}
        except Exception:
            pass

    now = datetime.now(timezone.utc).isoformat()
    if not row.get("occurred_at"):
        row["occurred_at"] = now
    if not row.get("ingested_at"):
        row["ingested_at"] = now

    try:
        res = db.table("learning_events").insert(row).execute()
    except Exception as e:
        err = str(e).lower()
        if idem and ("duplicate" in err or "unique" in err):
            check = (
                db.table("learning_events")
                .select("*")
                .eq("idempotency_key", idem)
                .limit(1)
                .execute()
            )
            if check.data:
                return {"row": check.data[0], "duplicate": True}
        raise

    if not res.data:
        raise RuntimeError("learning_events insert returned no row")
    saved = res.data[0]
    event_id = str(saved.get("id") or "")
    user_id = row.get("user_id")
    if event_id and user_id and not idem:
        notify_learning_event_written(
            str(user_id), event_id=event_id, source="p1_collector",
        )
    elif event_id and user_id:
        notify_learning_event_written(
            str(user_id), event_id=event_id, source="analytics_v2",
        )
    return {"row": saved, "duplicate": False}


def insert_learning_event(db, event: LearningEventCreate) -> LearningEventResponse:
    """Validate + write ONE event. No mastery or orchestration logic."""
    result = insert_learning_event_row(db, _row_from_create(event))
    if not result:
        raise RuntimeError("insert failed")
    return LearningEventResponse.from_row(
        result["row"], duplicate=bool(result.get("duplicate")),
    )


def fetch_recent_learning_events(
    db,
    user_id: str,
    limit: int = 20,
    course_id: Optional[str] = None,
) -> list[LearningEventResponse]:
    q = (
        db.table("learning_events")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
    )
    if course_id:
        q = q.eq("course_id", course_id)
    res = q.execute()
    return [LearningEventResponse.from_row(r) for r in (res.data or [])]
