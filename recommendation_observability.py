"""
In-process observability for guided-action recommendations.

Uses stdlib logging only — no Prometheus/Sentry/Datadog dependency.
Tracks rolling generated_by mix, fallback rate, LLM timeout rate, and
recommend-endpoint latency (separate from chat streaming latency).
"""
from __future__ import annotations

import json
import logging
import threading
from collections import Counter, deque
from concurrent.futures import TimeoutError as FuturesTimeoutError
from dataclasses import dataclass
from typing import Deque, Iterable, Optional

logger = logging.getLogger(__name__)

FALLBACK_RATE_WARNING_THRESHOLD = 0.15
# Count-based rolling window — large enough to smooth noise, small enough to
# surface a regression within a single study session.
ROLLING_WINDOW_SIZE = 100

GENERATED_BY_VALUES = ("llm", "rule_engine", "default_fallback")


@dataclass(frozen=True)
class RecommendationObsEvent:
    generated_by: str
    fallback_cause: Optional[str]  # only set when generated_by == default_fallback
    latency_ms: float


def compute_generated_by_rates(
    generated_by_values: Iterable[str],
) -> dict[str, float]:
    """Pure: share of each generated_by value in the window (0 if empty)."""
    values = list(generated_by_values)
    total = len(values)
    counts = Counter(values)
    if total == 0:
        return {k: 0.0 for k in GENERATED_BY_VALUES}
    return {k: counts.get(k, 0) / total for k in GENERATED_BY_VALUES}


def compute_fallback_rate(generated_by_values: Iterable[str]) -> float:
    """Pure: default_fallback / total. 0.0 when window is empty."""
    values = list(generated_by_values)
    if not values:
        return 0.0
    return sum(1 for v in values if v == "default_fallback") / len(values)


def compute_timeout_rate(
    events: Iterable[RecommendationObsEvent],
) -> float:
    """
    Pure: LLM timeout fallbacks / total recommendations in the window.
    Distinct from overall fallback rate (parse failures vs timeouts).
    """
    items = list(events)
    if not items:
        return 0.0
    timeouts = sum(
        1
        for e in items
        if e.generated_by == "default_fallback" and e.fallback_cause == "timeout"
    )
    return timeouts / len(items)


def should_warn_fallback_rate(
    rate: float,
    *,
    threshold: float = FALLBACK_RATE_WARNING_THRESHOLD,
    sample_count: int = 0,
    min_samples: int = 10,
) -> bool:
    """
    Pure: whether to emit the fallback-rate WARNING.
    Requires a minimum sample count so a single cold fallback doesn't alarm.
    """
    if sample_count < min_samples:
        return False
    return rate > threshold


def percentile(sorted_values: list[float], pct: float) -> float:
    """Nearest-rank percentile on a pre-sorted list. pct in [0, 100]."""
    if not sorted_values:
        return 0.0
    if pct <= 0:
        return sorted_values[0]
    if pct >= 100:
        return sorted_values[-1]
    k = int(round((pct / 100.0) * (len(sorted_values) - 1)))
    return sorted_values[k]


def compute_latency_percentiles(latencies_ms: Iterable[float]) -> dict[str, float]:
    """Pure: p50/p95 for recommend-endpoint latency (ms)."""
    vals = sorted(float(x) for x in latencies_ms)
    return {
        "p50_ms": percentile(vals, 50),
        "p95_ms": percentile(vals, 95),
        "count": float(len(vals)),
    }


def classify_copy_fallback_cause(exc: BaseException) -> str:
    """Map an exception from the copy layer to a coarse cause bucket."""
    if isinstance(exc, FuturesTimeoutError):
        return "timeout"
    if isinstance(exc, (json.JSONDecodeError, ValueError, TypeError, KeyError)):
        return "parse_or_validation"
    return "api_or_other"


