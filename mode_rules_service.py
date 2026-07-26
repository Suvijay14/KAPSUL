"""AI mode rules — storage, enforcement helpers, admin CRUD."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

RULE_MODE_TO_CHAT: dict[str, str] = {
    "explanation": "explication",
    "explication": "explication",
    "socratic": "socratique",
    "socratique": "socratique",
    "practice": "entrainement",
    "entrainement": "entrainement",
    "verification": "verification",
    "revision": "revision",
}

CHAT_TO_RULE_MODE: dict[str, str] = {
    v: k for k, v in RULE_MODE_TO_CHAT.items()
    if k in ("explanation", "socratic", "practice", "verification", "revision")
}

TEMPLATE_MODES: dict[str, dict] = {
    "exam": {"explanation": "disabled", "socratic": "disabled"},
    "autonomy": {"explanation": "limited", "quota": 3},
    "active_practice": {"revision": "disabled"},
    "pre_exam": {"socratic": "boosted", "revision": "boosted"},
    "socratic_boost": {"explanation": "limited", "quota": 2},
    "anti_dependency": {"explanation": "limited", "quota": 3},
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_ts(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None


def _rule_status(row: dict, now: Optional[datetime] = None) -> str:
    now = now or _now()
    if not row.get("is_active", True):
        return "expired"
    starts = _parse_ts(row.get("starts_at"))
    ends = _parse_ts(row.get("ends_at"))
    if starts and starts > now:
        return "scheduled"
    if ends and ends <= now:
        return "expired"
    return "active"


def _normalize_chat_mode(mode: str) -> str:
    raw = (mode or "").strip().lower()
    return RULE_MODE_TO_CHAT.get(raw, raw)


def _safe_select_rules(db) -> list[dict]:
    if not db:
        return []
    try:
        res = db.table("ai_mode_rules").select("*").order("created_at", desc=True).execute()
        return res.data or []
    except Exception:
        return []


def _count_mode_uses_today(db, user_id: str, chat_mode: str, course_id: Optional[str]) -> int:
    if not db or not user_id:
        return 0
    chat_mode = _normalize_chat_mode(chat_mode)
    now = _now()
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    try:
        res = (
            db.table("learning_events")
            .select("activity_type,tutor_mode,mode,course_id")
            .eq("user_id", user_id)
            .gte("created_at", day_start.isoformat())
            .limit(500)
            .execute()
        )
        count = 0
        for row in res.data or []:
            if course_id and (row.get("course_id") or "") != course_id:
                continue
            for key in ("activity_type", "tutor_mode", "mode"):
                raw = (row.get(key) or "").strip().lower()
                if RULE_MODE_TO_CHAT.get(raw) == chat_mode:
                    count += 1
                    break
        return count
    except Exception:
        return 0


def _merge_rule_constraints(rules: list[dict]) -> dict[str, Any]:
    blocked: set[str] = set()
    boosted: set[str] = set()
    limited: dict[str, dict] = {}

    for rule in rules:
        cm = rule.get("constrained_modes") or {}
        if not isinstance(cm, dict):
            continue
        for mode_key, state in cm.items():
            if mode_key == "quota":
                continue
            chat = _normalize_chat_mode(mode_key)
            rule_key = CHAT_TO_RULE_MODE.get(chat, mode_key)
            if state == "disabled":
                blocked.add(chat)
            elif state == "boosted":
                boosted.add(chat)
            elif state == "limited":
                quota = int(cm.get("quota") or 3)
                limited[chat] = {"quota": quota, "rule_type": rule.get("rule_type")}

    return {"blocked_modes": blocked, "boosted_modes": boosted, "limited_modes": limited}


def get_active_rules(db, user_id: str, course_id: Optional[str] = None) -> list[dict]:
    now = _now()
    rows = _safe_select_rules(db)
    active = []
    for row in rows:
        if _rule_status(row, now) != "active":
            continue
        rc = (row.get("course_id") or "").strip() or None
        if rc and course_id and rc != course_id:
            continue
        active.append(row)
    return active


def build_student_rules_payload(db, user_id: str, course_id: Optional[str] = None) -> dict[str, Any]:
    rules = get_active_rules(db, user_id, course_id)
    merged = _merge_rule_constraints(rules)
    blocked = list(merged["blocked_modes"])
    boosted = list(merged["boosted_modes"])
    limited_out: dict[str, dict] = {}

    for chat_mode, spec in merged["limited_modes"].items():
        used = _count_mode_uses_today(db, user_id, chat_mode, course_id)
        quota = spec["quota"]
        limited_out[CHAT_TO_RULE_MODE.get(chat_mode, chat_mode)] = {
            "quota": quota,
            "used_today": used,
            "remaining": max(0, quota - used),
        }
        if used >= quota:
            blocked.append(chat_mode)

    rule_items = []
    for r in rules:
        rule_items.append({
            "id": r.get("id"),
            "rule_type": r.get("rule_type"),
            "constrained_modes": r.get("constrained_modes"),
            "rationale": r.get("rationale"),
            "ends_at": r.get("ends_at"),
            "course_id": r.get("course_id"),
        })

    return {
        "rules": rule_items,
        "blocked_modes": list(set(blocked)),
        "limited_modes": limited_out,
        "boosted_modes": boosted,
    }


def check_mode_allowed(
    db,
    user_id: str,
    chat_mode: str,
    course_id: Optional[str] = None,
) -> Optional[dict[str, Any]]:
    chat_mode = _normalize_chat_mode(chat_mode)
    payload = build_student_rules_payload(db, user_id, course_id)
    blocked = {_normalize_chat_mode(m) for m in payload.get("blocked_modes") or []}

    if chat_mode not in blocked:
        limited = payload.get("limited_modes") or {}
        rule_key = CHAT_TO_RULE_MODE.get(chat_mode)
        if rule_key and rule_key in limited:
            spec = limited[rule_key]
            if spec.get("used_today", 0) >= spec.get("quota", 0):
                blocked.add(chat_mode)

    if chat_mode not in blocked:
        return None

    available = [
        m for m in ("explication", "socratique", "entrainement", "verification", "revision")
        if m not in blocked
    ]
    primary_rule = (payload.get("rules") or [{}])[0]
    return {
        "blocked": True,
        "message": "Mode temporarily unavailable",
        "reason": primary_rule.get("rationale") or f"{primary_rule.get('rule_type', 'rule')} active",
        "rule_type": primary_rule.get("rule_type"),
        "ends_at": primary_rule.get("ends_at"),
        "available_modes": available,
        "professor_note": primary_rule.get("rationale"),
    }


def mode_rules_list(db) -> dict[str, Any]:
    rows = _safe_select_rules(db)
    items = [{**row, "status": _rule_status(row)} for row in rows]
    return {"items": items, "total": len(items)}


def mode_rules_create(db, body: dict, created_by: Optional[str] = None) -> dict[str, Any]:
    rule_type = (body.get("rule_type") or "custom").strip()
    constrained = body.get("constrained_modes")
    if not constrained and rule_type in TEMPLATE_MODES:
        constrained = TEMPLATE_MODES[rule_type]
    if not constrained:
        constrained = {}

    row = {
        "created_by": created_by,
        "course_id": body.get("course_id") or None,
        "rule_type": rule_type,
        "constrained_modes": constrained,
        "rationale": body.get("rationale"),
        "starts_at": body.get("starts_at") or _now().isoformat(),
        "ends_at": body.get("ends_at"),
        "is_active": True,
    }
    if not db:
        return {"ok": True, "item": {**row, "id": "local", "status": "active"}}
    try:
        res = db.table("ai_mode_rules").insert(row).execute()
        item = (res.data or [{}])[0]
        item["status"] = _rule_status(item)
        return {"ok": True, "item": item}
    except Exception as exc:
        return {"ok": False, "error": str(exc), "item": {**row, "status": "active"}}


def mode_rules_update(db, rule_id: str, body: dict) -> dict[str, Any]:
    if not db:
        return {"ok": True, "item": body}
    allowed = {
        k: body[k] for k in (
            "course_id", "rule_type", "constrained_modes", "rationale",
            "starts_at", "ends_at", "is_active",
        ) if k in body
    }
    try:
        res = db.table("ai_mode_rules").update(allowed).eq("id", rule_id).execute()
        item = (res.data or [{}])[0]
        item["status"] = _rule_status(item)
        return {"ok": True, "item": item}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def mode_rules_deactivate(db, rule_id: str) -> dict[str, Any]:
    if not db:
        return {"ok": True}
    try:
        db.table("ai_mode_rules").update({"is_active": False}).eq("id", rule_id).execute()
        return {"ok": True}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}
