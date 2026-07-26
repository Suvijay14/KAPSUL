"""Admin analytics shell — business logic (real DB queries, honest empties)."""

from __future__ import annotations

import csv
import io
import re
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from auth import get_all_users_for_analytics
from data_retention import DELETION_JOBS_STATUS, RETENTION_POLICY
from teacher_analytics import get_cohort_competencies

ROOT = Path(__file__).resolve().parent
TECHNICAL_FILE = ROOT / "docs" / "ANALYTICS_TECHNICAL_FILE.md"

FUNNEL_LABELS = [
    "Cours importé",
    "Lecture",
    "Interaction IA",
    "Document créé",
    "Révision",
    "Évaluation réussie",
]

FRENCH_MODES = [
    "Explication",
    "Socratique",
    "Entraînement",
    "Vérification",
    "Révision",
]

ACTIVITY_TYPE_TO_MODE: dict[str, str] = {
    "explication": "Explication",
    "explanation": "Explication",
    "explain": "Explication",
    "socratique": "Socratique",
    "socratic": "Socratique",
    "entrainement": "Entraînement",
    "practice": "Entraînement",
    "verification": "Vérification",
    "check": "Vérification",
    "quiz": "Vérification",
    "flashcard": "Révision",
    "recall": "Révision",
    "revision": "Révision",
    "free_recall": "Révision",
}

REVISION_ACTIVITY_TYPES = frozenset(
    {"flashcard", "recall", "revision", "free_recall", "flashcard_reviewed", "free_recall_completed"},
)

LMS_INTEGRATIONS = [
    {"id": "ms", "name": "Microsoft Teams / SharePoint", "flow": "sec"},
    {"id": "g", "name": "Google Workspace", "flow": "zero"},
    {"id": "moodle", "name": "Moodle", "flow": "sec"},
    {"id": "bb", "name": "Blackboard", "flow": "sec"},
    {"id": "canvas", "name": "Canvas", "flow": "zero"},
    {"id": "notion", "name": "Notion", "flow": "zero"},
]

READONLY_ROLES = [
    {"id": "student", "label": "Étudiant", "permissions": []},
    {"id": "professor", "label": "Professeur", "permissions": []},
    {"id": "admin", "label": "Administrateur", "permissions": []},
]


def parse_period(period: Optional[str]) -> str:
    """Map French/English period labels to canonical keys; default week."""
    raw = (period or "").strip().lower()
    if not raw:
        return "week"
    mapping = {
        "today": "today",
        "jour": "today",
        "aujourd'hui": "today",
        "aujourdhui": "today",
        "week": "week",
        "semaine": "week",
        "this_week": "week",
        "month": "month",
        "mois": "month",
        "this_month": "month",
        "semester": "semester",
        "semestre": "semester",
        "all_semester": "semester",
    }
    return mapping.get(raw, "week")


def period_bounds(period_key: str) -> tuple[datetime, datetime]:
    """Return inclusive UTC bounds for the canonical period key."""
    now = datetime.now(timezone.utc)
    today = now.date()
    end = datetime.combine(today, datetime.max.time(), tzinfo=timezone.utc)

    if period_key == "today":
        start = datetime.combine(today, datetime.min.time(), tzinfo=timezone.utc)
        return start, end

    if period_key == "week":
        start_day = today - timedelta(days=today.weekday())
        start = datetime.combine(start_day, datetime.min.time(), tzinfo=timezone.utc)
        return start, end

    if period_key == "month":
        start_day = today.replace(day=1)
        start = datetime.combine(start_day, datetime.min.time(), tzinfo=timezone.utc)
        return start, end

    start_day = today - timedelta(days=180)
    start = datetime.combine(start_day, datetime.min.time(), tzinfo=timezone.utc)
    return start, end


def previous_period_bounds(period_key: str) -> tuple[datetime, datetime]:
    """Previous period of equal length immediately before the current window."""
    start, end = period_bounds(period_key)
    duration = end - start
    prev_end = start - timedelta(microseconds=1)
    prev_start = prev_end - duration
    return prev_start, prev_end


def _parse_ts(value: Any) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    text = str(value).strip()
    if not text:
        return None
    try:
        if text.endswith("Z"):
            text = text[:-1] + "+00:00"
        dt = datetime.fromisoformat(text)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _in_range(ts: Optional[datetime], start: datetime, end: datetime) -> bool:
    if ts is None:
        return False
    return start <= ts <= end


