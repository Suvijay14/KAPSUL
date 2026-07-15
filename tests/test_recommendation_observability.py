"""
Headless tests for recommendation observability pure helpers + warning gate.

No live monitoring / network / logging backends — only in-process rate math
and whether WARNING would fire above / stay quiet below threshold.
"""
from __future__ import annotations

import logging

import pytest

from recommendation_observability import (
    FALLBACK_RATE_WARNING_THRESHOLD,
    RecommendationObsEvent,
    RecommendationObservability,
    classify_copy_fallback_cause,
    compute_fallback_rate,
    compute_generated_by_rates,
    compute_latency_percentiles,
    compute_timeout_rate,
    should_warn_fallback_rate,
)
from concurrent.futures import TimeoutError as FuturesTimeoutError


def test_compute_fallback_rate_empty():
    assert compute_fallback_rate([]) == 0.0


def test_compute_fallback_rate_mixed():
    values = ["llm"] * 8 + ["default_fallback"] * 2
    assert compute_fallback_rate(values) == pytest.approx(0.2)


def test_compute_fallback_rate_all_fallback():
    assert compute_fallback_rate(["default_fallback"] * 5) == 1.0


def test_compute_generated_by_distribution():
    values = (
        ["llm"] * 5
        + ["rule_engine"] * 3
        + ["default_fallback"] * 2
    )
    rates = compute_generated_by_rates(values)
    assert rates["llm"] == pytest.approx(0.5)
    assert rates["rule_engine"] == pytest.approx(0.3)
    assert rates["default_fallback"] == pytest.approx(0.2)


def test_compute_generated_by_empty_zeros():
    rates = compute_generated_by_rates([])
    assert rates == {"llm": 0.0, "rule_engine": 0.0, "default_fallback": 0.0}


def test_timeout_rate_distinct_from_other_fallbacks():
    events = [
        RecommendationObsEvent("llm", None, 10.0),
        RecommendationObsEvent("default_fallback", "timeout", 4000.0),
        RecommendationObsEvent("default_fallback", "parse_or_validation", 50.0),
        RecommendationObsEvent("default_fallback", "api_or_other", 80.0),
        RecommendationObsEvent("rule_engine", None, 5.0),
    ]
    # 1 timeout / 5 total — not 3/5 overall fallback
    assert compute_timeout_rate(events) == pytest.approx(0.2)
    assert compute_fallback_rate(e.generated_by for e in events) == pytest.approx(0.6)


def test_latency_percentiles_p50_p95():
    # 20 evenly spaced values → p50 near middle, p95 near high end
    vals = [float(i) for i in range(1, 21)]
    out = compute_latency_percentiles(vals)
    assert out["count"] == 20.0
    assert out["p50_ms"] == pytest.approx(10.0) or out["p50_ms"] == pytest.approx(11.0)
    assert out["p95_ms"] >= out["p50_ms"]
    assert out["p95_ms"] == pytest.approx(19.0) or out["p95_ms"] == pytest.approx(20.0)


def test_should_warn_above_threshold_with_enough_samples():
    assert should_warn_fallback_rate(
        0.20,
        threshold=FALLBACK_RATE_WARNING_THRESHOLD,
        sample_count=20,
        min_samples=10,
    ) is True


def test_should_warn_quiet_below_threshold():
    assert should_warn_fallback_rate(
        0.10,
        threshold=FALLBACK_RATE_WARNING_THRESHOLD,
        sample_count=20,
        min_samples=10,
    ) is False


def test_should_warn_quiet_at_exact_threshold():
    # "exceeds 15%" — equal is not a warn
    assert should_warn_fallback_rate(
        0.15,
        threshold=FALLBACK_RATE_WARNING_THRESHOLD,
        sample_count=20,
        min_samples=10,
    ) is False


def test_should_warn_quiet_when_too_few_samples():
    # 50% fallback but only 2 samples — do not alarm
    assert should_warn_fallback_rate(
        0.50,
        threshold=FALLBACK_RATE_WARNING_THRESHOLD,
        sample_count=2,
        min_samples=10,
    ) is False


def test_observability_emits_warning_above_threshold(caplog):
    obs = RecommendationObservability(
        window_size=50,
        fallback_threshold=0.15,
        min_samples_for_warn=10,
    )
    with caplog.at_level(logging.WARNING, logger="recommendation_observability"):
        # 2 fallbacks in first 10 → 20% > 15%
        for i in range(8):
            obs.record(generated_by="llm", latency_ms=100.0)
        obs.record(generated_by="default_fallback", latency_ms=4000.0, fallback_cause="timeout")
        snap = obs.record(
            generated_by="default_fallback",
            latency_ms=50.0,
            fallback_cause="parse_or_validation",
        )

    assert snap["fallback_rate"] == pytest.approx(0.2)
    assert snap["sample_count"] == 10
    warnings = [r for r in caplog.records if r.levelno >= logging.WARNING]
    assert len(warnings) >= 1
    msg = warnings[-1].getMessage()
    assert "fallback_rate=20.0%" in msg
    assert "window=10" in msg
    assert "llm_timeout_rate=" in msg
    assert "recommend endpoint latency" in msg


def test_observability_quiet_below_threshold(caplog):
    obs = RecommendationObservability(
        window_size=50,
        fallback_threshold=0.15,
        min_samples_for_warn=10,
    )
    with caplog.at_level(logging.WARNING, logger="recommendation_observability"):
        # 1 fallback in 10 → 10% — quiet
        for _ in range(9):
            obs.record(generated_by="llm", latency_ms=80.0)
        snap = obs.record(generated_by="default_fallback", latency_ms=90.0, fallback_cause="timeout")

    assert snap["fallback_rate"] == pytest.approx(0.1)
    warnings = [r for r in caplog.records if r.levelno >= logging.WARNING]
    assert warnings == []


def test_classify_copy_fallback_cause():
    assert classify_copy_fallback_cause(FuturesTimeoutError()) == "timeout"
    assert classify_copy_fallback_cause(ValueError("bad")) == "parse_or_validation"
    assert classify_copy_fallback_cause(RuntimeError("api")) == "api_or_other"


def test_record_clears_fallback_cause_when_not_fallback():
    obs = RecommendationObservability(window_size=10, min_samples_for_warn=100)
    snap = obs.record(
        generated_by="llm",
        latency_ms=12.0,
        fallback_cause="timeout",  # ignored unless default_fallback
    )
    assert snap["timeout_rate"] == 0.0
    assert snap["fallback_rate"] == 0.0
