"""Register teacher analytics API routes on the FastAPI app."""

from __future__ import annotations

from fastapi import Body, Depends, Header, HTTPException

from auth_roles import require_teacher_or_admin
from db import get_db
from teacher_analytics import (
    create_contestation,
    get_cohort_competencies,
    get_cohort_data_quality,
    get_cohort_needs,
    get_cohort_recommendations,
    get_student_profile,
    get_student_recommendations,
    list_contestations,
    validate_recommendation,
)


def register_teacher_routes(app):
    @app.get("/api/v1/teacher/cohort/{class_id}/competencies")
    def teacher_cohort_competencies(
        class_id: str,
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return get_cohort_competencies(db, class_id)

    @app.get("/api/v1/teacher/cohort/{class_id}/needs")
    def teacher_cohort_needs(
        class_id: str,
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return get_cohort_needs(db, class_id)

    @app.get("/api/v1/teacher/cohort/{class_id}/data-quality")
    def teacher_cohort_data_quality(
        class_id: str,
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return get_cohort_data_quality(db, class_id)

    @app.get("/api/v1/teacher/cohort/{class_id}/recommendations")
    def teacher_cohort_recommendations(
        class_id: str,
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return get_cohort_recommendations(
            db, class_id,
            actor_user_id=str(user["id"]),
            actor_role=user.get("role"),
        )

    @app.get("/api/v1/teacher/students/{user_id}/profile")
    def teacher_student_profile(
        user_id: str,
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        profile = get_student_profile(
            db, user_id,
            actor_user_id=str(user["id"]),
            actor_role=user.get("role"),
        )
        if not profile:
            raise HTTPException(status_code=404, detail="Student not found")
        return profile

    @app.get("/api/v1/teacher/students/{user_id}/recommendations")
    def teacher_student_recommendations(
        user_id: str,
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return get_student_recommendations(
            db, user_id,
            actor_user_id=str(user["id"]),
            actor_role=user.get("role"),
        )

    @app.post("/api/v1/teacher/recommendations/{reco_id}/validate")
    def teacher_validate_recommendation(
        reco_id: str,
        body: dict = Body(...),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        decision = (body.get("decision") or "").strip().lower()
        if decision not in ("accepted", "modified", "rejected"):
            raise HTTPException(status_code=400, detail="Invalid decision")
        if decision == "modified" and not (body.get("note") or "").strip():
            raise HTTPException(status_code=400, detail="Note required for modified")
        result = validate_recommendation(
            db,
            reco_id,
            actor=user,
            decision=decision,
            note=(body.get("note") or "").strip() or None,
        )
        if not result.get("ok"):
            raise HTTPException(status_code=404, detail=result.get("error") or "Not found")
        return result

    @app.post("/api/v1/teacher/students/{user_id}/contestations")
    def teacher_create_contestation(
        user_id: str,
        body: dict = Body(...),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        field = (body.get("field") or "").strip()
        comment = (body.get("comment") or "").strip()
        if not field:
            raise HTTPException(status_code=400, detail="field required")
        row = create_contestation(
            db,
            student_user_id=user_id,
            reported_by=str(user["id"]),
            field=field,
            comment=comment or None,
        )
        return {"contestation": row, "ok": True}

    @app.get("/api/v1/teacher/students/{user_id}/contestations")
    def teacher_list_contestations(
        user_id: str,
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return {"contestations": list_contestations(db, user_id)}