def _safe_select(db, table: str, columns: str = "*") -> list[dict]:
    if not db:
        return []
    try:
        res = db.table(table).select(columns).execute()
        return res.data or []
    except Exception as e:
        print(f"[analytics_admin] select {table} failed: {e}")
        return []


def _table_readable(db, table: str) -> bool:
    if not db:
        return False
    try:
        db.table(table).select("id").limit(1).execute()
        return True
    except Exception:
        return False


def _kpi_metric(
    value: Any,
    previous: Any,
    *,
    rate_delta_points: bool = False,
) -> dict[str, Any]:
    """Build {value, delta_vs_previous_period}; delta nullable when not computable."""
    delta: Optional[float] = None
    if value is not None and previous is not None:
        try:
            cur = float(value)
            prev = float(previous)
            if rate_delta_points:
                delta = round(cur - prev, 2)
            elif prev == 0:
                delta = None if cur == 0 else None
            else:
                delta = round((cur - prev) / prev * 100.0, 1)
        except (TypeError, ValueError):
            delta = None
    return {"value": value, "delta_vs_previous_period": delta}


def _resolve_mode(row: dict) -> Optional[str]:
    for key in ("activity_type", "tutor_mode", "mode"):
        raw = (row.get(key) or "").strip().lower()
        if not raw:
            continue
        mapped = ACTIVITY_TYPE_TO_MODE.get(raw)
        if mapped:
            return mapped
    event_type = (row.get("event_type") or "").strip().lower()
    if event_type in REVISION_ACTIVITY_TYPES:
        return "Révision"
    return None


def _course_names(db) -> dict[str, str]:
    names: dict[str, str] = {}
    for row in _safe_select(db, "library_documents", "course_id,display_name,subject"):
        cid = (row.get("course_id") or "").strip()
        if not cid:
            continue
        label = (
            (row.get("display_name") or "").strip()
            or (row.get("subject") or "").strip()
            or cid
        )
        names.setdefault(cid, label)
    return names


def list_classes(db) -> dict[str, Any]:
    course_ids: set[str] = set()
    for row in _safe_select(db, "learning_events", "course_id"):
        cid = (row.get("course_id") or "").strip()
        if cid:
            course_ids.add(cid)
    for row in _safe_select(db, "library_documents", "course_id,subject"):
        cid = (row.get("course_id") or row.get("subject") or "").strip()
        if cid:
            course_ids.add(cid)

    names = _course_names(db)
    items = [{"id": cid, "name": names.get(cid, cid)} for cid in sorted(course_ids)]
    return {"items": items, "total": len(items)}


def list_groups(_db) -> dict[str, Any]:
    return {"items": [], "total": 0}


def notifications_count(_db) -> dict[str, int]:
    return {"count": 0}


def admin_kpis(db, period: Optional[str]) -> dict[str, Any]:
    period_key = parse_period(period)
    start, end = period_bounds(period_key)
    prev_start, prev_end = previous_period_bounds(period_key)

    students = _safe_select(db, "kapsul_users", "id,role,created_at")
    student_ids = {
        str(r["id"]) for r in students
        if (r.get("role") or "student") == "student" and r.get("id")
    }
    total_students = len(student_ids)

    events = _safe_select(
        db,
        "learning_events",
        "user_id,created_at,occurred_at,activity_type,tutor_mode,event_type,classification,correct,course_id",
    )
    docs = _safe_select(db, "library_documents", "id,created_at,course_id,status")

    def active_users(bounds: tuple[datetime, datetime]) -> int:
        lo, hi = bounds
        active: set[str] = set()
        for row in events:
            uid = str(row.get("user_id") or "")
            if uid not in student_ids:
                continue
            if _in_range(_parse_ts(row.get("occurred_at") or row.get("created_at")), lo, hi):
                active.add(uid)
        return len(active)

    def engagement(bounds: tuple[datetime, datetime]) -> Optional[float]:
        active = active_users(bounds)
        if total_students == 0:
            return None
        return round(active / total_students, 4)

    def ai_interactions(bounds: tuple[datetime, datetime]) -> int:
        lo, hi = bounds
        count = 0
        for row in events:
            if not _in_range(_parse_ts(row.get("occurred_at") or row.get("created_at")), lo, hi):
                continue
            count += 1
        return count

    def docs_created(bounds: tuple[datetime, datetime]) -> int:
        lo, hi = bounds
        count = 0
        for row in docs:
            if _in_range(_parse_ts(row.get("created_at")), lo, hi):
                count += 1
        return count

    def avg_progression(bounds: tuple[datetime, datetime]) -> Optional[float]:
        lo, hi = bounds
        mastery_rows = _safe_select(db, "concept_mastery", "user_id,mastery_score,updated_at,created_at")
        scores: list[float] = []
        for row in mastery_rows:
            uid = str(row.get("user_id") or "")
            if uid not in student_ids:
                continue
            ts = _parse_ts(row.get("updated_at") or row.get("created_at"))
            if not _in_range(ts, lo, hi):
                continue
            if row.get("mastery_score") is not None:
                scores.append(float(row["mastery_score"]))
        if not scores:
            return None
        return round(sum(scores) / len(scores), 4)

    cur_bounds = (start, end)
    prev_bounds = (prev_start, prev_end)

    return {
        "period": period_key,
        "active_users": _kpi_metric(active_users(cur_bounds), active_users(prev_bounds)),
        "engagement_rate": _kpi_metric(
            engagement(cur_bounds),
            engagement(prev_bounds),
            rate_delta_points=True,
        ),
        "avg_progression": _kpi_metric(
            avg_progression(cur_bounds),
            avg_progression(prev_bounds),
            rate_delta_points=True,
        ),
        "students_needing_support": _kpi_metric(None, None),
        "ai_interactions": _kpi_metric(ai_interactions(cur_bounds), ai_interactions(prev_bounds)),
        "docs_created": _kpi_metric(docs_created(cur_bounds), docs_created(prev_bounds)),
    }


