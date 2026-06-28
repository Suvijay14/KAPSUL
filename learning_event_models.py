"""P1 LearningEvent contract — frozen field names for Graph 3."""

from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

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
    free_text_answer: Optional[str] = Field(default=None, alias="freeTextAnswer")

    @field_validator("score")
    @classmethod
    def score_in_range(cls, v: Optional[float]) -> Optional[float]:
        if v is None:
            return v
        if not 0.0 <= v <= 1.0:
            raise ValueError("score must be between 0 and 1")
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
    free_text_answer: Optional[str] = Field(
        default=None, serialization_alias="freeTextAnswer",
    )
    created_at: datetime = Field(serialization_alias="createdAt")

    @classmethod
    def from_row(cls, row: dict) -> "LearningEventResponse":
        return cls(
            event_id=str(row["id"]),
            user_id=row["user_id"],
            course_id=row["course_id"],
            activity_type=row["activity_type"],
            target_type=row["target_type"],
            target_id=row["target_id"],
            score=row.get("score"),
            time_spent_sec=row.get("time_spent_sec"),
            attempts=row.get("attempts") or 1,
            hints_requested=row.get("hints_requested") or 0,
            self_reported_difficulty=row.get("self_reported_difficulty"),
            self_reported_confidence=row.get("self_reported_confidence"),
            free_text_answer=row.get("free_text_answer"),
            created_at=row["created_at"],
        )
