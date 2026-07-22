"""
Kapsul learning-intelligence helpers (pre-calibration heuristics).

Mastery adjustments here are explicit heuristics — not Bayesian calibration.
Replace with proper calibration once pilot data exists (~50–100 sessions).
"""
from __future__ import annotations

import json
import logging
import time
from datetime import date, datetime, timedelta, timezone
from typing import Any, Optional

from weakness_engine import (
    fetch_prior_concept_events,
    persist_weakness_turn_signals,
    update_concept_weakness_evidence,
)

logger = logging.getLogger("kapsul.learning_engine")


def _log_learning_event_stage(stage: str, t0: float) -> None:
    logger.info("[learning-events] stage=%s took %.0fms", stage, (time.perf_counter() - t0) * 1000)

# Research-based defaults when insufficient session data exists (non-mastery signals only).
# recall_rate intentionally omitted — §7.3: never surface a fabricated retention figure.
DEFAULTS = {
    "cognitive_load": "moderate",
    "zpd_state": "optimal",
    "next_deadline_days": 2,
}

RETENTION_INTERVALS_DAYS = [2, 7, 30]
RETENTION_PASS_THRESHOLD = 0.60

MASTERY_DELTA_SUCCESS = 0.04
MASTERY_DELTA_FAILURE = 0.06
RELATION_DELTA_SUCCESS = 0.05
RELATION_DELTA_FAILURE = 0.06
MASTERY_THRESHOLD = 0.40

# EMA targets per classification (interpretation layer)
CLASSIFICATION_TARGETS = {
    "correct": 1.0,
    "partially_correct": 0.65,
    "incorrect": 0.15,
    "confused": 0.35,
}
UNCERTAINTY_FLOOR = 0.15
UNCERTAINTY_DECAY = 0.92
EMA_ALPHA_BASE = 0.22

# UI display gate — EMA keeps 0.5 prior internally; do not show % until enough events.
# At alpha=0.22 prior weight (1-alpha)^n drops below 10% at n=11 (0.78^10≈0.107, 0.78^11≈0.084).
DISPLAY_MIN_MASTERY_EVENTS = 11


def _today() -> date:
    return datetime.now(timezone.utc).date()


def _user_session_ids(db, user_id: str) -> list[str]:
    ids: set[str] = set()
    try:
        res = db.table("sessions").select("id").eq("user_id", user_id).execute()
        for row in (res.data or []):
            if row.get("id"):
                ids.add(str(row["id"]))
    except Exception:
        pass
    try:
        res = db.table("student_sessions").select("id").eq("user_id", user_id).execute()
        for row in (res.data or []):
            if row.get("id"):
                ids.add(str(row["id"]))
    except Exception:
        pass
    return list(ids)


def _concept_score(row: dict) -> float:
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
    return 0.5


def _concept_event_count(row: dict) -> int:
    return int(row.get("event_count") or 0)


def _concept_has_displayable_mastery(row: dict) -> bool:
    return _concept_event_count(row) >= DISPLAY_MIN_MASTERY_EVENTS


def _display_concept_score(row: dict) -> Optional[float]:
    """Client-facing mastery — None until enough events to outgrow the EMA prior."""
    if not _concept_has_displayable_mastery(row):
        return None
    return _concept_score(row)


def _fetch_concepts(db, user_id: str, session_ids: list[str]) -> list[dict]:
    rows: list[dict] = []
    seen: set[str] = set()
    for col in ("student_id", "user_id"):
        try:
            res = db.table("concept_mastery").select("*").eq(col, user_id).execute()
            for row in (res.data or []):
                rid = str(row.get("id") or "")
                if rid and rid not in seen:
                    seen.add(rid)
                    rows.append(row)
        except Exception:
            pass
    if session_ids:
        try:
            res = db.table("concept_mastery").select("*").in_("session_id", session_ids).execute()
            for row in (res.data or []):
                rid = str(row.get("id") or "")
                if rid and rid not in seen:
                    seen.add(rid)
                    rows.append(row)
        except Exception:
            pass
    return rows