def activity_series(db, period: Optional[str]) -> dict[str, Any]:
    period_key = parse_period(period)
    start, end = period_bounds(period_key)

    events = _safe_select(
        db,
        "learning_events",
        "user_id,created_at,occurred_at,activity_type,tutor_mode,event_type",
    )
    docs = _safe_select(db, "library_documents", "created_at")
    sessions = _safe_select(db, "student_sessions", "user_id,created_at,updated_at")

    day_count = max(1, (end.date() - start.date()).days + 1)
    buckets: dict[date, dict[str, int]] = {}
    for i in range(day_count):
        d = start.date() + timedelta(days=i)
        buckets[d] = {"ia": 0, "connexions": 0, "revisions": 0, "documents": 0}

    conn_users: dict[date, set[str]] = defaultdict(set)

    for row in events:
        ts = _parse_ts(row.get("occurred_at") or row.get("created_at"))
        if not _in_range(ts, start, end) or ts is None:
            continue
        day = ts.date()
        if day not in buckets:
            continue
        buckets[day]["ia"] += 1
        uid = str(row.get("user_id") or "")
        if uid:
            conn_users[day].add(uid)
        mode = _resolve_mode(row)
        activity = (row.get("activity_type") or row.get("tutor_mode") or "").strip().lower()
        event_type = (row.get("event_type") or "").strip().lower()
        if mode == "Révision" or activity in REVISION_ACTIVITY_TYPES or event_type in REVISION_ACTIVITY_TYPES:
            buckets[day]["revisions"] += 1

    for row in docs:
        ts = _parse_ts(row.get("created_at"))
        if not _in_range(ts, start, end) or ts is None:
            continue
        day = ts.date()
        if day in buckets:
            buckets[day]["documents"] += 1

    for row in sessions:
        ts = _parse_ts(row.get("updated_at") or row.get("created_at"))
        if not _in_range(ts, start, end) or ts is None:
            continue
        day = ts.date()
        uid = str(row.get("user_id") or "")
        if day in buckets and uid:
            conn_users[day].add(uid)

    series = []
    for day in sorted(buckets):
        buckets[day]["connexions"] = len(conn_users.get(day, set()))
        series.append({"date": day.isoformat(), **buckets[day]})

    if not any(row["ia"] or row["connexions"] or row["revisions"] or row["documents"] for row in series):
        return {"period": period_key, "series": []}

    return {"period": period_key, "series": series}


def agent_distribution(db, period: Optional[str]) -> dict[str, Any]:
    period_key = parse_period(period)
    start, end = period_bounds(period_key)
    events = _safe_select(
        db,
        "learning_events",
        "created_at,occurred_at,activity_type,tutor_mode,event_type",
    )

    counts: dict[str, int] = {mode: 0 for mode in FRENCH_MODES}
    total = 0
    for row in events:
        ts = _parse_ts(row.get("occurred_at") or row.get("created_at"))
        if not _in_range(ts, start, end):
            continue
        mode = _resolve_mode(row)
        if not mode:
            continue
        counts[mode] += 1
        total += 1

    segments = []
    for mode in FRENCH_MODES:
        count = counts[mode]
        pct = round(count / total * 100.0, 1) if total else 0.0
        segments.append({"mode": mode, "count": count, "pct": pct})

    return {"period": period_key, "segments": segments, "total": total}


