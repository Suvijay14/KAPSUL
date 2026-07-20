"""Teacher analytics aggregation — Doc 2 §6.2 cohort blocks (backend)."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Optional

from analytics_audit import write_audit_log
from analytics_explanations import confidence_from_obs_count, split_contradicting_events
from analytics_status import (
    STATUS_RULES_VERSION,
    compute_status,
    pente_label,
    retention_display,
)
from teacher_recommendations import map_to_teacher_card

# Cohort scoping deferred — admin/professor sees ALL students until class↔professor ACL exists.
# TODO: scope by institution / class_id when kapsul_users.class linkage is available.

STATUS_SEVERITY = {
    "a_etayer": 0,
    "a_observer": 1,
    "donnees_insuffisantes": 2,
    "en_consolidation": 3,
    "maitrise_maintenue": 4,
}

TRANSFER_LABEL = "Non établi"
MIN_OBS = 3
RETENTION_J7_WINDOW = (5, 9)


def _safe_select(db, table: str, **filters) -> list[dict]:
    if not db:
        return []
    try:
        q = db.table(table).select("*")
        for col, val in filters.items():
            if val is not None:
                q = q.eq(col, val)
        res = q.execute()
        return res.data or []
    except Exception:
        return []


def _cohort_user_ids(db, class_id: str) -> list[str]:
    """Return student user ids for cohort. class_id='all' or a course_id filter."""
    rows = _safe_select(db, "kapsul_users")
    student_ids = [
        str(r["id"]) for r in rows
        if (r.get("role") or "student") == "student" and r.get("id")
    ]
    if not student_ids:
        return []
    if (class_id or "all").strip().lower() == "all":
        return student_ids

    course_id = class_id.strip()
    mastery = _safe_select(db, "concept_mastery")
    scoped: set[str] = set()
    for row in mastery:
        uid = row.get("user_id") or row.get("student_id")
        if uid and str(uid) in student_ids:
            if (row.get("course_id") or "").strip() == course_id:
                scoped.add(str(uid))
    events = _safe_select(db, "learning_events")
    for row in events:
        uid = row.get("user_id")
        if uid and str(uid) in student_ids and (row.get("course_id") or "").strip() == course_id:
            scoped.add(str(uid))
    return list(scoped) if scoped else student_ids


def _concept_key(row: dict) -> str:
    return (
        (row.get("concept_id") or row.get("concept") or row.get("target_id") or "")
        .strip()
    )


def _concept_label(row: dict) -> str:
    return (
        row.get("concept")
        or row.get("concept_name")
        or row.get("concept_id")
        or "Notion"
    )


def _mastery_score(row: dict) -> Optional[float]:
    if row.get("mastery_score") is not None:
        return float(row["mastery_score"])
    parts = [
        row.get("memorization"),
        row.get("memorisation"),
        row.get("comprehension"),
        row.get("application"),
    ]
    nums = [float(p) for p in parts if p is not None]
    if nums:
        return sum(nums) / len(nums)
    return None


def _event_score(event: dict) -> Optional[float]:
    if event.get("score") is not None:
        return float(event["score"])
    if event.get("correct") is True:
        return 1.0
    if event.get("correct") is False:
        return 0.0
    classification = (event.get("classification") or "").strip()
    if classification in ("correct", "partially_correct"):
        return 0.75 if classification == "partially_correct" else 1.0
    if classification in ("incorrect", "confused"):
        return 0.0
    return None


def _filter_course(rows: list[dict], class_id: str, *, concept_col: str = "concept_id") -> list[dict]:
    if (class_id or "all").strip().lower() == "all":
        return rows
    course_id = class_id.strip()
    return [
        r for r in rows
        if (r.get("course_id") or "").strip() == course_id
        or (r.get(concept_col) or "").strip()  # keep rows tied via concept only when no course filter match
    ]


def _retention_j7_for_target(snapshots: list[dict], target_id: str) -> tuple[Optional[float], bool]:
    """Average J+7 retention for target; has_delayed if any snapshot in J+7 window."""
    lo, hi = RETENTION_J7_WINDOW
    j7_scores = [
        float(s["score"])
        for s in snapshots
        if (s.get("target_id") or "").strip() == target_id
        and lo <= int(s.get("delay_days") or 0) <= hi
    ]
    has_delayed = bool(j7_scores)
    if not j7_scores:
        return None, False
    return round(sum(j7_scores) / len(j7_scores), 2), has_delayed


def _aggregate_concept_metrics(
    db,
    class_id: str,
    user_ids: list[str],
) -> dict[str, dict]:
    """Build per-concept aggregates across cohort."""
    mastery_rows = _safe_select(db, "concept_mastery")
    events = _safe_select(db, "learning_events")
    snapshots = _safe_select(db, "retention_snapshots")

    if class_id != "all":
        mastery_rows = [
            r for r in mastery_rows
            if (r.get("course_id") or "").strip() == class_id.strip()
            or not r.get("course_id")
        ]
        events = [r for r in events if (r.get("course_id") or "").strip() == class_id.strip() or not r.get("course_id")]

    uid_set = set(user_ids)
    concepts: dict[str, dict] = defaultdict(lambda: {
        "label": "",
        "n_students_with_obs": 0,
        "n_events": 0,
        "mastery_scores": [],
        "event_scores": [],
        "activity_types": set(),
        "students": set(),
    })

    for row in mastery_rows:
        uid = str(row.get("user_id") or row.get("student_id") or "")
        if uid not in uid_set:
            continue
        cid = _concept_key(row)
        if not cid:
            continue
        bucket = concepts[cid]
        bucket["label"] = _concept_label(row)
        score = _mastery_score(row)
        ec = int(row.get("event_count") or 0)
        if ec > 0 or score is not None:
            bucket["students"].add(uid)
        if score is not None:
            bucket["mastery_scores"].append(score)

    for event in events:
        uid = str(event.get("user_id") or "")
        if uid not in uid_set:
            continue
        cid = _concept_key(event) or (event.get("target_id") or "").strip()
        if not cid:
            continue
        bucket = concepts[cid]
        bucket["label"] = bucket["label"] or cid
        bucket["n_events"] += 1
        bucket["students"].add(uid)
        at = (event.get("activity_type") or event.get("event_type") or "").strip()
        if at:
            bucket["activity_types"].add(at)
        es = _event_score(event)
        if es is not None:
            bucket["event_scores"].append((str(event.get("id") or ""), es))

    out: dict[str, dict] = {}
    for cid, bucket in concepts.items():
        n_events = bucket["n_events"]
        n_students = len(bucket["students"])
        n_obs = max(n_events, len(bucket["event_scores"]))

        mastery_avg = None
        if n_obs >= MIN_OBS and bucket["mastery_scores"]:
            mastery_avg = round(sum(bucket["mastery_scores"]) / len(bucket["mastery_scores"]), 2)
        elif n_obs >= MIN_OBS and bucket["event_scores"]:
            mastery_avg = round(sum(s for _, s in bucket["event_scores"]) / len(bucket["event_scores"]), 2)

        supporting, contradicting = split_contradicting_events(bucket["event_scores"])
        contradictory = bool(contradicting)

        user_snaps = [
            s for s in snapshots
            if str(s.get("user_id") or "") in uid_set
            and (s.get("target_id") or "").strip() == cid
        ]
        retention_j7, has_delayed = _retention_j7_for_target(user_snaps, cid)

        status = compute_status(
            n_obs=n_obs,
            mastery=mastery_avg,
            retention_j7=retention_j7,
            has_delayed=has_delayed,
            contradictory=contradictory,
        )

        pente = None
        if n_obs >= MIN_OBS and len(bucket["event_scores"]) >= 2:
            scores = [s for _, s in bucket["event_scores"]]
            deltas = [scores[i + 1] - scores[i] for i in range(len(scores) - 1)]
            if deltas:
                pente = round(sum(deltas) / len(deltas), 3)

        out[cid] = {
            "concept_id": cid,
            "label": bucket["label"] or cid,
            "n_students_with_obs": n_students,
            "n_events": n_events,
            "mastery_avg": mastery_avg,
            "pente": pente,
            "pente_label": pente_label(n_obs),
            "retention_j7_avg": retention_j7,
            "retention_display": retention_display(has_delayed, retention_j7),
            "has_delayed_measure": has_delayed,
            "transfer": None,
            "transfer_label": TRANSFER_LABEL,
            "status": status,
            "n_formats": len(bucket["activity_types"]),
            "contradicting_event_ids": contradicting,
            "supporting_event_ids": supporting,
        }
    return out


def get_cohort_competencies(db, class_id: str) -> dict:
    user_ids = _cohort_user_ids(db, class_id)
    metrics = _aggregate_concept_metrics(db, class_id, user_ids)
    competencies = sorted(
        metrics.values(),
        key=lambda c: (STATUS_SEVERITY.get(c["status"], 99), -c["n_events"]),
    )
    return {
        "class_id": class_id,
        "competencies": competencies,
        "rule_version": STATUS_RULES_VERSION,
    }


def get_cohort_needs(db, class_id: str) -> dict:
    user_ids = _cohort_user_ids(db, class_id)
    uid_set = set(user_ids)
    events = _safe_select(db, "learning_events")
    if class_id != "all":
        events = [e for e in events if (e.get("course_id") or "").strip() in ("", class_id.strip())]

    misc_counts: dict[tuple[str, str], int] = defaultdict(int)
    for event in events:
        uid = str(event.get("user_id") or "")
        if uid not in uid_set:
            continue
        misc = (event.get("misconception") or "").strip()
        if not misc or misc.startswith("{"):
            continue
        cid = _concept_key(event) or "general"
        misc_counts[(cid, misc)] += 1

    total_by_concept: dict[str, int] = defaultdict(int)
    for (cid, _), n in misc_counts.items():
        total_by_concept[cid] += n

    dominant_misconceptions = []
    for (cid, misc), n in sorted(misc_counts.items(), key=lambda x: -x[1]):
        if n < MIN_OBS:
            continue
        total = total_by_concept[cid] or n
        dominant_misconceptions.append({
            "concept_id": cid,
            "misconception": misc,
            "n": n,
            "freq_pct": round(100 * n / total, 1) if total else 0,
        })

    help_gains: dict[tuple[str, int], list[float]] = defaultdict(list)
    by_user_target: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for event in events:
        uid = str(event.get("user_id") or "")
        if uid not in uid_set:
            continue
        tid = _concept_key(event) or (event.get("target_id") or "")
        if tid:
            by_user_target[(uid, tid)].append(event)

    for (uid, tid), evts in by_user_target.items():
        evts_sorted = sorted(evts, key=lambda e: str(e.get("occurred_at") or e.get("created_at") or ""))
        for i, evt in enumerate(evts_sorted):
            gl = evt.get("guidance_level")
            if gl is None or int(gl) < 2:
                continue
            pre = _event_score(evt)
            if pre is None:
                continue
            for later in evts_sorted[i + 1:]:
                lg = later.get("guidance_level")
                if lg is not None and int(lg) <= 1:
                    post = _event_score(later)
                    if post is not None:
                        help_gains[(tid, int(gl))].append(post - pre)
                        break

    effective_helps = []
    for (tid, band), gains in help_gains.items():
        if len(gains) < MIN_OBS:
            continue
        pct = round(100 * sum(1 for g in gains if g > 0) / len(gains), 1)
        effective_helps.append({
            "concept_id": tid,
            "guidance_band": band,
            "label": f"Gain confirmé chez {pct}% des étudiants exposés (n={len(gains)})",
            "n": len(gains),
        })

    return {
        "class_id": class_id,
        "dominant_misconceptions": dominant_misconceptions,
        "effective_helps": effective_helps,
    }


def _data_quality_row(
    *,
    n_obs: int,
    n_formats: int,
    has_delayed: bool,
    events: list[dict],
) -> dict:
    volume = "Suffisant" if n_obs >= MIN_OBS else f"Sous le seuil ({n_obs} obs.)"
    diversity = f"{n_formats} format(s)" if n_formats else "0 format"
    temporality = "J+7 disponible" if has_delayed else "Aucune mesure différée"
    traceable = sum(
        1 for e in events
        if e.get("occurred_at") or e.get("created_at")
        and (e.get("target_id") or e.get("concept_id"))
    )
    traceability = "Complète" if events and traceable >= len(events) * 0.8 else "Partielle"
    with_difficulty = sum(1 for e in events if e.get("difficulty") is not None)
    comparability = (
        "Activée" if events and with_difficulty >= len(events) * 0.8
        else "Restreinte" if with_difficulty > 0
        else "Désactivée"
    )
    return {
        "volume": volume,
        "diversity": diversity,
        "temporality": temporality,
        "traceability": traceability,
        "comparability": comparability,
        "n_obs": n_obs,
    }


def get_cohort_data_quality(db, class_id: str) -> dict:
    user_ids = _cohort_user_ids(db, class_id)
    metrics = _aggregate_concept_metrics(db, class_id, user_ids)
    events = _safe_select(db, "learning_events")
    uid_set = set(user_ids)

    rows = []
    for cid, m in metrics.items():
        concept_events = [
            e for e in events
            if str(e.get("user_id") or "") in uid_set
            and (_concept_key(e) == cid or (e.get("target_id") or "") == cid)
        ]
        rows.append({
            "concept_id": cid,
            "label": m["label"],
            **_data_quality_row(
                n_obs=m["n_events"],
                n_formats=m["n_formats"],
                has_delayed=m["has_delayed_measure"],
                events=concept_events,
            ),
        })
    return {"class_id": class_id, "concepts": rows}


def get_student_profile(db, user_id: str) -> dict:
    write_audit_log(
        db,
        actor_user_id=None,
        actor_role="system",
        action="student_profile_read",
        subject_user_id=user_id,
        object_type="student",
        object_id=user_id,
        rule_version=STATUS_RULES_VERSION,
    )

    users = _safe_select(db, "kapsul_users")
    user_row = next((u for u in users if str(u.get("id")) == str(user_id)), {})
    metrics = _aggregate_concept_metrics(db, "all", [str(user_id)])
    events = [
        e for e in _safe_select(db, "learning_events")
        if str(e.get("user_id") or "") == str(user_id)
    ]
    events_sorted = sorted(
        events,
        key=lambda e: str(e.get("occurred_at") or e.get("created_at") or ""),
        reverse=True,
    )

    concepts_out = []
    for cid, m in metrics.items():
        concept_events = [
            e for e in events
            if _concept_key(e) == cid or (e.get("target_id") or "") == cid
        ]
        first_score = None
        if concept_events:
            ordered = sorted(concept_events, key=lambda e: str(e.get("occurred_at") or e.get("created_at") or ""))
            first_score = _event_score(ordered[0])

        correct = sum(1 for e in concept_events if _event_score(e) is not None and _event_score(e) >= 0.6)
        total = len([e for e in concept_events if _event_score(e) is not None])
        last = concept_events[0] if concept_events else {}
        last_at = last.get("occurred_at") or last.get("created_at")
        activity = last.get("activity_type") or last.get("event_type") or "activité"

        avg_guidance = None
        gl_vals = [int(e["guidance_level"]) for e in concept_events if e.get("guidance_level") is not None]
        if gl_vals:
            avg_guidance = round(sum(gl_vals) / len(gl_vals), 1)

        concepts_out.append({
            "concept_id": cid,
            "label": m["label"],
            "n": m["n_events"],
            "niveau_initial": first_score,
            "maitrise": m["mastery_avg"],
            "pente": m["pente"],
            "pente_label": m["pente_label"],
            "retention": {
                "immediate": m["mastery_avg"],
                "j7": m["retention_j7_avg"],
                "retention_display": m["retention_display"],
            },
            "aide": {
                "avg_guidance_level": avg_guidance,
                "dominant_type_label": activity if gl_vals else None,
            },
            "statut": m["status"],
            "transfer_label": TRANSFER_LABEL,
            "evidence": (
                f"{correct}/{total} exercices corrects · dernière preuve {activity} du {str(last_at)[:10]}"
                if total else "Données insuffisantes"
            ),
        })

    trajectoire = [
        {
            "date": str(e.get("occurred_at") or e.get("created_at") or "")[:10],
            "activite": e.get("event_type") or e.get("activity_type") or "activité",
            "aide": e.get("guidance_level"),
            "resultat": (
                f"{int((_event_score(e) or 0) * 100)}/100"
                if _event_score(e) is not None else "—"
            ),
        }
        for e in events_sorted[:10]
    ]

    calibration = []
    by_concept_conf: dict[str, list] = defaultdict(list)
    for e in events:
        conf = e.get("self_reported_confidence")
        if conf:
            cid = _concept_key(e) or "general"
            by_concept_conf[cid].append(conf)
    for cid, confs in by_concept_conf.items():
        m = metrics.get(cid, {})
        calibration.append({
            "concept_id": cid,
            "declared": confs[-1],
            "actual": m.get("mastery_avg"),
            "n": len(confs),
        })

    top = concepts_out[0] if concepts_out else None
    explication = None
    if top and top.get("maitrise") is not None:
        explication = (
            f"Sur « {top['label']} », l'étudiant progresse "
            f"({top['n']} observation(s), statut {top['statut']})."
        )

    recos = get_student_recommendations(db, user_id)
    prochaine = (recos.get("recommendations") or [None])[0]

    return {
        "student": {
            "display_name": user_row.get("display_name") or user_row.get("email") or user_id,
            "class_label": user_row.get("institution") or "—",
            "last_activity_at": (events_sorted[0].get("occurred_at") or events_sorted[0].get("created_at")) if events_sorted else None,
        },
        "data_quality": get_cohort_data_quality(db, "all")["concepts"],
        "concepts": concepts_out,
        "trajectoire": trajectoire,
        "calibration": calibration or None,
        "explication": explication,
        "prochaine_etape": prochaine,
    }


def _fetch_explanation(db, reco: dict) -> Optional[dict]:
    explanations = _safe_select(db, "analytics_explanations")
    uid = reco.get("user_id")
    cid = reco.get("concept_id")
    matches = [
        e for e in explanations
        if (not uid or str(e.get("user_id") or "") == str(uid))
        and (not cid or str(e.get("target_id") or "") == str(cid))
        and (e.get("metric_type") or "") in ("reco", "recommendation", "mastery")
    ]
    if not matches:
        return None
    return sorted(matches, key=lambda e: str(e.get("generated_at") or ""), reverse=True)[0]


def _recommendations_for_users(db, user_ids: list[str], class_id: str) -> list[dict]:
    recos = _safe_select(db, "action_recommendations")
    uid_set = set(user_ids)
    pending = [
        r for r in recos
        if str(r.get("user_id") or "") in uid_set
        and (r.get("teacher_validation") or "pending") == "pending"
    ]
    pending.sort(key=lambda r: str(r.get("shown_at") or r.get("created_at") or ""), reverse=True)

    metrics = _aggregate_concept_metrics(db, class_id, user_ids)
    cards = []
    for reco in pending[:20]:
        cid = (reco.get("concept_id") or "").strip()
        m = metrics.get(cid, {})
        explanation = _fetch_explanation(db, reco)
        cards.append(map_to_teacher_card(
            reco,
            explanation,
            n_students=m.get("n_students_with_obs", 0),
            n_obs=m.get("n_events", 0),
            n_formats=m.get("n_formats", 0),
            has_delayed=m.get("has_delayed_measure", False),
        ))
    return cards


def get_cohort_recommendations(db, class_id: str) -> dict:
    user_ids = _cohort_user_ids(db, class_id)
    write_audit_log(
        db,
        actor_user_id=None,
        actor_role="system",
        action="cohort_recommendations_read",
        object_type="cohort",
        object_id=class_id,
        rule_version=STATUS_RULES_VERSION,
        detail={"n_students": len(user_ids)},
    )
    return {
        "class_id": class_id,
        "recommendations": _recommendations_for_users(db, user_ids, class_id),
    }


def get_student_recommendations(db, user_id: str) -> dict:
    return {
        "user_id": user_id,
        "recommendations": _recommendations_for_users(db, [str(user_id)], "all"),
    }


def validate_recommendation(
    db,
    reco_id: str,
    actor: dict,
    decision: str,
    note: Optional[str] = None,
) -> dict:
    decision = (decision or "").strip().lower()
    if decision not in ("accepted", "modified", "rejected"):
        return {"ok": False, "error": "invalid_decision"}
    if decision == "modified" and not (note or "").strip():
        return {"ok": False, "error": "note_required_for_modified"}

    rows = _safe_select(db, "action_recommendations")
    reco = next((r for r in rows if str(r.get("id")) == str(reco_id)), None)
    if not reco:
        return {"ok": False, "error": "not_found"}

    now = datetime.now(timezone.utc).isoformat()
    actor_id = actor.get("id") or actor.get("user_id")
    actor_role = actor.get("role") or "professor"

    update = {
        "teacher_validation": decision,
        "validated_by": actor_id,
        "validated_at": now,
        "validation_note": note,
    }
    try:
        db.table("action_recommendations").update(update).eq("id", reco_id).execute()
    except Exception as e:
        return {"ok": False, "error": str(e)}

    try:
        db.table("recommendation_outcomes").insert({
            "recommendation_id": reco_id,
            "accepted": decision != "rejected",
            "completed": False,
        }).execute()
    except Exception:
        pass

    write_audit_log(
        db,
        actor_user_id=str(actor_id) if actor_id else None,
        actor_role=actor_role,
        action="recommendation_validated",
        subject_user_id=reco.get("user_id"),
        object_type="recommendation",
        object_id=reco_id,
        rule_version=STATUS_RULES_VERSION,
        detail={"decision": decision, "note": note},
    )
    return {"ok": True, "decision": decision, "recommendation_id": reco_id}


def create_contestation(
    db,
    student_id: str,
    reporter_id: str,
    field: str,
    comment: Optional[str] = None,
) -> dict:
    row = {
        "student_user_id": student_id,
        "reported_by": reporter_id,
        "field": field,
        "comment": comment,
        "status": "open",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        res = db.table("profile_contestations").insert(row).execute()
        created = (res.data or [row])[0]
        write_audit_log(
            db,
            actor_user_id=reporter_id,
            actor_role="professor",
            action="contestation_created",
            subject_user_id=student_id,
            object_type="contestation",
            object_id=str(created.get("id") or ""),
            rule_version=STATUS_RULES_VERSION,
            detail={"field": field},
        )
        return {"ok": True, "contestation": created}
    except Exception as e:
        return {"ok": False, "error": str(e)}


def list_contestations(db, student_id: str) -> dict:
    rows = [
        r for r in _safe_select(db, "profile_contestations")
        if str(r.get("student_user_id") or "") == str(student_id)
    ]
    rows.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
    return {"student_id": student_id, "contestations": rows}