def _fetch_learning_events(db, user_id: str, limit: int = 200) -> list[dict]:
    try:
        res = (
            db.table("learning_events")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return res.data or []
    except Exception:
        return []


def _map_load_zone(score: Optional[float], zone: Optional[str]) -> str:
    if zone:
        mapping = {
            "overload": "overload",
            "high_load": "high",
            "optimal": "moderate",
            "low_load": "moderate",
            "boredom": "low",
        }
        if zone in mapping:
            return mapping[zone]
    if score is None:
        return DEFAULTS["cognitive_load"]
    if score >= 0.75:
        return "overload"
    if score >= 0.55:
        return "high"
    if score <= 0.25:
        return "low"
    return "moderate"


def _map_zpd_zone(zone: Optional[str], success_rate: Optional[float]) -> str:
    if zone:
        mapping = {"comfort": "easy", "zpd": "optimal", "frustration": "hard"}
        if zone in mapping:
            return mapping[zone]
    if success_rate is None:
        return DEFAULTS["zpd_state"]
    if success_rate > 0.85:
        return "easy"
    if success_rate < 0.40:
        return "hard"
    return "optimal"


def _compute_recall_rate(concepts: list[dict], events: list[dict]) -> tuple[Optional[float], str]:
    quiz_events = [
        e for e in events
        if e.get("activity_type") in ("quiz", "recall", "verification", "mini_check", "mini_check_completed")
    ]
    if quiz_events:
        correct = sum(1 for e in quiz_events if e.get("correct"))
        return round(correct / len(quiz_events), 2), "computed"
    return None, "no_data"


def _label_from_course_id(course_id: Optional[str]) -> str:
    if not course_id:
        return ""
    return " ".join(w.capitalize() for w in course_id.replace("_", "-").split("-") if w)


def _subject_recall_from_events(items: list[dict], events: list[dict]) -> Optional[float]:
    """Free-recall success rate for a subject, or None when no recall attempts exist."""
    concept_ids = {
        (c.get("concept_id") or c.get("concept") or "").strip()
        for c in items
        if (c.get("concept_id") or c.get("concept") or "").strip()
    }
    if not concept_ids or not events:
        return None
    quiz_events = [
        e for e in events
        if e.get("activity_type") in ("quiz", "recall", "verification", "mini_check", "mini_check_completed")
        and (e.get("concept_id") or "").strip() in concept_ids
    ]
    if not quiz_events:
        return None
    correct = sum(1 for e in quiz_events if e.get("correct"))
    return round(correct / len(quiz_events), 2)


def _group_subjects(concepts: list[dict], events: Optional[list[dict]] = None) -> list[dict]:
    courses: dict[str, list[dict]] = {}
    course_ids: dict[str, str] = {}
    for c in concepts:
        cid = (c.get("course_id") or "").strip()
        course = (
            c.get("course")
            or _label_from_course_id(cid)
            or "Cours général"
        )
        courses.setdefault(course, []).append(c)
        if cid and course not in course_ids:
            course_ids[course] = cid
    subjects = []
    for idx, (name, items) in enumerate(sorted(courses.items())):
        course_events = _mastery_event_total(items)
        if course_events >= DISPLAY_MIN_MASTERY_EVENTS:
            scored = [_concept_score(x) for x in items if _concept_event_count(x) > 0]
            avg = round(sum(scored) / len(scored), 2) if scored else None
        else:
            avg = None
        gaps = sum(
            1 for x in items
            if _concept_has_displayable_mastery(x) and _concept_score(x) < 0.60
        )
        next_review = None
        for item in items:
            lr = item.get("last_reviewed") or item.get("updated_at")
            if lr:
                next_review = lr[:10] if isinstance(lr, str) else None
                break
        recall_rate = _subject_recall_from_events(items, events or [])
        subjects.append({
            "id": f"subject_{idx}",
            "name": name,
            "course_id": course_ids.get(name),
            "mastery": avg,
            "event_count": course_events,
            "display_min_mastery_events": DISPLAY_MIN_MASTERY_EVENTS,
            # Only real free-recall attempts — never a mastery-fraction proxy.
            "recall_rate": recall_rate,
            "gaps": gaps,
            "next_review": next_review,
        })
    return subjects


def _slugify_course(name: str) -> str:
    return (name or "").strip().lower().replace(" ", "-")


def _concept_matches_course(row: dict, course_id: str, subject_label: str) -> bool:
    cid = (course_id or "").strip().lower()
    subj = (subject_label or "").strip().lower()
    if not cid and not subj:
        return False
    row_cid = (row.get("course_id") or "").strip().lower()
    row_course = (row.get("course") or "").strip().lower()
    if row_cid and cid and row_cid == cid:
        return True
    if subj and row_course == subj:
        return True
    if cid and row_course and _slugify_course(row_course) == cid:
        return True
    if subj and row_cid and _slugify_course(subj) == row_cid:
        return True
    if subj and row_course and _slugify_course(row_course) == _slugify_course(subj):
        return True
    return False


def _filter_concepts_for_course(
    concepts: list[dict], course_id: str, subject_label: str = "",
    session_id: Optional[str] = None,
) -> list[dict]:
    filtered = [
        c for c in concepts
        if _concept_matches_course(c, course_id, subject_label)
    ]
    if filtered:
        return filtered
    if session_id:
        return [
            c for c in concepts
            if (c.get("session_id") or "") == session_id
        ]
    return []


def _mastery_event_total(concepts: list[dict]) -> int:
    return sum(int(c.get("event_count") or 0) for c in concepts)


def _has_confident_course_mastery(concepts: list[dict]) -> bool:
    """Course-level display gate — enough total events across the course."""
    if not concepts:
        return False
    return _mastery_event_total(concepts) >= DISPLAY_MIN_MASTERY_EVENTS


def _weakest_concepts(concepts: list[dict], limit: int = 5) -> list[dict]:
    ranked = sorted(
        (
            {
                "concept_id": c.get("concept_id") or c.get("concept") or "",
                "name": c.get("concept") or c.get("concept_name") or "Notion",
                "score": round(display, 2),
                "event_count": _concept_event_count(c),
            }
            for c in concepts
            if (display := _display_concept_score(c)) is not None
        ),
        key=lambda x: x["score"],
    )
    return [r for r in ranked if r["score"] < 0.70][:limit]


def compute_course_scoped_state(
    db,
    user_id: str,
    course_id: str,
    subject_label: str = "",
    session_id: Optional[str] = None,
    lang: str = "fr",
) -> dict:
    """
    Course-scoped mastery + cognitive load for the sidebar widget.
    Reuses _concept_score mean (same aggregation as compute_learning_state).
    """
    session_ids = _user_session_ids(db, user_id) if db else []
    all_concepts = _fetch_concepts(db, user_id, session_ids) if db else []
    concepts = _filter_concepts_for_course(
        all_concepts, course_id, subject_label, session_id=session_id,
    )

    confident = _has_confident_course_mastery(concepts)
    if not concepts or not confident:
        overall = None
        mastery_source = "no_data_yet"
        weak_concepts: list[dict] = []
    else:
        scored = [
            _concept_score(c) for c in concepts
            if _concept_event_count(c) > 0
        ]
        overall = round(sum(scored) / len(scored), 2) if scored else None
        mastery_source = "computed" if overall is not None else "no_data_yet"
        weak_concepts = _weakest_concepts(concepts)

    cognitive_load = None
    load_source = "no_data_yet"
    try:
        if db:
            load_session_ids: list[str] = []
            if session_id:
                load_session_ids = [session_id]
            elif session_ids:
                load_session_ids = session_ids[:20]

            if load_session_ids:
                res = (
                    db.table("cognitive_load_log")
                    .select("total_load_score, load_zone, created_at, session_id")
                    .in_("session_id", load_session_ids)
                    .order("created_at", desc=True)
                    .limit(session_id and 5 or 10)
                    .execute()
                )
                rows = res.data or []
                if session_id:
                    rows = [r for r in rows if r.get("session_id") == session_id]
                if rows:
                    avg_score = sum(float(r.get("total_load_score") or 0.5) for r in rows) / len(rows)
                    zone = rows[0].get("load_zone")
                    cognitive_load = _map_load_zone(avg_score, zone)
                    load_source = "computed"
    except Exception:
        pass

    if mastery_source == "no_data_yet" and load_source != "computed":
        cognitive_load = None

    source = mastery_source if mastery_source == "computed" else (
        "computed" if load_source == "computed" else "no_data_yet"
    )

    from concept_labels import enrich_rows_with_graph_labels

    weak_concepts_out = enrich_rows_with_graph_labels(
        db, weak_concepts, lang, name_keys=("name", "concept", "notion"),
    )

    return {
        "source": source,
        "course_id": course_id,
        "subject_label": subject_label or course_id,
        "overall_mastery": overall,
        "cognitive_load": cognitive_load,
        "weak_concepts": weak_concepts_out,
        "concept_count": len(concepts),
        "event_count": _mastery_event_total(concepts),
        "learning_events_count": _mastery_event_total(concepts),
        "display_min_mastery_events": DISPLAY_MIN_MASTERY_EVENTS,
        "defaults_used": {
            "overall_mastery": mastery_source == "no_data_yet",
            "cognitive_load": load_source != "computed",
        },
    }


def relation_state(mastery: Optional[float]) -> str:
    if mastery is None:
        return "untested"
    if mastery >= 0.70:
        return "strong"
    if mastery >= 0.40:
        return "weak"
    return "weak"


def enrich_relationships(relationships: list[dict], interleave_results: list[dict]) -> list[dict]:
    """Attach mastery/state to graph edges from interleaved-practice results."""
    lookup: dict[tuple[str, str], float] = {}
    for row in interleave_results:
        key = (row.get("from_concept_id", ""), row.get("to_concept_id", ""))
        if row.get("mastery") is not None:
            lookup[key] = float(row["mastery"])

    enriched = []
    for edge in relationships:
        e = dict(edge)
        key = (e.get("from", ""), e.get("to", ""))
        mastery = e.get("mastery")
        if mastery is None and key in lookup:
            mastery = lookup[key]
        if mastery is not None:
            mastery = round(float(mastery), 2)
        e["mastery"] = mastery
        e["state"] = relation_state(mastery)
        enriched.append(e)
    return enriched


def weakest_edge(relationships: list[dict], concept_names: dict[str, str]) -> Optional[dict]:
    tested = [e for e in relationships if e.get("mastery") is not None]
    if not tested:
        return None
    weakest = min(tested, key=lambda e: float(e["mastery"]))
    from_name = concept_names.get(weakest.get("from"), weakest.get("from", ""))
    to_name = concept_names.get(weakest.get("to"), weakest.get("to", ""))
    return {
        "from_id": weakest.get("from"),
        "to_id": weakest.get("to"),
        "from_name": from_name,
        "to_name": to_name,
        "label": f"{from_name} × {to_name}",
        "mastery": weakest.get("mastery"),
        "state": weakest.get("state", relation_state(weakest.get("mastery"))),
    }


def compute_daily_priorities(
    concepts: list[dict],
    events: list[dict],
    cognitive_load: str,
    modes_used: list[str],
    limit: int = 5,
) -> list[dict]:
    """Orchestrator heuristic for 'Priorités du jour' (pre-calibration)."""
    today = _today()
    scored: list[tuple[float, dict]] = []

    recent_errors: dict[str, int] = {}
    for e in events[:50]:
        if e.get("correct") is False:
            cid = e.get("concept_id") or e.get("concept_name") or ""
            recent_errors[cid] = recent_errors.get(cid, 0) + 1

    load_boost = {"overload": 1.4, "high": 1.2, "moderate": 1.0, "low": 0.9}.get(cognitive_load, 1.0)
    mode_penalty = 0.85 if len(set(modes_used)) <= 2 else 1.0

    for c in concepts:
        score_val = _concept_score(c)
        concept_name = c.get("concept") or c.get("concept_name") or "Notion"
        course = c.get("course") or "Cours"
        cid = c.get("concept_id") or concept_name
        errors = recent_errors.get(cid, c.get("error_frequency", 0) or 0)
        try:
            last = c.get("last_reviewed") or c.get("updated_at") or str(today)
            days_since = max(1, (today - date.fromisoformat(str(last)[:10])).days)
        except Exception:
            days_since = 3
        priority_score = (
            (1.0 - score_val) * 3.0
            + float(errors) * 1.5
            + (1.0 / days_since)
        ) * load_boost * mode_penalty
        priority = "high" if priority_score >= 4 else "medium" if priority_score >= 2 else "low"
        scored.append((priority_score, {
            "notion": concept_name,
            "course": course,
            "concept_id": cid,
            "priority": priority,
            "priority_score": round(priority_score, 2),
            "time": max(8, min(20, int(10 + errors * 2))),
            "errors": int(errors),
            "examIn": max(1, 14 - int(score_val * 10)),
        }))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in scored[:limit]]