def learning_funnel(db, period: Optional[str]) -> dict[str, Any]:
    period_key = parse_period(period)
    start, end = period_bounds(period_key)

    students = _safe_select(db, "kapsul_users", "id,role")
    student_ids = {
        str(r["id"]) for r in students
        if (r.get("role") or "student") == "student" and r.get("id")
    }

    docs = _safe_select(db, "library_documents", "course_id,created_at,status")
    events = _safe_select(
        db,
        "learning_events",
        "user_id,created_at,occurred_at,activity_type,tutor_mode,event_type,classification,correct,score",
    )
    sessions = _safe_select(db, "student_sessions", "user_id,created_at,updated_at,document_ids")

    courses_in_period: set[str] = set()
    for row in docs:
        ts = _parse_ts(row.get("created_at"))
        if not _in_range(ts, start, end):
            continue
        cid = (row.get("course_id") or "").strip()
        if cid:
            courses_in_period.add(cid)

    readers: set[str] = set()
    for row in sessions:
        uid = str(row.get("user_id") or "")
        if uid not in student_ids:
            continue
        ts = _parse_ts(row.get("updated_at") or row.get("created_at"))
        if not _in_range(ts, start, end):
            continue
        doc_ids = row.get("document_ids") or []
        if doc_ids:
            readers.add(uid)

    ia_users: set[str] = set()
    revision_users: set[str] = set()
    eval_users: set[str] = set()
    doc_users: set[str] = set()

    for row in events:
        uid = str(row.get("user_id") or "")
        if uid not in student_ids:
            continue
        ts = _parse_ts(row.get("occurred_at") or row.get("created_at"))
        if not _in_range(ts, start, end):
            continue
        ia_users.add(uid)
        mode = _resolve_mode(row)
        activity = (row.get("activity_type") or row.get("tutor_mode") or "").strip().lower()
        if mode == "Révision" or activity in REVISION_ACTIVITY_TYPES:
            revision_users.add(uid)
        if _event_is_successful_eval(row):
            eval_users.add(uid)

    for row in sessions:
        uid = str(row.get("user_id") or "")
        if uid not in student_ids:
            continue
        ts = _parse_ts(row.get("updated_at") or row.get("created_at"))
        if not _in_range(ts, start, end):
            continue
        if row.get("document_ids"):
            doc_users.add(uid)

    raw_counts = [
        len(courses_in_period),
        len(readers),
        len(ia_users),
        len(doc_users),
        len(revision_users),
        len(eval_users),
    ]

    base = raw_counts[0] if raw_counts[0] > 0 else max(raw_counts) or 0
    steps = []
    prev_count: Optional[int] = None
    for label, count in zip(FUNNEL_LABELS, raw_counts):
        pct = round(count / base * 100.0, 1) if base else 0.0
        attrition: Optional[float] = None
        if prev_count is not None and prev_count > 0:
            attrition = round((prev_count - count) / prev_count * 100.0, 1)
        steps.append(
            {
                "label": label,
                "count": count,
                "pct": pct,
                "attrition_pct": attrition,
            },
        )
        prev_count = count

    return {"period": period_key, "steps": steps}


def _event_is_successful_eval(row: dict) -> bool:
    classification = (row.get("classification") or "").strip().lower()
    if classification in ("correct", "partially_correct"):
        return True
    if row.get("correct") is True:
        return True
    if row.get("score") is not None:
        try:
            return float(row["score"]) >= 0.6
        except (TypeError, ValueError):
            return False
    if row.get("correct") is False:
        return False
    if classification in ("incorrect", "confused"):
        return False
    return False


