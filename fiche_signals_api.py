"""Fiche signal API handlers — Wave 1 student-side emissions."""

from __future__ import annotations

import uuid
from typing import Any, Optional

from fastapi import HTTPException

from auth import verify_token
from db import get_db
from fiche_events import (
    emit_assessment_completed_baseline,
    emit_confidence_submitted,
    emit_help_requested,
    emit_mental_effort_submitted,
    emit_reflection_submitted,
    emit_transfer_task_completed,
)
from analytics_session_modes import emit_session_completed_with_rollups
from knowledge_graph_store import get_course_graph


def _authed_user(authorization: str) -> dict:
    token = authorization.replace("Bearer ", "").strip()
    user = verify_token(token) if token else None
    if not user or not user.get("id"):
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


def _require_fiche_signals(user: dict) -> None:
    if not user.get("fiche_signals_enabled"):
        raise HTTPException(status_code=403, detail="Fiche signals not enabled")


def post_help_requested(body: dict, authorization: str) -> dict:
    user = _authed_user(authorization)
    user_id = str(user["id"])
    session_id = (body.get("session_id") or body.get("sessionId") or "").strip()
    course_id = (body.get("course_id") or body.get("courseId") or "unknown").strip()
    concept_id = (body.get("concept_id") or body.get("conceptId") or course_id).strip()
    turn_id = (body.get("turn_id") or body.get("turnId") or str(uuid.uuid4())).strip()
    help_type = body.get("help_type") or body.get("helpType") or "indice"
    before_score = body.get("before_score") or body.get("beforeScore")
    hints = int(body.get("hints_requested") or body.get("hintsRequested") or 1)
    help_level = body.get("help_level") or body.get("helpLevel")

    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    result = emit_help_requested(
        db,
        user_id=user_id,
        course_id=course_id,
        session_id=session_id,
        concept_id=concept_id,
        turn_id=turn_id,
        help_type=help_type,
        help_level=int(help_level) if help_level is not None else None,
        before_score=float(before_score) if before_score is not None else None,
        hints_requested=hints,
    )
    return {"ok": True, "event": result}


def post_confidence_submitted(body: dict, authorization: str) -> dict:
    user = _authed_user(authorization)
    _require_fiche_signals(user)
    user_id = str(user["id"])
    session_id = (body.get("session_id") or body.get("sessionId") or "").strip()
    course_id = (body.get("course_id") or body.get("courseId") or "unknown").strip()
    concept_id = (body.get("concept_id") or body.get("conceptId") or course_id).strip()
    turn_id = (body.get("turn_id") or body.get("turnId") or str(uuid.uuid4())).strip()
    confidence = int(body.get("confidence") or 0)

    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    result = emit_confidence_submitted(
        db,
        user_id=user_id,
        course_id=course_id,
        session_id=session_id,
        concept_id=concept_id,
        turn_id=turn_id,
        confidence=confidence,
        response_id=body.get("response_id") or body.get("responseId"),
    )
    return {"ok": True, "event": result}


def post_mental_effort_submitted(body: dict, authorization: str) -> dict:
    user = _authed_user(authorization)
    _require_fiche_signals(user)
    user_id = str(user["id"])
    session_id = (body.get("session_id") or body.get("sessionId") or "").strip()
    course_id = (body.get("course_id") or body.get("courseId") or "unknown").strip()
    concept_id = (body.get("concept_id") or body.get("conceptId") or course_id).strip()
    activity_id = (body.get("activity_id") or body.get("activityId") or str(uuid.uuid4())).strip()
    effort = int(body.get("effort") or 0)

    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    result = emit_mental_effort_submitted(
        db,
        user_id=user_id,
        course_id=course_id,
        session_id=session_id,
        concept_id=concept_id,
        activity_id=activity_id,
        effort=effort,
    )
    return {"ok": True, "event": result}


def post_reflection_submitted(body: dict, authorization: str) -> dict:
    user = _authed_user(authorization)
    _require_fiche_signals(user)
    user_id = str(user["id"])
    session_id = (body.get("session_id") or body.get("sessionId") or "").strip()
    course_id = (body.get("course_id") or body.get("courseId") or "unknown").strip()
    concept_id = (body.get("concept_id") or body.get("conceptId") or course_id).strip()
    turn_id = (body.get("turn_id") or body.get("turnId") or str(uuid.uuid4())).strip()

    payload: dict[str, Any] = {}
    for key in ("synthesis_text", "goal", "error_analysis", "next_step", "sentiment_hint"):
        val = body.get(key)
        if val:
            payload[key] = str(val)[:500]

    if not payload:
        raise HTTPException(status_code=400, detail="reflection payload required")

    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    result = emit_reflection_submitted(
        db,
        user_id=user_id,
        course_id=course_id,
        session_id=session_id,
        concept_id=concept_id,
        turn_id=turn_id,
        payload=payload,
    )
    return {"ok": True, "event": result}


def post_session_complete(session_id: str, body: dict, authorization: str) -> dict:
    user = _authed_user(authorization)
    user_id = str(user["id"])
    course_id = (body.get("course_id") or body.get("courseId") or "unknown").strip()
    activity_type = (body.get("activity_type") or body.get("activityType") or "practice").strip()

    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    emit_session_completed_with_rollups(
        db,
        user_id=user_id,
        session_id=session_id,
        course_id=course_id,
        activity_type=activity_type,
    )
    return {"ok": True}