def _serialize_concept_mastery_row(row: dict) -> dict:
    """Compact concept_mastery projection for client hydration (DB is source of truth)."""
    last_seen = row.get("last_reviewed") or row.get("updated_at")
    if last_seen is not None and not isinstance(last_seen, str):
        last_seen = str(last_seen)
    return {
        "id": row.get("id"),
        "concept_id": row.get("concept_id") or row.get("concept"),
        "concept": row.get("concept") or row.get("concept_name") or row.get("concept_id"),
        "mastery_score": _display_concept_score(row),
        "mastery_score_internal": _concept_score(row),
        "event_count": _concept_event_count(row),
        "course_id": row.get("course_id"),
        "course": row.get("course"),
        "session_id": row.get("session_id"),
        "last_reviewed": last_seen,
        "updated_at": row.get("updated_at") if isinstance(row.get("updated_at"), str) else (
            str(row.get("updated_at")) if row.get("updated_at") is not None else None
        ),
    }


def hydrate_learning_progress(db, user_id: str) -> dict:
    """
    Read-only hydration for session start / app relaunch.

    The client must never invent empty mastery — call this (or compute_learning_state)
    against the DB and render what comes back. Returns learning_state plus the raw
    concept_mastery rows and learning_events that underlie it.
    """
    session_ids = _user_session_ids(db, user_id) if db else []
    concepts = _fetch_concepts(db, user_id, session_ids) if db else []
    events = _fetch_learning_events(db, user_id) if db else []
    learning_state = compute_learning_state(db, user_id)
    return {
        "learning_state": learning_state,
        "concept_mastery": [_serialize_concept_mastery_row(c) for c in concepts],
        "learning_events": events,
        "learning_events_count": len(events),
    }