def agent_usage_per_course(db, period: Optional[str]) -> dict[str, Any]:
    period_key = parse_period(period)
    start, end = period_bounds(period_key)
    events = _safe_select(
        db,
        "learning_events",
        "course_id,created_at,occurred_at,activity_type,tutor_mode,event_type",
    )
    names = _course_names(db)

    per_course: dict[str, dict[str, int]] = defaultdict(lambda: {m: 0 for m in FRENCH_MODES})
    for row in events:
        ts = _parse_ts(row.get("occurred_at") or row.get("created_at"))
        if not _in_range(ts, start, end):
            continue
        cid = (row.get("course_id") or "").strip()
        if not cid:
            continue
        mode = _resolve_mode(row)
        if not mode:
            continue
        per_course[cid][mode] += 1

    courses = []
    for cid in sorted(per_course):
        mode_counts = per_course[cid]
        total = sum(mode_counts.values())
        segments = []
        for mode in FRENCH_MODES:
            count = mode_counts[mode]
            pct = round(count / total * 100.0, 1) if total else 0.0
            segments.append({"mode": mode, "pct": pct})
        courses.append({
            "course_id": cid,
            "name": names.get(cid, cid),
            "segments": segments,
            "total": total,
        })

    return {"period": period_key, "courses": courses}


def list_alerts(_db) -> dict[str, Any]:
    return {"items": [], "total": 0}


_PROGRESSION_COHORTE_COLUMNS = [
    "id",
    "email",
    "full_name",
    "institution",
    "status",
    "created_at",
    "last_activity_at",
    "session_count",
]

_PROGRESSION_COHORTE_HEADERS: dict[str, dict[str, str]] = {
    "fr": {
        "id": "Identifiant",
        "email": "Email",
        "full_name": "Nom complet",
        "institution": "Institution",
        "status": "Statut",
        "created_at": "Date de création",
        "last_activity_at": "Dernière activité",
        "session_count": "Nombre de sessions",
    },
    "en": {
        "id": "ID",
        "email": "Email",
        "full_name": "Full name",
        "institution": "Institution",
        "status": "Status",
        "created_at": "Created at",
        "last_activity_at": "Last activity",
        "session_count": "Session count",
    },
}


def export_report(report_type: Optional[str], lang: Optional[str] = None) -> tuple[Optional[str], Optional[str], Optional[str]]:
    """Return (csv_text, filename, error_detail). error_detail set → caller returns 501."""
    if (report_type or "").strip().lower() != "progression_cohorte":
        return None, None, f"Unsupported export type: {report_type or ''}"

    lang_key = "en" if (lang or "").strip().lower() == "en" else "fr"
    header_labels = _PROGRESSION_COHORTE_HEADERS[lang_key]

    students = get_all_users_for_analytics(role_filter="student")
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([header_labels[col] for col in _PROGRESSION_COHORTE_COLUMNS])
    for row in students:
        writer.writerow(
            [
                row.get("id", ""),
                row.get("email", ""),
                row.get("full_name", ""),
                row.get("institution", ""),
                row.get("status", ""),
                row.get("created_at", ""),
                row.get("last_activity_at", ""),
                row.get("session_count", 0),
            ],
        )
    return output.getvalue(), "progression_cohorte.csv", None


def users_kpis(db) -> dict[str, Any]:
    students = _safe_select(
        db,
        "kapsul_users",
        "id,role,created_at,last_login_at,status",
    )
    student_rows = [r for r in students if (r.get("role") or "student") == "student"]
    total = len(student_rows)

    now = datetime.now(timezone.utc)
    week_start = now - timedelta(days=7)
    month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)

    events = _safe_select(db, "learning_events", "user_id,created_at,occurred_at")
    last_activity: dict[str, datetime] = {}
    for row in events:
        uid = str(row.get("user_id") or "")
        ts = _parse_ts(row.get("occurred_at") or row.get("created_at"))
        if not uid or ts is None:
            continue
        if uid not in last_activity or ts > last_activity[uid]:
            last_activity[uid] = ts

    active_week = 0
    new_month = 0
    for row in student_rows:
        uid = str(row.get("id") or "")
        ts = last_activity.get(uid) or _parse_ts(row.get("last_login_at"))
        if ts and ts >= week_start:
            active_week += 1
        created = _parse_ts(row.get("created_at"))
        if created and created >= month_start:
            new_month += 1

    return {
        "total": total,
        "active_this_week": active_week,
        "needing_support": None,
        "new_this_month": new_month,
    }


def progression(db, class_id: Optional[str]) -> dict[str, Any]:
    if not db:
        return {"class_id": class_id, "competencies": [], "rule_version": None}
    if not (class_id or "").strip():
        return {"class_id": None, "competencies": [], "rule_version": None}
    return get_cohort_competencies(db, class_id.strip())


