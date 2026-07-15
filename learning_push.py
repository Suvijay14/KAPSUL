"""
In-process pub/sub for learning-state UI updates.

Push ONLY after a learning_events row is written. Mastery (and relation_mastery)
only move behind that gate — so the push is a hint that the DB changed, not a
payload of new scores. Clients must refetch learning-state on receipt / reconnect.
"""
from __future__ import annotations

import logging
import queue
import threading
from typing import Any, Optional

logger = logging.getLogger(__name__)

# Hint payload shape (no mastery numbers — DB is source of truth).
EVENT_TYPE = "learning_event_written"


class LearningPushHub:
    """
    Thread-safe fan-out to per-user subscriber queues.
    Used by the SSE learning-updates stream and by unit tests.
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._subs: dict[str, list[queue.Queue]] = {}
        self._publish_count = 0  # process-wide; tests assert exact counts

    @property
    def publish_count(self) -> int:
        return self._publish_count

    def reset_for_tests(self) -> None:
        with self._lock:
            self._subs.clear()
            self._publish_count = 0

    def subscribe(self, user_id: str) -> queue.Queue:
        uid = str(user_id or "").strip()
        q: queue.Queue = queue.Queue(maxsize=64)
        if not uid:
            return q
        with self._lock:
            self._subs.setdefault(uid, []).append(q)
        return q

    def unsubscribe(self, user_id: str, q: queue.Queue) -> None:
        uid = str(user_id or "").strip()
        if not uid:
            return
        with self._lock:
            subs = self._subs.get(uid) or []
            self._subs[uid] = [s for s in subs if s is not q]
            if not self._subs[uid]:
                self._subs.pop(uid, None)

    def publish_learning_event_written(
        self,
        user_id: str,
        *,
        event_id: Optional[str] = None,
        source: str = "learning_events",
    ) -> dict[str, Any]:
        """
        Broadcast one hint after a successful learning_events insert.
        Returns the payload (also useful for tests). Does not include mastery scores.
        """
        uid = str(user_id or "").strip()
        payload = {
            "type": EVENT_TYPE,
            "user_id": uid,
            "event_id": event_id,
            "source": source,
        }
        if not uid:
            return payload
        with self._lock:
            self._publish_count += 1
            subscribers = list(self._subs.get(uid) or [])
        for q in subscribers:
            try:
                q.put_nowait(payload)
            except queue.Full:
                logger.warning(
                    "[learning_push] drop update for user=%s — subscriber queue full",
                    uid,
                )
        return payload


# Process-wide singleton — chat workers and SSE share this.
learning_push = LearningPushHub()


def notify_learning_event_written(
    user_id: str,
    *,
    event_id: Optional[str] = None,
    source: str = "learning_events",
) -> dict[str, Any]:
    """Module-level helper so insert sites stay one-liners."""
    return learning_push.publish_learning_event_written(
        user_id, event_id=event_id, source=source,
    )