def compute_learning_state(db, user_id: str, lang: str = "fr") -> dict:
    session_ids = _user_session_ids(db, user_id) if db else []
    concepts = _fetch_concepts(db, user_id, session_ids) if db else []
    events = _fetch_learning_events(db, user_id) if db else []

    signals_computed = 0
    signals_total = 4

    # Overall mastery (display-gated — EMA may exist internally below threshold)
    display_scores = [_display_concept_score(c) for c in concepts] if concepts else []
    displayable = [s for s in display_scores if s is not None]
    if displayable:
        overall = round(sum(displayable) / len(displayable), 2)
        mastery_source = "computed"
        signals_computed += 1
    else:
        overall = None
        mastery_source = "no_data_yet"

    # Cognitive load from recent logs (session_ids first, then student_id fallback)
    cognitive_load = None
    cognitive_load_default = True
    try:
        if db:
            rows: list[dict] = []
            if session_ids:
                res = (
                    db.table("cognitive_load_log")
                    .select("total_load_score, load_zone, created_at")
                    .in_("session_id", session_ids)
                    .order("created_at", desc=True)
                    .limit(10)
                    .execute()
                )
                rows = res.data or []
            if not rows:
                res = (
                    db.table("cognitive_load_log")
                    .select("total_load_score, load_zone, created_at")
                    .eq("student_id", user_id)
                    .order("created_at", desc=True)
                    .limit(10)
                    .execute()
                )
                rows = res.data or []
            if rows:
                avg_score = sum(float(r.get("total_load_score") or 0.5) for r in rows) / len(rows)
                zone = rows[0].get("load_zone")
                cognitive_load = _map_load_zone(avg_score, zone)
                cognitive_load_default = False
                signals_computed += 1
    except Exception:
        pass

    # ZPD from calibration or event success rate
    zpd_state = None
    zpd_default = True
    try:
        if db:
            res = (
                db.table("zpd_calibration")
                .select("zpd_zone, rolling_avg")
                .eq("student_id", user_id)
                .order("last_updated", desc=True)
                .limit(1)
                .execute()
            )
            if res.data:
                zpd_state = _map_zpd_zone(res.data[0].get("zpd_zone"), res.data[0].get("rolling_avg"))
                zpd_default = False
                signals_computed += 1
            elif session_ids:
                res = (
                    db.table("zpd_calibration")
                    .select("zpd_zone, rolling_avg")
                    .in_("session_id", session_ids)
                    .order("last_updated", desc=True)
                    .limit(1)
                    .execute()
                )
                if res.data:
                    zpd_state = _map_zpd_zone(res.data[0].get("zpd_zone"), res.data[0].get("rolling_avg"))
                    zpd_default = False
                    signals_computed += 1
    except Exception:
        pass

    if zpd_default and events:
        quiz = [e for e in events if "correct" in e]
        if quiz:
            rate = sum(1 for e in quiz if e.get("correct")) / len(quiz)
            zpd_state = _map_zpd_zone(None, rate)
            zpd_default = False
            signals_computed += 1

    recall_rate, recall_source = _compute_recall_rate(concepts, events)
    if recall_source == "computed" and recall_rate is not None:
        signals_computed += 1

    mastered = sum(
        1 for c in concepts
        if (s := _display_concept_score(c)) is not None and s >= 0.75
    ) if concepts else 0

    next_deadline = DEFAULTS["next_deadline_days"]
    try:
        if db:
            res = (
                db.table("scheduled_reviews")
                .select("scheduled_for")
                .eq("user_id", user_id)
                .gte("scheduled_for", str(_today()))
                .order("scheduled_for")
                .limit(1)
                .execute()
            )
            if res.data:
                sched = date.fromisoformat(str(res.data[0]["scheduled_for"])[:10])
                next_deadline = max(0, (sched - _today()).days)
    except Exception:
        pass

    subjects = _group_subjects(concepts, events) if concepts else []

    modes_used = list({
        e.get("activity_type") for e in events if e.get("activity_type")
    })
    priorities = compute_daily_priorities(concepts, events, cognitive_load, modes_used)

    if mastery_source == "no_data_yet" and not concepts:
        source = "no_data_yet"
    elif signals_computed >= 2 or mastery_source == "computed":
        source = "computed"
    else:
        source = "no_data_yet"

    interleaved = get_interleaved_recommendation(db, user_id, session_ids)

    from concept_labels import enrich_rows_with_graph_labels

    concept_mastery_rows = [_serialize_concept_mastery_row(c) for c in concepts]
    concept_mastery_rows = enrich_rows_with_graph_labels(
        db, concept_mastery_rows, lang, name_keys=("concept",),
    )
    priorities = enrich_rows_with_graph_labels(
        db, priorities, lang, concept_id_key="concept_id", name_keys=("notion",),
    )

    return {
        "source": source,
        "signals_computed": signals_computed,
        "signals_total": signals_total,
        "overall_mastery": overall,
        "cognitive_load": cognitive_load,
        "zpd_state": zpd_state,
        "kpis": {
            "recall_rate": recall_rate if recall_source == "computed" else None,
            "mastered_concepts": mastered,
            "next_deadline_days": next_deadline if concepts else None,
            "quizzes_done": len([
                e for e in events
                if e.get("activity_type") in ("quiz", "verification", "mini_check", "mini_check_completed")
            ]),
            "to_review": sum(1 for c in concepts if _concept_score(c) < 0.60) if concepts else 0,
        },
        "subjects": subjects,
        "daily_priorities": priorities,
        "interleaved_recommendation": interleaved,
        # Hydration payload — client must render these from DB, never invent empty mastery.
        "concept_mastery": concept_mastery_rows,
        "learning_events_count": len(events),
        "display_min_mastery_events": DISPLAY_MIN_MASTERY_EVENTS,
        "defaults_used": {
            "overall_mastery": mastery_source == "no_data_yet",
            "cognitive_load": cognitive_load_default,
            "zpd_state": zpd_default,
            "recall_rate": recall_source != "computed",
        },
    }


def _load_knowledge_map(db, session_id: str) -> dict:
    try:
        res = db.table("student_sessions").select("knowledge_map").eq("id", session_id).limit(1).execute()
        if res.data and res.data[0].get("knowledge_map"):
            return res.data[0]["knowledge_map"]
    except Exception:
        pass
    return {"concepts": [], "relationships": [], "critical_gaps": []}


def get_interleaved_recommendation(
    db, user_id: str, session_ids: Optional[list[str]] = None,
) -> Optional[dict]:
    if not db:
        return None
    session_ids = session_ids or _user_session_ids(db, user_id)
    if not session_ids:
        return None
    session_id = session_ids[0]
    graph = _load_knowledge_map(db, session_id)
    concepts = graph.get("concepts") or []
    if len(concepts) < 2:
        return None
    names = {c.get("id", ""): c.get("name", c.get("id", "")) for c in concepts}
    relations = fetch_relation_mastery(db, user_id, session_id)
    interleave_rows = [
        {
            "from_concept_id": r.get("from_concept_id"),
            "to_concept_id": r.get("to_concept_id"),
            "mastery": r.get("mastery"),
        }
        for r in relations
    ]
    enriched = enrich_relationships(graph.get("relationships") or [], interleave_rows)
    rec = weakest_edge(enriched, names)
    if rec:
        rec["session_id"] = session_id
    return rec


def create_scheduled_review(
    db,
    user_id: str,
    *,
    concept_id: str,
    concept_name: Optional[str] = None,
    scheduled_for: Optional[str] = None,
    review_type: str = "recall",
    session_id: Optional[str] = None,
    interval_days: Optional[int] = None,
    course_id: Optional[str] = None,
    source: str = "sm2_auto",
    origin_chat_message_id: Optional[str] = None,
) -> Optional[dict]:
    """Insert a row into scheduled_reviews (manual, chat, or automated). Same table for all."""
    if not db or not user_id:
        return None
    cid = (concept_id or concept_name or "").strip()
    if not cid:
        return None
    rtype = (review_type or "recall").strip().lower()
    if rtype not in ("recall", "flashcard"):
        rtype = "recall"
    src = (source or "sm2_auto").strip() or "sm2_auto"
    try:
        target = date.fromisoformat(str(scheduled_for)[:10]) if scheduled_for else (_today() + timedelta(days=1))
    except Exception:
        target = _today() + timedelta(days=1)
    interval = interval_days if interval_days is not None else max(1, (target - _today()).days or 1)
    row = {
        "user_id": user_id,
        "session_id": session_id,
        "concept_id": cid,
        "concept_name": (concept_name or concept_id or cid).strip(),
        "review_type": rtype,
        "scheduled_for": str(target),
        "interval_days": int(interval),
        "course_id": course_id,
        "source": src,
        "origin_chat_message_id": origin_chat_message_id,
    }
    try:
        res = db.table("scheduled_reviews").insert(row).execute()
        created = res.data[0] if res.data else dict(row)
    except Exception as e:
        err = str(e).lower()
        if "course_id" in err or "source" in err or "origin_chat" in err or "pgrst204" in err:
            # Migration p9 not applied yet — persist core columns only.
            fallback = {k: v for k, v in row.items()
                        if k not in ("course_id", "source", "origin_chat_message_id")}
            # Encode provenance into session_id until migration p9 is applied.
            if src == "chat_intent" and origin_chat_message_id:
                fallback["session_id"] = (
                    f"chat_intent|{origin_chat_message_id}|{course_id or ''}"
                )
            elif src and src != "sm2_auto":
                fallback["session_id"] = fallback.get("session_id") or f"{src}|{course_id or ''}"
            try:
                res = db.table("scheduled_reviews").insert(fallback).execute()
                created = res.data[0] if res.data else dict(fallback)
                created = {
                    **created,
                    "course_id": course_id,
                    "source": src,
                    "origin_chat_message_id": origin_chat_message_id,
                    "_metadata_persisted": False,
                }
            except Exception as e2:
                print(f"[learning] create_scheduled_review fallback failed: {e2}")
                return None
        else:
            print(f"[learning] create_scheduled_review failed: {e}")
            return None

    # Standalone review creates (chat/manual) need a refetch hint.
    # sm2_auto is a side-effect of learning_events insert, which already notified —
    # pushing again breaks the one-write → one-hint contract (test_learning_push).
    if src != "sm2_auto":
        try:
            from learning_push import notify_learning_event_written
            rid = str((created or {}).get("id") or "")
            notify_learning_event_written(
                user_id, event_id=rid or None, source="scheduled_reviews",
            )
        except Exception:
            pass
    return created


