"""Doc 2 §6.4 status computation rules."""

from __future__ import annotations

from analytics_status import (
    MIN_OBS_FOR_TREND,
    compute_status,
    pente_label,
    retention_display,
)


def test_insufficient_observations():
    assert compute_status(2, 0.9, 0.9, True, False) == "donnees_insuffisantes"


def test_contradictory_overrides_mastery():
    assert compute_status(5, 0.9, 0.9, True, True) == "a_observer"


def test_maitrise_maintenue_requires_delayed_retention():
    assert compute_status(5, 0.70, 0.70, True, False) == "maitrise_maintenue"


def test_en_consolidation_high_mastery_no_delayed():
    assert compute_status(5, 0.70, None, False, False) == "en_consolidation"


def test_en_consolidation_weak_retention():
    assert compute_status(5, 0.70, 0.50, True, False) == "en_consolidation"


def test_a_etayer_low_mastery():
    assert compute_status(5, 0.40, None, False, False) == "a_etayer"


def test_pente_label_below_threshold():
    assert pente_label(MIN_OBS_FOR_TREND - 1) == "Non calculable (< 3 obs.)"
    assert pente_label(MIN_OBS_FOR_TREND) is None


def test_retention_display_without_delayed():
    assert retention_display(False, 0.8) == "Rétention non mesurée"
    assert retention_display(True, None) == "Rétention non mesurée"
    assert retention_display(True, 0.8) is None