class RecommendationObservability:
    """
    Thread-safe rolling window for recommend-next-action metrics.
    Chat streaming latency is intentionally NOT recorded here.
    """

    def __init__(
        self,
        *,
        window_size: int = ROLLING_WINDOW_SIZE,
        fallback_threshold: float = FALLBACK_RATE_WARNING_THRESHOLD,
        min_samples_for_warn: int = 10,
    ):
        self.window_size = window_size
        self.fallback_threshold = fallback_threshold
        self.min_samples_for_warn = min_samples_for_warn
        self._events: Deque[RecommendationObsEvent] = deque(maxlen=window_size)
        self._lock = threading.Lock()
        self._last_warned_rate: Optional[float] = None

    def record(
        self,
        *,
        generated_by: str,
        latency_ms: float,
        fallback_cause: Optional[str] = None,
    ) -> dict:
        """
        Record one recommend call. Returns a snapshot dict for tests/logs.
        May emit logging.WARNING if fallback rate exceeds threshold.
        """
        event = RecommendationObsEvent(
            generated_by=generated_by,
            fallback_cause=fallback_cause if generated_by == "default_fallback" else None,
            latency_ms=float(latency_ms),
        )
        with self._lock:
            self._events.append(event)
            snapshot = self._snapshot_unlocked()
            self._log_snapshot_info_unlocked(snapshot, generated_by, latency_ms)
            self._maybe_warn_unlocked(snapshot)
        return snapshot

    def snapshot(self) -> dict:
        with self._lock:
            return self._snapshot_unlocked()

    def reset(self) -> None:
        """Test helper — clear the rolling window."""
        with self._lock:
            self._events.clear()
            self._last_warned_rate = None

    def _snapshot_unlocked(self) -> dict:
        generated = [e.generated_by for e in self._events]
        latencies = [e.latency_ms for e in self._events]
        rates = compute_generated_by_rates(generated)
        fallback_rate = compute_fallback_rate(generated)
        timeout_rate = compute_timeout_rate(self._events)
        latency = compute_latency_percentiles(latencies)
        return {
            "window_size": self.window_size,
            "sample_count": len(self._events),
            "generated_by_rates": rates,
            "fallback_rate": fallback_rate,
            "timeout_rate": timeout_rate,
            "latency_ms": latency,
            "fallback_threshold": self.fallback_threshold,
        }

    def _log_snapshot_info_unlocked(
        self,
        snapshot: dict,
        generated_by: str,
        latency_ms: float,
    ) -> None:
        """Cheap INFO surface: mix + timeout rate + recommend latency (not chat)."""
        rates = snapshot["generated_by_rates"]
        lat = snapshot["latency_ms"]
        logger.info(
            "[recommend.obs] generated_by=%s latency_ms=%.0f "
            "window=%d/%d fallback_rate=%.1f%% timeout_rate=%.1f%% "
            "mix llm=%.1f%% rule_engine=%.1f%% default_fallback=%.1f%% "
            "recommend_latency_ms p50=%.0f p95=%.0f (separate from chat)",
            generated_by,
            latency_ms,
            snapshot["sample_count"],
            self.window_size,
            snapshot["fallback_rate"] * 100,
            snapshot["timeout_rate"] * 100,
            rates.get("llm", 0) * 100,
            rates.get("rule_engine", 0) * 100,
            rates.get("default_fallback", 0) * 100,
            lat["p50_ms"],
            lat["p95_ms"],
        )

    def _maybe_warn_unlocked(self, snapshot: dict) -> None:
        rate = snapshot["fallback_rate"]
        n = snapshot["sample_count"]
        if not should_warn_fallback_rate(
            rate,
            threshold=self.fallback_threshold,
            sample_count=n,
            min_samples=self.min_samples_for_warn,
        ):
            self._last_warned_rate = None
            return
        # Avoid identical spam on every subsequent request at the same rate.
        if self._last_warned_rate is not None and abs(self._last_warned_rate - rate) < 1e-9:
            return
        self._last_warned_rate = rate
        rates = snapshot["generated_by_rates"]
        lat = snapshot["latency_ms"]
        logger.warning(
            "[recommend.obs] fallback_rate=%.1f%% exceeds %.0f%% threshold "
            "(window=%d samples, max_window=%d). "
            "generated_by distribution: llm=%.1f%% rule_engine=%.1f%% "
            "default_fallback=%.1f%%. "
            "llm_timeout_rate=%.1f%% (distinct from parse/API fallbacks). "
            "recommend endpoint latency (not chat): p50=%.0fms p95=%.0fms. "
            "High fallback means prompt/model needs attention — not that fallback is OK.",
            rate * 100,
            self.fallback_threshold * 100,
            n,
            self.window_size,
            rates.get("llm", 0) * 100,
            rates.get("rule_engine", 0) * 100,
            rates.get("default_fallback", 0) * 100,
            snapshot["timeout_rate"] * 100,
            lat["p50_ms"],
            lat["p95_ms"],
        )


# Process-wide singleton used by the recommend route.
recommend_obs = RecommendationObservability()
