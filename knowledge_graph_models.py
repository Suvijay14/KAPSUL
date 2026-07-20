"""P2 Knowledge Graph — Pydantic models (Graph 1, shared)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

ConceptType = Literal["concept", "notion", "example", "method"]
RelationType = Literal[
    "prerequisite", "analogy", "contradiction", "application", "generalization",
]
ValidationStatus = Literal["pending", "confirmed", "rejected"]


class ConceptNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    course_id: str = Field(serialization_alias="courseId")
    label: str
    label_en: Optional[str] = Field(default=None, serialization_alias="labelEn")
    definition_en: Optional[str] = Field(default=None, serialization_alias="definitionEn")
    type: ConceptType = "concept"
    difficulty: Optional[str] = None
    importance: Optional[float] = None


class ConceptEdge(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    source_id: str = Field(serialization_alias="sourceId")
    target_id: str = Field(serialization_alias="targetId")
    relation_type: RelationType = Field(serialization_alias="relationType")
    weight: float = 1.0
    validation_status: ValidationStatus = Field(
        default="pending", serialization_alias="validationStatus",
    )
    source_label: Optional[str] = Field(default=None, serialization_alias="sourceLabel")
    target_label: Optional[str] = Field(default=None, serialization_alias="targetLabel")


class KnowledgeGraphResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    course_id: str = Field(serialization_alias="courseId")
    nodes: list[ConceptNode]
    edges: list[ConceptEdge]
    concepts: list[ConceptNode] = []
    relationships: list[dict] = []


class ValidateEdgeRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    relation_id: str = Field(alias="relationId")
    status: ValidationStatus


class IngestSummary(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    course_id: str = Field(serialization_alias="courseId")
    concepts_count: int = Field(serialization_alias="conceptsCount")
    relations_count: int = Field(serialization_alias="relationsCount")
    pending_validation: int = Field(serialization_alias="pendingValidation")
    source_files: list[str] = Field(default_factory=list, serialization_alias="sourceFiles")
