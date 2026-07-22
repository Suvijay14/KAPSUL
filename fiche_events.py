"""Centralized fiche signal event emissions (Wave 1)."""

from __future__ import annotations

from typing import Any, Optional

from analytics_emit import emit_analytics_event, hints_to_guidance_level

HELP_TYPE_MAP = {
    "indice": "indice",
    "hint": "indice",
    "reformulation": "reformulation",
    "exemple": "exemple",
    "example": "exemple",
    "solution": "solution",
    "correction": "solution",
}


def normalize_help_type(raw: str) -> str:
    key = (raw or "indice").strip().lower()
    return HELP_TYPE_MAP.get(key, "indice")


def emit_help_requested(
    db,
    *,
    user_id: str,
    course_id: str,
    session_id: str,
    concept_id: str,
    turn_id: str,
    help_type: str = "indice",
    help_level: Optional[int] = None,
    before_score: Optional[float] = None,
    hints_requested: int = 1,
) -> Optional[dict]:
    level = help_level if help_level is not None else hints_to_guidance_level(hints_requested)
    payload = {
        "help_type": normalize_help_type(help_type),
        "help_level": level,
        "before_score": before_score,
        "concept_id": concept_id,
    }
    return emit_analytics_event(
        db,
        user_id=user_id,
        course_id=course_id,
        event_type="help.requested",
        idempotency_key=f"{session_id}:help:{turn_id}:{payload['help_type']}:{level}",
        activity_type="practice",
        target_type="concept",
        target_id=concept_id,
        session_id=session_id,
        task_id=turn_id,
        guidance_level=level,
        hints_requested=hints_requested,
        payload=payload,
    )


def emit_confidence_submitted(
    db,
    *,
    user_id: str,
    course_id: str,
    session_id: str,
    concept_id: str,
    turn_id: str,
    confidence: int,
    response_id: Optional[str] = None,
) -> Optional[dict]:
    conf = max(0, min(100, int(confidence)))
    payload = {
        "confidence": conf,
        "response_id": response_id or turn_id,
        "concept_id": concept_id,
        "turn_id": turn_id,
    }
    return emit_analytics_event(
        db,
        user_id=user_id,
        course_id=course_id,
        event_type="confidence.submitted",
        idempotency_key=f"{session_id}:confidence:{turn_id}",
        activity_type="practice",
        target_type="concept",
        target_id=concept_id,
        session_id=session_id,
        task_id=turn_id,
        self_reported_confidence=str(conf),
        payload=payload,
    )


def emit_mental_effort_submitted(
    db,
    *,
    user_id: str,
    course_id: str,
    session_id: str,
    concept_id: str,
    activity_id: str,
    effort: int,
) -> Optional[dict]:
    eff = max(1, min(7, int(effort)))
    payload = {
        "effort": eff,
        "activity_id": activity_id,
        "concept_id": concept_id,
    }
    return emit_analytics_event(
        db,
        user_id=user_id,
        course_id=course_id,
        event_type="mental_effort.submitted",
        idempotency_key=f"{session_id}:effort:{activity_id}",
        activity_type="practice",
        target_type="concept",
        target_id=concept_id,
        session_id=session_id,
        task_id=activity_id,
        self_reported_effort=eff,
        payload=payload,
    )


def emit_reflection_submitted(
    db,
    *,
    user_id: str,
    course_id: str,
    session_id: str,
    concept_id: str,
    turn_id: str,
    payload: dict[str, Any],
) -> Optional[dict]:
    return emit_analytics_event(
        db,
        user_id=user_id,
        course_id=course_id,
        event_type="reflection.submitted",
        idempotency_key=f"{session_id}:reflection:{turn_id}",
        activity_type="socratic",
        target_type="concept",
        target_id=concept_id or course_id,
        session_id=session_id,
        task_id=turn_id,
        payload=payload,
    )


def emit_transfer_task_completed(
    db,
    *,
    user_id: str,
    course_id: str,
    session_id: str,
    turn_id: str,
    transfer_level: str,
    score: float,
    help_level: int,
    source_concept_id: str,
    task_concept_id: str,
) -> Optional[dict]:
    payload = {
        "transfer_level": transfer_level,
        "score": max(0.0, min(1.0, float(score))),
        "help_level": help_level,
        "source_concept_id": source_concept_id,
        "task_concept_id": task_concept_id,
    }
    return emit_analytics_event(
        db,
        user_id=user_id,
        course_id=course_id,
        event_type="transfer_task.completed",
        idempotency_key=f"{session_id}:transfer:{turn_id}",
        activity_type="practice",
        target_type="concept",
        target_id=task_concept_id,
        session_id=session_id,
        task_id=turn_id,
        score=payload["score"],
        guidance_level=help_level,
        payload=payload,
    )


def emit_assessment_completed_baseline(
    db,
    *,
    user_id: str,
    course_id: str,
    session_id: str,
    concept_id: str,
    turn_id: str,
    score: float,
    question_index: int,
) -> Optional[dict]:
    payload = {
        "baseline": True,
        "question_index": question_index,
        "concept_id": concept_id,
    }
    return emit_analytics_event(
        db,
        user_id=user_id,
        course_id=course_id,
        event_type="assessment.completed",
        idempotency_key=f"{session_id}:pretest:{concept_id}:{question_index}",
        activity_type="quiz",
        target_type="concept",
        target_id=concept_id,
        session_id=session_id,
        task_id=turn_id,
        score=max(0.0, min(1.0, float(score))),
        payload=payload,
    )


def emit_delayed_assessment_completed(
    db,
    *,
    user_id: str,
    course_id: str,
    concept_id: str,
    delay_days: int,
    score: float,
    immediate_ref: Optional[str] = None,
    session_id: Optional[str] = None,
) -> Optional[dict]:
    payload = {
        "delay_days": delay_days,
        "score": max(0.0, min(1.0, float(score))),
        "immediate_ref": immediate_ref,
        "concept_id": concept_id,
    }
    return emit_analytics_event(
        db,
        user_id=user_id,
        course_id=course_id or "unknown",
        event_type="delayed_assessment.completed",
        idempotency_key=f"{user_id}:delayed:{concept_id}:{delay_days}:{session_id or 'none'}",
        activity_type="quiz",
        target_type="concept",
        target_id=concept_id,
        session_id=session_id,
        score=payload["score"],
        payload=payload,
    )
