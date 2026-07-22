"""Shared active-time helpers — Doc 2 §7.3 inter-event gap cap."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Iterable, Optional

ACTIVE_TIME_GAP_CAP_SEC = 120


def _parse_ts(value: Any) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value
    text = str(value).strip()
    if not text:
        return None
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None


def active_time_between(events: list[dict]) -> int:
    """
    Sum capped inter-event gaps (seconds) for chronologically sorted events.
    Each gap contributes min(delta, 120s).
    """
    if len(events) < 2:
        return 0
    sorted_events = sorted(
        events,
        key=lambda e: _parse_ts(e.get("occurred_at") or e.get("created_at")) or datetime.min,
    )
    total = 0
    prev_ts: Optional[datetime] = None
    for evt in sorted_events:
        ts = _parse_ts(evt.get("occurred_at") or evt.get("created_at"))
        if ts is None:
            continue
        if prev_ts is not None:
            gap = max(0, int((ts - prev_ts).total_seconds()))
            total += min(gap, ACTIVE_TIME_GAP_CAP_SEC)
        prev_ts = ts
    return total


def capped_gap_seconds(gap: Optional[int | float]) -> float:
    """Cap a single inter-event gap for cognitive load contributors."""
    if gap is None:
        return 0.0
    return float(min(max(0, int(gap)), ACTIVE_TIME_GAP_CAP_SEC))
