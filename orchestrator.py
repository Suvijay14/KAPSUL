"""
Orchestrator v1 — rule-based next-action recommendations (Day 5).

Reads Graph 2 (concept_mastery) and Graph 4 (cognitive_load_log) plus recent
learning_events classifications. Does NOT read zpd_calibration or auto-switch modes.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from knowledge_graph_store import get_course_graph
from concept_labels import (
    fetch_course_concept_label_map,
    normalize_lang,
    resolve_concept_id_label,
    resolve_concept_label_from_row,
)
from learning_engine import (
    _concept_score,
    _fetch_concepts,
    _filter_concepts_for_course,
    _user_session_ids,
)

# ── Named thresholds (tune here) ─────────────────────────────────────────────

CONFUSION_MIN_COUNT = 2  # Min confused/incorrect events on one concept to trigger Rule A
CONFUSION_WINDOW_EVENTS = 10  # Look back at last M course-scoped learning events
HIGH_LOAD_ZONES = ("high_load", "overload")  # load_zone values that count as high confusion
MASTERY_LOW_FLOOR = 0.55  # Below this mastery score triggers Rule B
STALE_DAYS = 3  # Days since mastery update (or no recent events) for Rule B
CONTINUE_MASTERY_TARGET = 0.70  # Concepts below this are candidates for "next" in fallback
SOCRATIC_MODE_KEY = "socratique"  # STUDENT_MODE_PROMPTS / backend tutor mode registry

CONFUSION_CLASSIFICATIONS = frozenset({"confused", "incorrect"})


def _parse_ts(value: Any) -> Optional[datetime]:
    if not value:
        return None
    try:
        text = str(value).replace("Z", "+00:00")
        return datetime.fromisoformat(text)
    except Exception:
        return None


def _days_since(value: Any) -> Optional[float]:
    ts = _parse_ts(value)
    if not ts:
        return None
    now = datetime.now(timezone.utc)
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return (now - ts).total_seconds() / 86400.0


def _fetch_course_events(db, user_id: str, course_id: str, limit: int) -> list[dict]:
    try:
        res = (
            db.table("learning_events")
            .select(
                "id,concept_id,classification,correct,course_id,created_at,session_id",
            )
            .eq("user_id", user_id)
            .eq("course_id", course_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return res.data or []
    except Exception:
        return []


def _fetch_recent_load_log(
    db,
    user_id: str,
    session_ids: list[str],
    session_id: Optional[str] = None,
) -> Optional[dict]:
    try:
        if session_id:
            res = (
                db.table("cognitive_load_log")
                .select("load_zone,total_load_score,session_id,created_at,concept_id")
                .eq("session_id", session_id)
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if res.data:
                return res.data[0]
        for col, val in (("student_id", user_id),):
            res = (
                db.table("cognitive_load_log")
                .select("load_zone,total_load_score,session_id,created_at,concept_id")
                .eq(col, val)
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if res.data:
                return res.data[0]
        if session_ids:
            res = (
                db.table("cognitive_load_log")
                .select("load_zone,total_load_score,session_id,created_at,concept_id")
                .in_("session_id", session_ids[:20])
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if res.data:
                return res.data[0]
    except Exception:
        pass
    return None


def _confusion_by_concept(events: list[dict]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for event in events:
        cid = (event.get("concept_id") or "").strip()
        if not cid:
            continue
        clf = (event.get("classification") or "").strip().lower()
        if clf not in CONFUSION_CLASSIFICATIONS:
            if clf == "" and event.get("correct") is False:
                clf = "incorrect"
            else:
                continue
        counts[cid] = counts.get(cid, 0) + 1
    return counts


def _mastery_lookup(concepts: list[dict]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for row in concepts:
        cid = (row.get("concept_id") or row.get("concept") or "").strip()
        if cid:
            out[cid] = row
    return out


def _concept_last_event_days(events: list[dict], concept_id: str) -> Optional[float]:
    for event in events:
        if (event.get("concept_id") or "").strip() == concept_id:
            return _days_since(event.get("created_at"))
    return None


def _pick_next_concept(
    course_concept_ids: list[str],
    mastery_by_id: dict[str, dict],
) -> Optional[str]:
    for cid in course_concept_ids:
        row = mastery_by_id.get(cid)
        if not row:
            return cid
        if _concept_score(row) < CONTINUE_MASTERY_TARGET:
            return cid
    return course_concept_ids[0] if course_concept_ids else None


def _has_any_state(
    course_concepts: list[dict],
    events: list[dict],
    load_row: Optional[dict],
) -> bool:
    return bool(course_concepts or events or load_row)


def get_orchestrator_recommendation(
    db,
    student_id: str,
    course_id: str,
    session_id: Optional[str] = None,
    lang: str = "fr",
) -> dict:
    """
    Pure rule-based recommendation for one student × course.
    Join key: user_id on learning_events; dual user_id/student_id on concept_mastery
    and cognitive_load_log (C.1 audit — same TEXT UUID in both columns).
    """
    user_id = (student_id or "").strip()
    course_id = (course_id or "").strip()
    if not db or not user_id or not course_id:
        return _no_data_response(reason="insufficient_data")

    session_ids = _user_session_ids(db, user_id)
    all_concepts = _fetch_concepts(db, user_id, session_ids)
    course_concepts = _filter_concepts_for_course(all_concepts, course_id)
    mastery_by_id = _mastery_lookup(course_concepts)

    events = _fetch_course_events(db, user_id, course_id, CONFUSION_WINDOW_EVENTS)
    load_row = _fetch_recent_load_log(db, user_id, session_ids, session_id=session_id)

    if not _has_any_state(course_concepts, events, load_row):
        return _no_data_response(reason="insufficient_data")

    course_graph = get_course_graph(db, course_id)
    course_concept_ids = [n.id for n in (course_graph.concepts or [])]
    label_map = fetch_course_concept_label_map(db, course_id)

    def _concept_display(concept_id: Optional[str], fallback: str = "") -> str:
        if not concept_id:
            return fallback
        for n in (course_graph.concepts or []):
            if n.id == concept_id:
                return resolve_concept_label_from_row(
                    {"label": n.label, "label_en": n.label_en},
                    lang,
                )
        return resolve_concept_id_label(concept_id, label_map, lang, fallback=fallback)

    # Rule A — confusion (higher precedence)
    confusion_counts = _confusion_by_concept(events)
    rule_a_concept = None
    rule_a_count = 0
    for cid, count in sorted(confusion_counts.items(), key=lambda x: (-x[1], x[0])):
        if count >= CONFUSION_MIN_COUNT:
            rule_a_concept = cid
            rule_a_count = count
            break

    load_zone = (load_row or {}).get("load_zone")
    load_is_high = load_zone in HIGH_LOAD_ZONES

    if rule_a_concept or load_is_high:
        concept_id = rule_a_concept or (load_row or {}).get("concept_id")
        return {
            "source": "computed",
            "recommendation": "suggest_socratic_mode",
            "concept_id": concept_id,
            "concept_label": _concept_display(concept_id),
            "reason": "high_confusion",
            "signals": {
                "confused_count": rule_a_count,
                "confusion_window_events": len(events),
                "load_zone": load_zone,
                "total_load_score": (load_row or {}).get("total_load_score"),
                "trigger": "learning_events" if rule_a_concept else "cognitive_load",
            },
            "suggested_mode": SOCRATIC_MODE_KEY,
        }

    # Rule B — low mastery, stale
    stale_candidates: list[tuple[float, str, dict]] = []
    for row in course_concepts:
        cid = (row.get("concept_id") or row.get("concept") or "").strip()
        if not cid:
            continue
        mastery = _concept_score(row)
        if mastery >= MASTERY_LOW_FLOOR:
            continue
        days_update = _days_since(row.get("updated_at") or row.get("last_seen"))
        days_event = _concept_last_event_days(events, cid)
        days_since_touch = days_update
        if days_event is not None:
            days_since_touch = min(
                d for d in (days_update, days_event) if d is not None
            ) if days_update is not None else days_event
        is_stale = days_since_touch is None or days_since_touch >= STALE_DAYS
        if is_stale:
            stale_candidates.append((
                mastery,
                cid,
                {
                    "mastery": round(mastery, 3),
                    "days_since_update": round(days_update, 2) if days_update is not None else None,
                    "days_since_last_event": round(days_event, 2) if days_event is not None else None,
                    "uncertainty": row.get("uncertainty"),
                },
            ))

    if stale_candidates:
        stale_candidates.sort(key=lambda x: (x[0], x[1]))
        _, best_cid, signals = stale_candidates[0]
        return {
            "source": "computed",
            "recommendation": "review_concept",
            "concept_id": best_cid,
            "concept_label": _concept_display(
                best_cid,
                (mastery_by_id.get(best_cid) or {}).get("concept")
                or (mastery_by_id.get(best_cid) or {}).get("concept_name")
                or best_cid,
            ),
            "reason": "low_mastery_stale",
            "signals": signals,
            "suggested_mode": None,
        }

    # Fallback — proactive session plan from next priority concept
    next_cid = _pick_next_concept(course_concept_ids, mastery_by_id)
    label = _concept_display(next_cid) if next_cid else None
    if next_cid and not label:
        row = mastery_by_id.get(next_cid) or {}
        label = row.get("concept") or row.get("concept_name") or next_cid
    display_label = label or ("cette notion" if normalize_lang(lang) == "fr" else "this concept")
    return {
        "source": "computed",
        "recommendation": "suggested_session_plan",
        "concept_id": next_cid,
        "concept_label": label,
        "reason": "no_plan_for_today",
        "signals": {
            "course_concept_count": len(course_concept_ids),
            "mastery_row_count": len(course_concepts),
            "recent_event_count": len(events),
            "plan_steps": [
                "explication",
                "entrainement",
                "decide_spaced_review",
            ],
        },
        "suggested_mode": "explication",
        "plan_text_fr": (
            f"Commence par une explication de « {display_label} », "
            "puis un court exercice, puis décide si ça mérite un créneau de répétition espacée."
            if next_cid else
            "Commence par une explication, puis un court exercice, "
            "puis décide si ça mérite un créneau de répétition espacée."
        ),
        "plan_text_en": (
            f"Start with an explanation of “{display_label}”, "
            "then a short exercise, then decide if this needs a spaced-repetition slot."
            if next_cid else
            "Start with an explanation, then a short exercise, "
            "then decide if this needs a spaced-repetition slot."
        ),
    }


def _no_data_response(reason: str = "insufficient_data") -> dict:
    return {
        "source": "no_data_yet",
        "recommendation": "no_recommendation",
        "concept_id": None,
        "reason": reason,
        "signals": {},
        "suggested_mode": None,
    }
