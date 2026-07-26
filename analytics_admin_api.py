"""Register admin analytics shell API routes on the FastAPI app."""

from __future__ import annotations

from fastapi import Body, Depends, HTTPException, Query
from fastapi.responses import Response

from analytics_admin_service import (
    activity_series,
    admin_kpis,
    agent_distribution,
    agent_usage_per_course,
    ai_activity,
    evaluations,
    export_report,
    integrations_status,
    learning_funnel,
    list_alerts,
    list_classes,
    list_groups,
    mode_rules_create,
    mode_rules_list,
    notifications_count,
    parse_technical_file,
    progression,
    revisions,
    roles_catalog,
    supports_list,
    users_kpis,
)
from analytics_audit import write_audit_log
from auth_roles import require_teacher_or_admin
from db import get_db
from fiche_service import build_fiche, default_competency_for_student, list_student_competencies, validate_fiche_configuration


def register_admin_analytics_routes(app):
    @app.get("/api/v1/admin/classes")
    def admin_analytics_classes(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return list_classes(db)

    @app.get("/api/v1/admin/groups")
    def admin_analytics_groups(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return list_groups(db)

    @app.get("/api/v1/admin/notifications/count")
    def admin_analytics_notifications_count(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return notifications_count(db)

    @app.get("/api/v1/admin/kpis")
    def admin_analytics_kpis(
        period: str = Query(default="week"),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return admin_kpis(db, period)

    @app.get("/api/v1/admin/activity")
    def admin_analytics_activity(
        period: str = Query(default="week"),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return activity_series(db, period)

    @app.get("/api/v1/admin/agent-distribution")
    def admin_analytics_agent_distribution(
        period: str = Query(default="week"),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return agent_distribution(db, period)

    @app.get("/api/v1/admin/funnel")
    def admin_analytics_funnel(
        period: str = Query(default="week"),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return learning_funnel(db, period)

    @app.get("/api/v1/admin/agent-usage-per-course")
    def admin_analytics_agent_usage_per_course(
        period: str = Query(default="week"),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return agent_usage_per_course(db, period)

    @app.get("/api/v1/admin/alerts")
    def admin_analytics_alerts(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return list_alerts(db)

    @app.get("/api/v1/admin/reports/export")
    def admin_analytics_reports_export(
        type: str = Query(default=""),
        lang: str = Query(default="fr"),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")

        csv_text, filename, error = export_report(type, lang)
        if error:
            raise HTTPException(status_code=501, detail=error)

        write_audit_log(
            db,
            actor_user_id=str(user["id"]),
            actor_role=user.get("role"),
            action="student_list_export",
            object_type="report",
            object_id=(type or "").strip().lower(),
            detail={"row_count": csv_text.count("\n") - 1 if csv_text else 0},
        )
        return Response(
            content=csv_text or "",
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    @app.get("/api/v1/admin/users/kpis")
    def admin_analytics_users_kpis(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return users_kpis(db)

    @app.get("/api/v1/admin/progression")
    def admin_analytics_progression(
        class_id: str = Query(default=""),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return progression(db, class_id or None)

    @app.get("/api/v1/admin/revisions")
    def admin_analytics_revisions(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return revisions(db)

    @app.get("/api/v1/admin/evaluations")
    def admin_analytics_evaluations(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return evaluations(db)

    @app.get("/api/v1/admin/ai-activity")
    def admin_analytics_ai_activity(
        class_id: str = Query(default=""),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return ai_activity(db, class_id or None)

    @app.get("/api/v1/admin/mode-rules")
    def admin_analytics_mode_rules_list(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return mode_rules_list(db)

    @app.post("/api/v1/admin/mode-rules")
    def admin_analytics_mode_rules_create(
        body: dict = Body(...),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return mode_rules_create(body, db=db, created_by=str(user.get("id")))

    @app.patch("/api/v1/admin/mode-rules/{rule_id}")
    def admin_analytics_mode_rules_update(
        rule_id: str,
        body: dict = Body(...),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        from mode_rules_service import mode_rules_update
        result = mode_rules_update(db, rule_id, body)
        if not result.get("ok"):
            raise HTTPException(status_code=400, detail=result.get("error", "update_failed"))
        return result

    @app.post("/api/v1/admin/mode-rules/{rule_id}/deactivate")
    def admin_analytics_mode_rules_deactivate(
        rule_id: str,
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        from mode_rules_service import mode_rules_deactivate
        result = mode_rules_deactivate(db, rule_id)
        if not result.get("ok"):
            raise HTTPException(status_code=400, detail=result.get("error", "deactivate_failed"))
        return result

    @app.get("/api/v1/admin/supports")
    def admin_analytics_supports(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return supports_list(db)

    @app.get("/api/v1/admin/roles")
    def admin_analytics_roles(user: dict = Depends(require_teacher_or_admin)):
        return roles_catalog()

    @app.get("/api/v1/admin/integrations")
    def admin_analytics_integrations(user: dict = Depends(require_teacher_or_admin)):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return integrations_status(db)

    @app.get("/api/v1/admin/technical-file")
    def admin_analytics_technical_file(user: dict = Depends(require_teacher_or_admin)):
        return parse_technical_file()

    @app.get("/api/v1/admin/students/{user_id}/fiche")
    def admin_student_fiche(
        user_id: str,
        competency_id: str = Query(default=""),
        period_start: str = Query(default=""),
        period_end: str = Query(default=""),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")

        from datetime import datetime, timedelta, timezone

        end = datetime.now(timezone.utc)
        start = end - timedelta(days=30)
        if period_end.strip():
            end = datetime.fromisoformat(period_end.replace("Z", "+00:00"))
        if period_start.strip():
            start = datetime.fromisoformat(period_start.replace("Z", "+00:00"))

        cid = competency_id.strip() or default_competency_for_student(db, user_id, start, end)
        if not cid:
            cid = competency_id.strip() or "unknown"

        return build_fiche(
            db,
            user_id=user_id,
            competency_id=cid,
            period_start=start,
            period_end=end,
            actor=user,
            write_audit=True,
        )

    @app.get("/api/v1/admin/students/{user_id}/fiche/competencies")
    def admin_student_fiche_competencies(
        user_id: str,
        period_start: str = Query(default=""),
        period_end: str = Query(default=""),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        from datetime import datetime, timedelta, timezone
        end = datetime.now(timezone.utc)
        start = end - timedelta(days=30)
        if period_end.strip():
            end = datetime.fromisoformat(period_end.replace("Z", "+00:00"))
        if period_start.strip():
            start = datetime.fromisoformat(period_start.replace("Z", "+00:00"))
        return {"competencies": list_student_competencies(db, user_id, start, end)}

    @app.post("/api/v1/admin/fiche-configurations/{config_id}/validate")
    def admin_validate_fiche_configuration(
        config_id: str,
        body: dict = Body(...),
        user: dict = Depends(require_teacher_or_admin),
    ):
        db = get_db()
        if not db:
            raise HTTPException(status_code=503, detail="Database unavailable")
        decision = (body.get("decision") or "").strip().lower()
        note = (body.get("note") or "").strip() or None
        result = validate_fiche_configuration(db, config_id, user, decision, note)
        if not result.get("ok"):
            err = result.get("error") or "validation_failed"
            code = 404 if err == "not_found" else 400
            raise HTTPException(status_code=code, detail=err)
        return result
