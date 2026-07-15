"""P1 LearningEvent persistence — dumb insert only, no scoring."""

from __future__ import annotations

from typing import Optional

from learning_event_models import LearningEventCreate, LearningEventResponse


def insert_learning_event(db, event: LearningEventCreate) -> LearningEventResponse:
    """Validate + write ONE event. No mastery or orchestration logic."""
    from learning_push import notify_learning_event_written

    row = {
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
    res = db.table("learning_events").insert(row).execute()
    if not res.data:
        raise RuntimeError("learning_events insert returned no row")
    saved = res.data[0]
    event_id = str(saved.get("id") or "")
    if event_id:
        notify_learning_event_written(
            event.user_id, event_id=event_id, source="p1_collector",
        )
    return LearningEventResponse.from_row(saved)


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
