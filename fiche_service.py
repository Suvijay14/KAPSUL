"""Fiche pédagogique service — assemble + persist + API helpers (Wave 2.7–2.8)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from analytics_audit import write_audit_log
from analytics_configurations import CONFIG_META, CONFIG_RULES_VERSION, evaluate_all_configurations
from analytics_fiche import FicheContext, assemble_compte_rendu, compute_all_dimensions
from analytics_status import FICHE_STATUS_RULES_VERSION


CONFIDENCE_THRESHOLD = 0.65


def _parse_ts(value: Any) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        text = str(value).replace("Z", "+00:00")
        dt = datetime.fromisoformat(text)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def learner_short_id(user_id: str) -> str:
    uid = (user_id or "").replace("-", "")
    return f"ETU-{uid[-8:].upper()}" if uid else "ETU-UNKNOWN"


def _default_period() -> tuple[datetime, datetime]:
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=30)
    return start, end


def _fetch_events(db, user_id: str, period_start: datetime, period_end: datetime) -> list[dict]:
    try:
        res = (
            db.table("learning_events")
            .select("*")
            .eq("user_id", user_id)
            .gte("occurred_at", period_start.isoformat())
            .lte("occurred_at", period_end.isoformat())
            .order("occurred_at")
            .execute()
        )
        return list(res.data or [])
    except Exception:
        return []


def _fetch_snapshots(db, user_id: str) -> list[dict]:
    try:
        res = (
            db.table("retention_snapshots")
            .select("*")
            .eq("user_id", user_id)
            .execute()
        )
        return list(res.data or [])
    except Exception:
        return []


def _fetch_mastery(db, user_id: str, competency_id: str) -> Optional[dict]:
    for col in ("user_id", "student_id"):
        try:
            res = (
                db.table("concept_mastery")
                .select("*")
                .eq(col, user_id)
                .eq("concept_id", competency_id)
                .limit(1)
                .execute()
            )
            if res.data:
                return res.data[0]
        except Exception:
            continue
    return None


def _concept_label(db, competency_id: str, course_id: str) -> tuple[str, str]:
    label = competency_id
    module = course_id or ""
    try:
        res = (
            db.table("concepts")
            .select("label, course_id")
            .eq("id", competency_id)
            .limit(1)
            .execute()
        )
        if res.data:
            label = res.data[0].get("label") or label
            module = res.data[0].get("course_id") or module
    except Exception:
        pass
    return label, module


def list_student_competencies(db, user_id: str, period_start: datetime, period_end: datetime) -> list[dict]:
    events = _fetch_events(db, user_id, period_start, period_end)
    counts: dict[str, int] = {}
    for e in events:
        cid = str(e.get("target_id") or "")
        if cid and e.get("target_type") == "concept":
            counts[cid] = counts.get(cid, 0) + 1
    items = [{"id": k, "n_events": v} for k, v in counts.items()]
    items.sort(key=lambda x: x["n_events"], reverse=True)
    for item in items:
        label, course = _concept_label(db, item["id"], "")
        item["label"] = label
        item["course_id"] = course
    return items


def _upsert_configuration(
    db,
    *,
    user_id: str,
    competency_id: str,
    period_start: datetime,
    period_end: datetime,
    eval_result: dict,
) -> Optional[dict]:
    if not db:
        return None
    code = eval_result["code"]
    reeval_days = CONFIG_META[code]["reeval_days"]
    row = {
        "user_id": user_id,
        "competency_id": competency_id,
        "period_start": period_start.isoformat(),
        "period_end": period_end.isoformat(),
        "config_code": code,
        "compatible": bool(eval_result.get("compatible")),
        "force": eval_result.get("force"),
        "dimensions_consulted": eval_result.get("dimensions_consulted") or [],
        "rule_version": eval_result.get("rule_version") or CONFIG_RULES_VERSION,
        "reevaluation_at": (period_end + timedelta(days=reeval_days)).isoformat(),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        existing = (
            db.table("fiche_configurations")
            .select("*")
            .eq("user_id", user_id)
            .eq("competency_id", competency_id)
            .eq("period_start", row["period_start"])
            .eq("period_end", row["period_end"])
            .eq("config_code", code)
            .limit(1)
            .execute()
        )
        if existing.data:
            prev = existing.data[0]
            for k in ("teacher_validation", "validated_by", "validated_at", "validation_note"):
                if prev.get(k):
                    row[k] = prev[k]
            db.table("fiche_configurations").update(row).eq("id", prev["id"]).execute()
            return {**prev, **row, "id": prev["id"]}
        ins = db.table("fiche_configurations").insert(row).execute()
        return ins.data[0] if ins.data else row
    except Exception as e:
        print(f"[fiche] upsert configuration {code} failed: {e}")
        return {**row, "id": None}


def build_fiche(
    db,
    *,
    user_id: str,
    competency_id: str,
    period_start: Optional[datetime] = None,
    period_end: Optional[datetime] = None,
    actor: Optional[dict] = None,
    write_audit: bool = True,
) -> dict:
    if period_end is None or period_start is None:
        period_start, period_end = _default_period()

    events = _fetch_events(db, user_id, period_start, period_end)
    course_id = ""
    for e in events:
        if _concept_match_event(e, competency_id):
            course_id = e.get("course_id") or course_id
            break

    concept_label, module_id = _concept_label(db, competency_id, course_id)
    ctx = FicheContext(
        db=db,
        user_id=user_id,
        competency_id=competency_id,
        course_id=course_id or module_id,
        period_start=period_start,
        period_end=period_end,
        events=events,
        snapshots=_fetch_snapshots(db, user_id),
        mastery_row=_fetch_mastery(db, user_id, competency_id),
        concept_label=concept_label,
        module_label=module_id or course_id,
    )

    dimensions = compute_all_dimensions(ctx)
    dim_map = {d["code"]: d for d in dimensions}
    total_events = len([e for e in events if str(e.get("target_id") or "") == competency_id or _payload_match(e, competency_id)])

    config_evals = evaluate_all_configurations(dim_map, total_events=total_events)
    configurations = []
    for ev in config_evals:
        saved = _upsert_configuration(
            db,
            user_id=user_id,
            competency_id=competency_id,
            period_start=period_start,
            period_end=period_end,
            eval_result=ev,
        )
        configurations.append({
            **ev,
            "id": saved.get("id") if saved else None,
            "teacher_validation": (saved or {}).get("teacher_validation", "pending"),
            "validated_by": (saved or {}).get("validated_by"),
            "validated_at": (saved or {}).get("validated_at"),
            "validation_note": (saved or {}).get("validation_note"),
            "reevaluation_at": (saved or {}).get("reevaluation_at"),
        })

    compte = assemble_compte_rendu(concept_label, dimensions, period_start, period_end)
    calculated_at = datetime.now(timezone.utc).isoformat()

    learner_name = None
    if actor and actor.get("role") in ("admin", "professor"):
        try:
            u = db.table("kapsul_users").select("full_name").eq("id", user_id).limit(1).execute()
            if u.data:
                learner_name = u.data[0].get("full_name")
        except Exception:
            pass

    audit_row_id = None
    if write_audit and actor:
        audit_row_id = write_audit_log(
            db,
            actor_user_id=str(actor.get("id") or ""),
            actor_role=actor.get("role"),
            action="fiche_viewed",
            subject_user_id=user_id,
            object_type="fiche",
            object_id=competency_id,
            rule_version=FICHE_STATUS_RULES_VERSION,
            detail={"period_start": period_start.isoformat(), "period_end": period_end.isoformat()},
        )

    metric_versions = {d["code"]: d["metric_version"] for d in dimensions}
    metric_versions["configurations"] = CONFIG_RULES_VERSION
    metric_versions["fiche_statut"] = FICHE_STATUS_RULES_VERSION

    return {
        "header": {
            "learner_id": learner_short_id(user_id),
            "learner_name": learner_name,
            "competency": {"id": competency_id, "label": concept_label},
            "module": {"id": module_id or course_id, "label": module_id or course_id},
            "period": {"start": period_start.isoformat(), "end": period_end.isoformat()},
            "calculated_at": calculated_at,
            "confidence_threshold": CONFIDENCE_THRESHOLD,
        },
        "dimensions": dimensions,
        "configurations": configurations,
        "compte_rendu": compte,
        "audit": {
            "audit_row_id": audit_row_id,
            "generated_at": calculated_at,
            "metric_versions": metric_versions,
        },
    }


def _concept_match_event(row: dict, competency_id: str) -> bool:
    if str(row.get("target_id") or "") == competency_id:
        return True
    p = row.get("payload") if isinstance(row.get("payload"), dict) else {}
    return str(p.get("concept_id") or "") == competency_id


def _payload_match(row: dict, competency_id: str) -> bool:
    return _concept_match_event(row, competency_id)


def validate_fiche_configuration(
    db,
    config_id: str,
    actor: dict,
    decision: str,
    note: Optional[str] = None,
) -> dict:
    decision = (decision or "").strip().lower()
    if decision not in ("accepted", "modified", "rejected"):
        return {"ok": False, "error": "invalid_decision"}
    if decision == "modified" and not (note or "").strip():
        return {"ok": False, "error": "note_required_for_modified"}

    try:
        res = db.table("fiche_configurations").select("*").eq("id", config_id).limit(1).execute()
    except Exception as e:
        return {"ok": False, "error": str(e)}
    if not res.data:
        return {"ok": False, "error": "not_found"}

    row = res.data[0]
    now = datetime.now(timezone.utc).isoformat()
    actor_id = actor.get("id") or actor.get("user_id")
    update = {
        "teacher_validation": decision,
        "validated_by": actor_id,
        "validated_at": now,
        "validation_note": note,
    }
    try:
        db.table("fiche_configurations").update(update).eq("id", config_id).execute()
    except Exception as e:
        return {"ok": False, "error": str(e)}

    try:
        db.table("recommendation_outcomes").insert({
            "recommendation_id": config_id,
            "accepted": decision != "rejected",
            "completed": False,
        }).execute()
    except Exception:
        pass

    write_audit_log(
        db,
        actor_user_id=str(actor_id) if actor_id else None,
        actor_role=actor.get("role"),
        action="fiche_configuration_validated",
        subject_user_id=str(row.get("user_id") or ""),
        object_type="fiche_configuration",
        object_id=config_id,
        rule_version=CONFIG_RULES_VERSION,
        detail={"decision": decision, "note": note, "config_code": row.get("config_code")},
    )
    return {"ok": True, "decision": decision, "configuration_id": config_id}


def default_competency_for_student(db, user_id: str, period_start: datetime, period_end: datetime) -> Optional[str]:
    comps = list_student_competencies(db, user_id, period_start, period_end)
    return comps[0]["id"] if comps else None
