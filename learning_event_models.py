"""P1 LearningEvent contract — frozen field names for Graph 3 + v2 analytics."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

ActivityType = Literal[
    "explanation",
    "quiz",
    "free_recall",
    "flashcard",
    "practice",
    "debate",
    "socratic",
    "case_study",
    "career_action",
]

TargetType = Literal[
    "course",
    "concept",
    "notion",
    "relation",
    "skill",
    "insight",
]

EventType = Literal[
    "activity_started",
    "activity_completed",
    "mode_changed",
    "activity_abandoned",
    "answer_submitted",
    "answer_revised",
    "justification_submitted",
    "hint_requested",
    "help_requested",
    "solution_opened",
    "confidence_reported",
    "effort_reported",
    "clarity_reported",
    "feedback_displayed",
    "feedback_opened",
    "feedback_applied",
    "free_recall_completed",
    "flashcard_reviewed",
    "strategy_planned",
    "strategy_changed",
    "reflection_submitted",
    "session_scheduled",
    "session_rescheduled",
    "session_started",
    "session_completed",
    "recommendation_displayed",
    "recommendation_accepted",
    "recommendation_rejected",
    "recommendation_completed",
    # Fiche signal events (Wave 1 — Victor Sheet 4)
    "confidence.submitted",
    "mental_effort.submitted",
    "delayed_assessment.completed",
    "transfer_task.completed",
    "reflection.submitted",
    "help.requested",
    "learning_mode.used",
    "assessment.completed",
]

LEGACY_EVENT_TYPE_MAP: dict[str, str] = {
    "practice": "answer_submitted",
    "quiz": "answer_submitted",
    "explanation": "activity_completed",
    "socratic": "activity_completed",
    "free_recall": "free_recall_completed",
    "flashcard": "flashcard_reviewed",
    "flashcard_session_completed": "flashcard_reviewed",
    "mini_check": "answer_submitted",
}


class LearningEventCreate(BaseModel):
    """Incoming payload — accepts camelCase (API) or snake_case."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    user_id: str = Field(alias="userId")
    course_id: str = Field(alias="courseId")
    activity_type: ActivityType = Field(alias="activityType")
    target_type: TargetType = Field(alias="targetType")
    target_id: str = Field(alias="targetId")
    score: Optional[float] = None
    time_spent_sec: Optional[int] = Field(default=None, alias="timeSpentSec")
    attempts: int = 1
    hints_requested: int = Field(default=0, alias="hintsRequested")
    self_reported_difficulty: Optional[str] = Field(
        default=None, alias="selfReportedDifficulty",
    )
    self_reported_confidence: Optional[str] = Field(
        default=None, alias="selfReportedConfidence",
    )
    self_reported_effort: Optional[int] = Field(default=None, alias="selfReportedEffort")
    free_text_answer: Optional[str] = Field(default=None, alias="freeTextAnswer")
    event_type: Optional[EventType] = Field(default=None, alias="eventType")
    schema_version: Optional[str] = Field(default="2.0", alias="schemaVersion")
    task_id: Optional[str] = Field(default=None, alias="taskId")
    session_id: Optional[str] = Field(default=None, alias="sessionId")
    guidance_level: Optional[int] = Field(default=None, alias="guidanceLevel", ge=0, le=5)
    occurred_at: Optional[datetime] = Field(default=None, alias="occurredAt")
    idempotency_key: Optional[str] = Field(default=None, alias="idempotencyKey")
    payload: Optional[dict[str, Any]] = None

    @field_validator("score")
    @classmethod
    def score_in_range(cls, v: Optional[float]) -> Optional[float]:
        if v is None:
            return v
        if not 0.0 <= v <= 1.0:
            raise ValueError("score must be between 0 and 1")
        return v

    @field_validator("self_reported_effort")
    @classmethod
    def effort_in_range(cls, v: Optional[int]) -> Optional[int]:
        if v is None:
            return v
        if not 1 <= v <= 7:
            raise ValueError("self_reported_effort must be between 1 and 7")
        return v


class LearningEventResponse(BaseModel):
    """API response — camelCase per spec."""

    model_config = ConfigDict(populate_by_name=True)

    event_id: str = Field(serialization_alias="eventId")
    user_id: str = Field(serialization_alias="userId")
    course_id: str = Field(serialization_alias="courseId")
    activity_type: str = Field(serialization_alias="activityType")
    target_type: str = Field(serialization_alias="targetType")
    target_id: str = Field(serialization_alias="targetId")
    score: Optional[float] = None
    time_spent_sec: Optional[int] = Field(default=None, serialization_alias="timeSpentSec")
    attempts: int = 1
    hints_requested: int = Field(default=0, serialization_alias="hintsRequested")
    self_reported_difficulty: Optional[str] = Field(
        default=None, serialization_alias="selfReportedDifficulty",
    )
    self_reported_confidence: Optional[str] = Field(
        default=None, serialization_alias="selfReportedConfidence",
    )
    self_reported_effort: Optional[int] = Field(
        default=None, serialization_alias="selfReportedEffort",
    )
    free_text_answer: Optional[str] = Field(
        default=None, serialization_alias="freeTextAnswer",
    )
    event_type: Optional[str] = Field(default=None, serialization_alias="eventType")
    schema_version: Optional[str] = Field(default=None, serialization_alias="schemaVersion")
    task_id: Optional[str] = Field(default=None, serialization_alias="taskId")
    guidance_level: Optional[int] = Field(default=None, serialization_alias="guidanceLevel")
    occurred_at: Optional[datetime] = Field(default=None, serialization_alias="occurredAt")
    ingested_at: Optional[datetime] = Field(default=None, serialization_alias="ingestedAt")
    idempotency_key: Optional[str] = Field(default=None, serialization_alias="idempotencyKey")
    payload: Optional[dict[str, Any]] = Field(default=None, serialization_alias="payload")
    duplicate: bool = Field(default=False, serialization_alias="duplicate")
    created_at: datetime = Field(serialization_alias="createdAt")

    @classmethod
    def from_row(cls, row: dict, *, duplicate: bool = False) -> "LearningEventResponse":
        return cls(
            event_id=str(row["id"]),
            user_id=row["user_id"],
            course_id=row.get("course_id") or "",
            activity_type=row["activity_type"],
            target_type=row.get("target_type") or "concept",
            target_id=row.get("target_id") or row.get("concept_id") or "",
            score=row.get("score"),
            time_spent_sec=row.get("time_spent_sec"),
            attempts=row.get("attempts") or 1,
            hints_requested=row.get("hints_requested") or 0,
            self_reported_difficulty=row.get("self_reported_difficulty"),
            self_reported_confidence=row.get("self_reported_confidence"),
            self_reported_effort=row.get("self_reported_effort"),
            free_text_answer=row.get("free_text_answer"),
            event_type=row.get("event_type"),
            schema_version=row.get("schema_version"),
            task_id=row.get("task_id"),
            guidance_level=row.get("guidance_level"),
            occurred_at=row.get("occurred_at"),
            ingested_at=row.get("ingested_at"),
            idempotency_key=row.get("idempotency_key"),
            payload=row.get("payload") if isinstance(row.get("payload"), dict) else None,
            duplicate=duplicate,
            created_at=row["created_at"],
        )
