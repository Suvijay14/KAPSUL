"""Write analytics_explanations rows alongside teacher-consumable metrics."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Optional


def write_explanation(
    db,
    *,
    metric_type: str,
    target_id: Optional[str],
    user_id: Optional[str],
    conclusion_code: str,
    supporting_event_ids: list[str],
    contradicting_event_ids: list[str],
    metric_version: str,
    confidence: str,
    missing_data: list[str],
    next_review_days: int = 14,
) -> Optional[str]:
    if not db:
        return None
    row = {
        "metric_type": metric_type,
        "target_id": target_id,
        "user_id": user_id,
        "conclusion_code": conclusion_code,
        "supporting_event_ids": supporting_event_ids or [],
        "contradicting_event_ids": contradicting_event_ids or [],
        "metric_version": metric_version,
        "confidence": confidence,
        "missing_data": missing_data or [],
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "next_review_at": (datetime.now(timezone.utc) + timedelta(days=next_review_days)).isoformat(),
    }
    try:
        res = db.table("analytics_explanations").insert(row).execute()
        if res.data:
            return str(res.data[0].get("id") or "")
    except Exception as e:
        print(f"[analytics] write_explanation failed: {e}")
    return None


def confidence_from_obs_count(n: int) -> str:
    if n < 3:
        return "low"
    if n < 10:
        return "moderate"
    return "high"


def split_contradicting_events(scores: list[tuple[str, float]], threshold: float = 0.5) -> tuple[list[str], list[str]]:
    """Return (supporting_ids, contradicting_ids) from (event_id, score) pairs."""
    if not scores:
        return [], []
    passing = [eid for eid, s in scores if s >= threshold]
    failing = [eid for eid, s in scores if s < threshold]
    if not passing or not failing:
        return [eid for eid, _ in scores], []
    minority = failing if len(failing) < len(passing) else passing
    majority = passing if minority is failing else failing
    if len(minority) / len(scores) >= 0.40:
        return majority, minority
    return [eid for eid, _ in scores], []