def find_scheduled_review(
    db,
    user_id: str,
    *,
    concept_id: str,
    scheduled_for: str,
) -> Optional[dict]:
    """Return an existing review for the same user+concept+date, if any."""
    if not db or not user_id or not concept_id or not scheduled_for:
        return None
    try:
        res = (
            db.table("scheduled_reviews")
            .select("*")
            .eq("user_id", user_id)
            .eq("concept_id", concept_id)
            .eq("scheduled_for", str(scheduled_for)[:10])
            .limit(1)
            .execute()
        )
        return (res.data or [None])[0]
    except Exception:
        return None


def update_scheduled_review(
    db,
    user_id: str,
    review_id: str,
    *,
    scheduled_for: Optional[str] = None,
    review_type: Optional[str] = None,
    concept_id: Optional[str] = None,
    concept_name: Optional[str] = None,
) -> Optional[dict]:
    """Reschedule or edit an existing scheduled_reviews row owned by user_id."""
    if not db or not user_id or not review_id:
        return None
    patch: dict[str, Any] = {}
    if scheduled_for is not None:
        try:
            patch["scheduled_for"] = str(date.fromisoformat(str(scheduled_for)[:10]))
            patch["interval_days"] = max(1, (date.fromisoformat(patch["scheduled_for"]) - _today()).days or 1)
        except Exception:
            return None
    if review_type is not None:
        rtype = str(review_type).strip().lower()
        if rtype in ("recall", "flashcard"):
            patch["review_type"] = rtype
    if concept_id is not None and str(concept_id).strip():
        patch["concept_id"] = str(concept_id).strip()
    if concept_name is not None and str(concept_name).strip():
        patch["concept_name"] = str(concept_name).strip()
    if not patch:
        return None
    try:
        res = (
            db.table("scheduled_reviews")
            .update(patch)
            .eq("id", review_id)
            .eq("user_id", user_id)
            .execute()
        )
        if res.data:
            return res.data[0]
        # Some PostgREST configs omit returning rows — re-fetch
        check = (
            db.table("scheduled_reviews")
            .select("*")
            .eq("id", review_id)
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        return (check.data or [None])[0]
    except Exception as e:
        print(f"[learning] update_scheduled_review failed: {e}")
        return None


def delete_scheduled_review(db, user_id: str, review_id: str) -> bool:
    if not db or not user_id or not review_id:
        return False
    try:
        db.table("scheduled_reviews").delete().eq("id", review_id).eq("user_id", user_id).execute()
        return True
    except Exception as e:
        print(f"[learning] delete_scheduled_review failed: {e}")
        return False


def _last_scheduled_interval(db, user_id: str, concept_id: str) -> Optional[int]:
    if not db:
        return None
    try:
        res = (
            db.table("scheduled_reviews")
            .select("interval_days")
            .eq("user_id", user_id)
            .eq("concept_id", concept_id)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        if res.data:
            return int(res.data[0].get("interval_days") or RETENTION_INTERVALS_DAYS[0])
    except Exception:
        pass
    return None


def _next_retention_interval_days(db, user_id: str, concept_id: str, success: bool) -> int:
    current = _last_scheduled_interval(db, user_id, concept_id)
    if current is None or current not in RETENTION_INTERVALS_DAYS:
        return RETENTION_INTERVALS_DAYS[0]
    idx = RETENTION_INTERVALS_DAYS.index(current)
    if success:
        return RETENTION_INTERVALS_DAYS[min(idx + 1, len(RETENTION_INTERVALS_DAYS) - 1)]
    return RETENTION_INTERVALS_DAYS[idx]


def _find_source_episode_id(db, user_id: str, concept_id: str, before: Optional[str] = None) -> Optional[str]:
    """Most recent prior learning event for concept (source episode for retention snapshot)."""
    if not db:
        return None
    try:
        res = (
            db.table("learning_events")
            .select("id, created_at, occurred_at")
            .eq("user_id", user_id)
            .eq("concept_id", concept_id)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        for row in (res.data or []):
            eid = str(row.get("id") or "")
            if not eid:
                continue
            ts = str(row.get("occurred_at") or row.get("created_at") or "")
            if before and ts >= before:
                continue
            return eid
    except Exception:
        pass
    return None


def write_retention_snapshot(
    db,
    *,
    user_id: str,
    target_id: str,
    score: float,
    source_episode_id: Optional[str] = None,
    delay_days: Optional[int] = None,
    assistance: Optional[int] = None,
    item_equivalent: bool = False,
) -> Optional[dict]:
    """Write retention_snapshots row after a completed delayed review."""
    if not db or not user_id or not target_id:
        return None
    if source_episode_id is None:
        source_episode_id = _find_source_episode_id(db, user_id, target_id)
    is_delayed = int(delay_days or 0) >= 2
    row = {
        "user_id": user_id,
        "target_id": target_id,
        "source_episode_id": source_episode_id,
        "delay_days": int(delay_days or 0),
        "is_delayed": is_delayed,
        "score": round(max(0.0, min(1.0, float(score))), 3),
        "assistance": assistance,
        "item_equivalent": item_equivalent,
        "metric_version": "retention-1.0",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        res = db.table("retention_snapshots").insert(row).execute()
        if res.data:
            snapshot = res.data[0]
            try:
                from analytics_explanations import write_explanation

                write_explanation(
                    db,
                    metric_type="retention",
                    target_id=target_id,
                    user_id=user_id,
                    conclusion_code="RETENTION_MEASURED",
                    supporting_event_ids=[str(source_episode_id)] if source_episode_id else [],
                    contradicting_event_ids=[],
                    metric_version="retention-1.0",
                    confidence="moderate" if delay_days and delay_days >= 5 else "low",
                    missing_data=[] if item_equivalent else ["parallel items not yet implemented"],
                )
            except Exception:
                pass
            if is_delayed:
                try:
                    from fiche_events import emit_delayed_assessment_completed

                    course_id = "unknown"
                    if source_episode_id:
                        src_evt = (
                            db.table("learning_events")
                            .select("course_id, session_id")
                            .eq("id", source_episode_id)
                            .limit(1)
                            .execute()
                        )
                        if src_evt.data:
                            course_id = src_evt.data[0].get("course_id") or course_id
                    emit_delayed_assessment_completed(
                        db,
                        user_id=user_id,
                        course_id=course_id,
                        concept_id=target_id,
                        delay_days=int(delay_days or 0),
                        score=float(score),
                        immediate_ref=str(source_episode_id) if source_episode_id else None,
                        session_id=None,
                    )
                except Exception:
                    pass
            return snapshot
    except Exception as e:
        print(f"[learning] write_retention_snapshot failed: {e}")
    return None


def _schedule_review(db, user_id: str, concept_id: str, concept_name: str,
                     session_id: Optional[str], success: bool) -> Optional[dict]:
    interval = _next_retention_interval_days(db, user_id, concept_id or concept_name, success)
    scheduled_for = _today() + timedelta(days=interval)
    review_type = "flashcard" if success else "recall"
    return create_scheduled_review(
        db,
        user_id,
        concept_id=concept_id or concept_name,
        concept_name=concept_name or concept_id,
        scheduled_for=str(scheduled_for),
        review_type=review_type,
        session_id=session_id,
        interval_days=interval,
        source="sm2_auto",
    )


def _classification_to_correct(classification: Optional[str]) -> Optional[bool]:
    if not classification:
        return None
    if classification in ("correct", "partially_correct"):
        return True
    if classification in ("incorrect", "confused"):
        return False
    return None


def _insert_learning_event_row(db, event_row: dict) -> Optional[str]:
    """Insert learning event; strip P4/P6 columns if migration not yet applied. Returns event id."""
    from learning_push import notify_learning_event_written

    user_id = event_row.get("user_id")
    try:
        res = db.table("learning_events").insert(event_row).execute()
        if res.data:
            event_id = str(res.data[0].get("id") or "")
            if event_id:
                notify_learning_event_written(
                    user_id, event_id=event_id, source="interpreted",
                )
            return event_id or None
        return None
    except Exception as e:
        err = str(e).lower()
        if (
            "classification" not in err
            and "graph_source" not in err
            and "tutor_mode" not in err
            and "turn_id" not in err
        ):
            print(f"[learning] event insert failed: {e}")
            return None
        fallback = {k: v for k, v in event_row.items()
                    if k not in (
                        "classification", "graph_source", "tutor_mode",
                        "seconds_since_last_touch", "turn_id",
                    )}
        meta = {
            k: event_row[k] for k in (
                "classification", "graph_source", "tutor_mode",
                "seconds_since_last_touch", "turn_id",
            ) if event_row.get(k) is not None
        }
        if meta:
            fallback["misconception"] = json.dumps(meta, ensure_ascii=False)[:500]
        try:
            res = db.table("learning_events").insert(fallback).execute()
            if res.data:
                event_id = str(res.data[0].get("id") or "")
                if event_id:
                    notify_learning_event_written(
                        user_id, event_id=event_id, source="interpreted",
                    )
                return event_id or None
        except Exception as e2:
            print(f"[learning] event insert fallback failed: {e2}")
        return None


def _find_concept_mastery_row(
    db, user_id: str, concept_id: str, concept_name: str,
) -> Optional[dict]:
    for col in ("user_id", "student_id"):
        try:
            q = db.table("concept_mastery").select("*").eq(col, user_id)
            if concept_id:
                q = q.eq("concept_id", concept_id)
            else:
                q = q.eq("concept", concept_name)
            res = q.limit(1).execute()
            if res.data:
                return res.data[0]
        except Exception:
            continue
    return None


def _update_concept_mastery_ema(
    db,
    user_id: str,
    session_id: Optional[str],
    concept_id: str,
    concept_name: str,
    classification: str,
    learning_event_id: str,
    course_id: Optional[str] = None,
) -> Optional[float]:
    """
    EMA mastery update weighted by uncertainty.
    Faster moves early (high uncertainty), smaller moves after many events.

    HARD GATE: learning_event_id is required. Mastery must never move without a
    real learning_events row reference — prevents fabricated correctness signals.
    """
    if not learning_event_id or not str(learning_event_id).strip():
        raise ValueError(
            "mastery update requires a valid learning_event_id "
            "(learning_events row must exist first)"
        )

    if classification not in CLASSIFICATION_TARGETS:
        return None

    target = CLASSIFICATION_TARGETS[classification]
    new_score = 0.5
    uncertainty = 1.0
    event_count = 0

    try:
        row = _find_concept_mastery_row(db, user_id, concept_id, concept_name)
        existing = type("R", (), {"data": [row] if row else []})()

        if existing.data:
            row = existing.data[0]
            old = _concept_score(row)
            uncertainty = float(row.get("uncertainty") if row.get("uncertainty") is not None else 1.0)
            event_count = int(row.get("event_count") or 0)
            alpha = min(0.45, EMA_ALPHA_BASE * uncertainty)
            new_score = round(max(0.0, min(1.0, (1 - alpha) * old + alpha * target)), 3)
            uncertainty = max(UNCERTAINTY_FLOOR, uncertainty * UNCERTAINTY_DECAY)
            event_count += 1
            update_row = {
                "mastery_score": new_score,
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "last_seen": datetime.now(timezone.utc).isoformat(),
            }
            if course_id and not row.get("course_id"):
                update_row["course_id"] = course_id
            try:
                update_row["uncertainty"] = round(uncertainty, 3)
                update_row["event_count"] = event_count
                db.table("concept_mastery").update(update_row).eq("id", row["id"]).execute()
            except Exception as ue:
                if "uncertainty" in str(ue).lower() or "event_count" in str(ue).lower():
                    db.table("concept_mastery").update({
                        k: v for k, v in update_row.items()
                        if k not in ("uncertainty", "event_count", "course_id")
                    }).eq("id", row["id"]).execute()
                else:
                    raise
        else:
            alpha = EMA_ALPHA_BASE
            new_score = round(max(0.0, min(1.0, (1 - alpha) * 0.5 + alpha * target)), 3)
            uncertainty = max(UNCERTAINTY_FLOOR, uncertainty * UNCERTAINTY_DECAY)
            event_count = 1
            insert_row = {
                "user_id": user_id,
                "student_id": user_id,
                "session_id": session_id or "unknown",
                "concept_id": concept_id or concept_name,
                "concept": concept_name,
                "mastery_score": new_score,
                "memorization": new_score,
                "comprehension": new_score,
                "application": new_score,
            }
            if course_id:
                insert_row["course_id"] = course_id
            try:
                insert_row["uncertainty"] = round(uncertainty, 3)
                insert_row["event_count"] = event_count
                db.table("concept_mastery").insert(insert_row).execute()
            except Exception as ie:
                ie_msg = str(ie).lower()
                if any(x in ie_msg for x in ("uncertainty", "event_count", "course_id", "memorization")):
                    slim = {
                        k: v for k, v in insert_row.items()
                        if k not in ("uncertainty", "event_count", "course_id", "memorization", "comprehension", "application")
                    }
                    db.table("concept_mastery").insert(slim).execute()
                else:
                    raise
    except Exception as e:
        print(f"[learning] EMA mastery update failed: {e}")
        new_score = round(max(0.0, min(1.0, 0.5 + (target - 0.5) * 0.1)), 3)

    return new_score


def _update_concept_mastery_row(
    db,
    user_id: str,
    session_id: Optional[str],
    concept_id: str,
    concept_name: str,
    correct: bool,
    learning_event_id: str,
) -> float:
    """Legacy boolean path — maps to EMA classification. Requires learning_event_id."""
    classification = "correct" if correct else "incorrect"
    result = _update_concept_mastery_ema(
        db, user_id, session_id, concept_id, concept_name, classification,
        learning_event_id=learning_event_id,
    )
    return result if result is not None else 0.5


def _update_relation_mastery_row(
    db,
    user_id: str,
    session_id: Optional[str],
    from_concept_id: str,
    to_concept_id: str,
    correct: bool,
    learning_event_id: str,
) -> Optional[float]:
    """
    Pre-calibration heuristic for edge mastery between two concepts.

    HARD GATE: learning_event_id is required. Relation mastery is student-visible
    (Hub interleaved %, KnowledgeMap edge %) and must never move without a real
    learning_events row reference — same class of bug as fabricated concept mastery.
    """
    if not learning_event_id or not str(learning_event_id).strip():
        raise ValueError(
            "mastery update requires a valid learning_event_id "
            "(learning_events row must exist first)"
        )

    if not from_concept_id or not to_concept_id:
        return None
    delta = RELATION_DELTA_SUCCESS if correct else -RELATION_DELTA_FAILURE
    new_score = 0.5
    try:
        q = (
            db.table("relation_mastery")
            .select("*")
            .eq("user_id", user_id)
            .eq("from_concept_id", from_concept_id)
            .eq("to_concept_id", to_concept_id)
        )
        if session_id:
            q = q.eq("session_id", session_id)
        existing = q.limit(1).execute()
        if existing.data:
            old = float(existing.data[0].get("mastery") or 0.5)
            new_score = round(max(0.0, min(1.0, old + delta)), 2)
            db.table("relation_mastery").update({
                "mastery": new_score,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }).eq("id", existing.data[0]["id"]).execute()
        else:
            new_score = round(max(0.0, min(1.0, 0.5 + delta)), 2)
            db.table("relation_mastery").insert({
                "user_id": user_id,
                "session_id": session_id,
                "from_concept_id": from_concept_id,
                "to_concept_id": to_concept_id,
                "mastery": new_score,
            }).execute()
    except Exception as e:
        print(f"[learning] relation mastery update failed: {e}")
    return new_score


def record_interpreted_learning_event(db, payload: dict) -> dict:
    """
    Unified pipeline: interpreted turn → learning_events row → EMA mastery update.
    """
    pipeline_t0 = time.perf_counter()
    user_id = payload["user_id"]
    session_id = payload.get("session_id")
    concept_id = payload.get("concept_id")
    concept_name = payload.get("concept_name") or concept_id or "general"
    classification = payload.get("classification") or "not_applicable"
    tutor_mode = payload.get("tutor_mode") or payload.get("activity_type") or "explication"
    course_id = payload.get("course_id")
    subject_label = payload.get("subject_label") or payload.get("course")
    graph_source = payload.get("graph_source")
    correct = payload.get("correct")
    if correct is None:
        correct = _classification_to_correct(classification)

    activity_type = payload.get("activity_type") or tutor_mode

    turn_id = payload.get("turn_id")

    event_row = {
        "user_id": user_id,
        "session_id": session_id,
        "course_id": course_id,
        "concept_id": concept_id,
        "concept_name": concept_name if concept_id else None,
        "target_type": "concept" if concept_id else None,
        "target_id": concept_id,
        "activity_type": activity_type,
        "tutor_mode": tutor_mode,
        "classification": classification,
        "graph_source": graph_source,
        "correct": correct,
        "misconception": payload.get("misconception"),
        "hints_requested": payload.get("hints_requested") or 0,
        "self_reported_confidence": payload.get("student_expressed_confidence"),
        "seconds_since_last_touch": payload.get("seconds_since_last_touch"),
        "time_spent_sec": payload.get("time_spent_sec"),
        "turn_id": turn_id,
    }
    event_row = {k: v for k, v in event_row.items() if v is not None}

    t0 = time.perf_counter()
    event_id = _insert_learning_event_row(db, event_row)
    _log_learning_event_stage("insert_event", t0)

    if concept_id and payload.get("weakness_turn_signals"):
        t0 = time.perf_counter()
        persist_weakness_turn_signals(
            db,
            user_id=user_id,
            concept_id=concept_id,
            course_id=course_id,
            session_id=session_id,
            turn_id=turn_id,
            event_id=event_id,
            signals=payload["weakness_turn_signals"],
        )
        _log_learning_event_stage("weakness_turn_signals", t0)

    new_mastery = None
    if concept_id and classification != "not_applicable" and event_id:
        t0 = time.perf_counter()
        new_mastery = _update_concept_mastery_ema(
            db, user_id, session_id, concept_id, concept_name,
            classification, learning_event_id=event_id, course_id=course_id,
        )
        _log_learning_event_stage("mastery_ema", t0)

    weakness_result = None
    if concept_id:
        t0 = time.perf_counter()
        weakness_result = update_concept_weakness_evidence(
            db, user_id, concept_id, course_id=course_id,
        )
        _log_learning_event_stage("weakness_evidence", t0)

    scheduled_review = None
    if concept_id and classification != "not_applicable" and new_mastery is not None:
        t0 = time.perf_counter()
        success = classification in ("correct", "partially_correct")
        if not success or new_mastery < MASTERY_THRESHOLD:
            scheduled_review = _schedule_review(
                db, user_id, concept_id, concept_name, session_id, success,
            )
        elif success:
            scheduled_review = _schedule_review(
                db, user_id, concept_id, concept_name, session_id, True,
            )
        _log_learning_event_stage("scheduled_review", t0)

    if (
        concept_id
        and classification != "not_applicable"
        and event_id
        and activity_type in ("verification", "quiz", "recall", "mini_check", "mini_check_completed", "rappel_libre")
    ):
        score_val = 1.0 if classification in ("correct", "partially_correct") else 0.0
        if classification == "partially_correct":
            score_val = 0.65
        source_id = _find_source_episode_id(db, user_id, concept_id, before=event_row.get("occurred_at"))
        delay_days = 0
        if source_id:
            try:
                src = db.table("learning_events").select("created_at, occurred_at").eq("id", source_id).limit(1).execute()
                if src.data:
                    src_ts = src.data[0].get("occurred_at") or src.data[0].get("created_at")
                    evt_ts = event_row.get("occurred_at") or datetime.now(timezone.utc).isoformat()
                    d0 = date.fromisoformat(str(src_ts)[:10])
                    d1 = date.fromisoformat(str(evt_ts)[:10])
                    delay_days = max(0, (d1 - d0).days)
            except Exception:
                pass
        if delay_days >= RETENTION_INTERVALS_DAYS[0]:
            write_retention_snapshot(
                db,
                user_id=user_id,
                target_id=concept_id,
                score=score_val,
                source_episode_id=source_id,
                delay_days=delay_days,
                assistance=event_row.get("guidance_level") or event_row.get("hints_requested"),
            )

    relation_mastery = None
    from_id = payload.get("from_concept_id")
    to_id = payload.get("to_concept_id")
    if event_id and (
        (concept_id and payload.get("activity_type") == "interleaved") or (from_id and to_id)
    ):
        t0 = time.perf_counter()
        relation_mastery = _update_relation_mastery_row(
            db, user_id, session_id,
            from_id or concept_id, to_id or concept_id,
            classification in ("correct", "partially_correct"),
            learning_event_id=event_id,
        )
        _log_learning_event_stage("relation_mastery", t0)

    _log_learning_event_stage("pipeline_total", pipeline_t0)

    return {
        "ok": True,
        "concept_id": concept_id,
        "concept_name": concept_name,
        "classification": classification,
        "new_mastery": new_mastery,
        "new_mastery_pct": round(new_mastery * 100) if new_mastery is not None else None,
        "scheduled_review": scheduled_review,
        "graph_source": graph_source,
        "relation_mastery": relation_mastery,
        "turn_id": turn_id,
        "event_id": event_id,
        "weakness": weakness_result,
    }


def record_learning_event(db, payload: dict) -> dict:
    """Legacy entry — delegates to interpreted pipeline when classification present."""
    if payload.get("classification"):
        return record_interpreted_learning_event(db, payload)

    user_id = payload["user_id"]
    concept_id = payload.get("concept_id") or payload.get("concept_name") or "general"
    concept_name = payload.get("concept_name") or concept_id
    correct = bool(payload.get("correct"))
    session_id = payload.get("session_id")

    return record_interpreted_learning_event(db, {
        **payload,
        "user_id": user_id,
        "concept_id": concept_id if concept_id != "general" else None,
        "concept_name": concept_name,
        "classification": "correct" if correct else "incorrect",
        "tutor_mode": payload.get("activity_type") or "mini_check",
        "activity_type": payload.get("activity_type", "mini_check"),
    })


def fetch_scheduled_reviews(db, user_id: str, limit: int = 90, lang: str = "fr") -> list[dict]:
    try:
        res = (
            db.table("scheduled_reviews")
            .select("*")
            .eq("user_id", user_id)
            .order("scheduled_for")
            .limit(limit)
            .execute()
        )
        rows = res.data or []
    except Exception:
        return []

    from concept_labels import enrich_rows_with_graph_labels

    return enrich_rows_with_graph_labels(db, rows, lang, name_keys=("concept_name",))


def search_student_catalog(db, user_id: str, query: str, limit: int = 20) -> dict:
    """
    Search courses (library subjects/docs) and concepts (concept_mastery).
    Reuses existing tables — no separate search index.
    """
    q = (query or "").strip().lower()
    results: list[dict] = []
    if not q:
        return {"results": [], "query": query or ""}

    # Courses / documents from library
    try:
        from db_library import lib_get_indexed_documents
        docs = lib_get_indexed_documents() or []
    except Exception:
        docs = []
    seen_subjects: set[str] = set()
    for doc in docs:
        subject = (doc.get("subject") or "").strip()
        title = (doc.get("display_name") or doc.get("filename") or "").strip()
        hay = f"{subject} {title} {doc.get('description') or ''}".lower()
        if q not in hay:
            continue
        if subject and subject.lower() not in seen_subjects and q in subject.lower():
            seen_subjects.add(subject.lower())
            results.append({
                "type": "course",
                "id": doc.get("course_id") or subject,
                "label": subject,
                "subtitle": title or None,
                "course_id": doc.get("course_id"),
            })
        if title:
            results.append({
                "type": "document",
                "id": doc.get("id"),
                "label": title,
                "subtitle": subject or None,
                "course_id": doc.get("course_id"),
                "document_id": doc.get("id"),
            })
        if len(results) >= limit:
            break

    # Concepts from mastery graph
    if len(results) < limit and db and user_id:
        session_ids = _user_session_ids(db, user_id)
        concepts = _fetch_concepts(db, user_id, session_ids)
        for c in concepts:
            name = (c.get("concept") or c.get("concept_name") or c.get("concept_id") or "").strip()
            cid = (c.get("concept_id") or name).strip()
            if not name:
                continue
            if q not in name.lower() and q not in cid.lower():
                continue
            results.append({
                "type": "concept",
                "id": cid,
                "label": name,
                "subtitle": c.get("course") or c.get("course_id"),
                "concept_id": cid,
                "mastery": _concept_score(c),
                "course_id": c.get("course_id"),
            })
            if len(results) >= limit:
                break

    return {"results": results[:limit], "query": query or ""}


def fetch_relation_mastery(db, user_id: str, session_id: Optional[str] = None) -> list[dict]:
    try:
        q = db.table("relation_mastery").select("*").eq("user_id", user_id)
        if session_id:
            q = q.eq("session_id", session_id)
        res = q.execute()
        return res.data or []
    except Exception:
        return []


def _similarity(a: str, b: str) -> float:
    a_set = set(a.lower().split())
    b_set = set(b.lower().split())
    if not a_set or not b_set:
        return 0.0
    return len(a_set & b_set) / max(len(a_set), len(b_set))


def fetch_student_flashcards(db, user_id: str, limit: int = 60) -> list[dict]:
    """Aggregate flashcard blocks saved for this user."""
    cards: list[dict] = []
    try:
        res = (
            db.table("document_blocks")
            .select("content")
            .eq("user_id", user_id)
            .eq("block_type", "flashcard")
            .execute()
        )
        for row in (res.data or []):
            content = row.get("content") or {}
            for card in content.get("cards") or []:
                cards.append(card)
                if len(cards) >= limit:
                    return cards
    except Exception as e:
        print(f"[learning] fetch_student_flashcards failed: {e}")
    return cards


def dedupe_flashcards(
    db,
    user_id: str,
    concept_id: str,
    new_cards: list[dict],
    threshold: float = 0.72,
) -> list[dict]:
    """Skip flashcards too similar to existing ones for the same user+concept."""
    existing_texts: list[str] = []
    try:
        res = (
            db.table("document_blocks")
            .select("content")
            .eq("user_id", user_id)
            .eq("block_type", "flashcard")
            .execute()
        )
        for row in (res.data or []):
            content = row.get("content") or {}
            for card in content.get("cards") or []:
                recto = card.get("recto") or card.get("front") or ""
                if recto:
                    existing_texts.append(recto)
    except Exception:
        pass

    kept = []
    for card in new_cards:
        recto = card.get("recto") or card.get("front") or ""
        if not recto:
            kept.append(card)
            continue
        if any(_similarity(recto, ex) >= threshold for ex in existing_texts):
            continue
        kept.append(card)
        existing_texts.append(recto)
    return kept