def revisions(db) -> dict[str, Any]:
    if not db or not _table_readable(db, "scheduled_reviews"):
        return {"items": []}

    rows = _safe_select(
        db,
        "scheduled_reviews",
        "id,user_id,concept_id,scheduled_for,completed_at,status,source",
    )
    if not rows:
        return {"items": []}

    by_status: dict[str, int] = defaultdict(int)
    for row in rows:
        status = (row.get("status") or "pending").strip().lower()
        by_status[status] += 1

    items = [{"status": status, "count": count} for status, count in sorted(by_status.items())]
    return {"items": items, "total_reviews": len(rows)}


def evaluations(_db) -> dict[str, Any]:
    return {"items": []}


def ai_activity(db, class_id: Optional[str]) -> dict[str, Any]:
    period_key = "week"
    start, end = period_bounds(period_key)
    events = _safe_select(
        db,
        "learning_events",
        "user_id,course_id,created_at,occurred_at,activity_type,tutor_mode,event_type,classification,correct",
    )

    filtered = []
    course_filter = (class_id or "").strip()
    for row in events:
        if course_filter and (row.get("course_id") or "").strip() != course_filter:
            continue
        ts = _parse_ts(row.get("occurred_at") or row.get("created_at"))
        if not _in_range(ts, start, end):
            continue
        filtered.append(row)

    by_mode: dict[str, int] = defaultdict(int)
    users: set[str] = set()
    for row in filtered:
        users.add(str(row.get("user_id") or ""))
        mode = _resolve_mode(row) or "Autre"
        by_mode[mode] += 1

    items = [{"mode": mode, "count": count} for mode, count in sorted(by_mode.items())]
    return {
        "class_id": course_filter or None,
        "period": period_key,
        "total_events": len(filtered),
        "active_users": len([u for u in users if u]),
        "items": items,
    }


def mode_rules_list(_db) -> dict[str, Any]:
    from mode_rules_service import mode_rules_list as _list
    return _list(_db)


def mode_rules_create(body: dict, db=None, created_by=None) -> dict[str, Any]:
    from mode_rules_service import mode_rules_create as _create
    return _create(db, body, created_by=created_by)


def supports_list(_db) -> dict[str, Any]:
    return {"items": []}


def roles_catalog() -> dict[str, Any]:
    return {"roles": READONLY_ROLES}


def integrations_status(db) -> dict[str, Any]:
    blocked = 0
    if db:
        try:
            res = db.table("sessions").select("blocked_count").execute()
            blocked = sum(s.get("blocked_count", 0) or 0 for s in (res.data or []))
        except Exception:
            pass

    privacy = {"active": True, "blocked_requests": blocked, "status": "operational"}
    tiles = [
        {
            **tile,
            "status": "unknown",
            "enabled": None,
        }
        for tile in LMS_INTEGRATIONS
    ]
    return {"privacy": privacy, "integrations": tiles}


def retention_params() -> dict[str, Any]:
    return {
        "retention_policy": RETENTION_POLICY,
        "deletion_jobs_status": DELETION_JOBS_STATUS,
    }


def parse_technical_file() -> dict[str, Any]:
    path = TECHNICAL_FILE
    if not path.is_file():
        return {"title": "Kapsul Analytics — Technical File", "sections": [], "retention": retention_params()}

    text = path.read_text(encoding="utf-8")
    lines = text.splitlines()

    title = "Kapsul Analytics — Technical File"
    metadata: dict[str, str] = {}
    sections: list[dict[str, Any]] = []
    current: Optional[dict[str, Any]] = None

    meta_re = re.compile(r"^\*\*(.+?):\*\*\s*(.+)$")
    bullet_re = re.compile(r"^-\s+(.+)$")

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("# "):
            title = stripped[2:].strip()
            continue
        if stripped == "---":
            if current:
                sections.append(current)
                current = None
            continue
        meta_match = meta_re.match(stripped)
        if meta_match and not current:
            metadata[meta_match.group(1).strip().lower()] = meta_match.group(2).strip()
            continue
        if stripped.startswith("## "):
            if current:
                sections.append(current)
            current = {"id": _slug(stripped[3:].strip()), "title": stripped[3:].strip(), "items": []}
            continue
        if current is not None:
            bullet_match = bullet_re.match(stripped)
            if bullet_match:
                current["items"].append(bullet_match.group(1).strip())

    if current:
        sections.append(current)

    return {
        "title": title,
        "metadata": metadata,
        "sections": sections,
        "retention": retention_params(),
    }


def _slug(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "section"
