"""Analytics audit journal — teacher validation, profile reads, contestations."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional


def write_audit_log(
    db,
    actor_user_id: Optional[str],
    actor_role: Optional[str],
    action: str,
    subject_user_id: Optional[str] = None,
    object_type: Optional[str] = None,
    object_id: Optional[str] = None,
    rule_version: Optional[str] = None,
    detail: Optional[dict[str, Any]] = None,
) -> Optional[str]:
    """Append one row to analytics_audit_log; never raises."""
    if not db or not action:
        return None
    row = {
        "actor_user_id": actor_user_id,
        "actor_role": actor_role,
        "action": action,
        "subject_user_id": subject_user_id,
        "object_type": object_type,
        "object_id": object_id,
        "rule_version": rule_version,
        "detail": detail or {},
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        res = db.table("analytics_audit_log").insert(row).execute()
        if res.data:
            return str(res.data[0].get("id") or "")
    except Exception as e:
        print(f"[analytics_audit] write failed: {e}")
    return None