def get_pretest_questions(course_id: str, authorization: str) -> dict:
    user = _authed_user(authorization)
    _require_fiche_signals(user)
    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    graph = get_course_graph(db, course_id, confirmed_only=False)
    concepts_raw = getattr(graph, "concepts", None) or (graph or {}).get("concepts") or []
    concepts = list(concepts_raw)[:3]
    if not concepts:
        raise HTTPException(status_code=404, detail="No concepts for pretest")

    questions = []
    for idx, concept in enumerate(concepts):
        if hasattr(concept, "id"):
            cid = str(concept.id)
            label = (getattr(concept, "label", None) or cid).strip()
        else:
            cid = str(concept.get("id") or concept.get("concept_id") or f"c{idx}")
            label = (concept.get("label") or concept.get("name") or cid).strip()
        questions.append({
            "id": idx,
            "concept_id": cid,
            "text": f"Concernant « {label} », quelle affirmation est la plus juste ?",
            "options": [
                f"Définition ou idée clé liée à {label}",
                "Affirmation non pertinente pour ce concept",
                "Confusion fréquente avec un autre concept",
                "Aucune des réponses",
            ],
            "correctIndex": 0,
        })
    return {"questions": questions, "course_id": course_id}


def get_pretest_status(course_id: str, authorization: str) -> dict:
    user = _authed_user(authorization)
    _require_fiche_signals(user)
    user_id = str(user["id"])
    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    try:
        state = (
            db.table("course_pretest_state")
            .select("*")
            .eq("user_id", user_id)
            .eq("course_id", course_id)
            .limit(1)
            .execute()
        )
        if state.data:
            row = state.data[0]
            if row.get("declined") or row.get("completed"):
                return {"show": False, "reason": "already_handled"}

        events = (
            db.table("learning_events")
            .select("id")
            .eq("user_id", user_id)
            .eq("course_id", course_id)
            .limit(1)
            .execute()
        )
        if events.data:
            return {"show": False, "reason": "has_events"}
    except Exception:
        return {"show": False, "reason": "error"}

    return {"show": True}


def post_pretest_decline(course_id: str, authorization: str) -> dict:
    user = _authed_user(authorization)
    _require_fiche_signals(user)
    user_id = str(user["id"])
    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    db.table("course_pretest_state").upsert({
        "user_id": user_id,
        "course_id": course_id,
        "declined": True,
        "completed": False,
    }, on_conflict="user_id,course_id").execute()
    return {"ok": True}


def post_pretest_complete(course_id: str, body: dict, authorization: str) -> dict:
    user = _authed_user(authorization)
    _require_fiche_signals(user)
    user_id = str(user["id"])
    session_id = (body.get("session_id") or body.get("sessionId") or str(uuid.uuid4())).strip()
    results = body.get("results") or []

    db = get_db()
    if not db:
        raise HTTPException(status_code=503, detail="Database unavailable")

    emitted = []
    for idx, item in enumerate(results[:3]):
        concept_id = (item.get("concept_id") or item.get("conceptId") or course_id).strip()
        turn_id = (item.get("turn_id") or item.get("turnId") or f"{session_id}:pretest:{idx}").strip()
        score = float(item.get("score") or (1.0 if item.get("correct") else 0.0))
        evt = emit_assessment_completed_baseline(
            db,
            user_id=user_id,
            course_id=course_id,
            session_id=session_id,
            concept_id=concept_id,
            turn_id=turn_id,
            score=score,
            question_index=idx,
        )
        if evt:
            emitted.append(evt)

    db.table("course_pretest_state").upsert({
        "user_id": user_id,
        "course_id": course_id,
        "declined": False,
        "completed": True,
    }, on_conflict="user_id,course_id").execute()
    return {"ok": True, "emitted": len(emitted)}


def maybe_emit_transfer_on_grade(
    db,
    *,
    user_id: str,
    course_id: str,
    session_id: str,
    turn_id: str,
    exercise: dict,
    graded: dict,
) -> None:
    transfer_level = (exercise.get("transfer_level") or "trained").strip().lower()
    if transfer_level not in ("near", "intermediate", "far"):
        return
    score_norm = None
    if graded.get("classification") == "correct":
        score_norm = 1.0
    elif graded.get("classification") == "partially_correct":
        score_norm = 0.65
    elif graded.get("classification") == "incorrect":
        score_norm = 0.0
    if score_norm is None:
        return
    source_id = graded.get("concept_id") or turn_id
    emit_transfer_task_completed(
        db,
        user_id=user_id,
        course_id=course_id or "unknown",
        session_id=session_id,
        turn_id=turn_id,
        transfer_level=transfer_level,
        score=score_norm,
        help_level=0,
        source_concept_id=str(source_id),
        task_concept_id=str(graded.get("concept_id") or source_id),
    )


def maybe_emit_socratic_reflection(
    db,
    *,
    user_id: str,
    course_id: str,
    session_id: str,
    synthesis_text: str,
    concept_id: Optional[str],
    turn_id: str,
) -> None:
    text = (synthesis_text or "").strip()
    if len(text) <= 50:
        return
    emit_reflection_submitted(
        db,
        user_id=user_id,
        course_id=course_id or "unknown",
        session_id=session_id,
        concept_id=concept_id or course_id or "unknown",
        turn_id=turn_id,
        payload={
            "synthesis_text": text[:500],
            "concept_id": concept_id,
            "turn_id": turn_id,
            "sentiment_hint": None,
        },
    )
