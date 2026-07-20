"""Doc 2 §6.4 status computation — single source of truth for teacher analytics."""

from __future__ import annotations

STATUS_RULES_VERSION = "status-rules-1.0"

PEDAGO_STATUS = {
    "maitrise_maintenue": {
        "label": "Maîtrisé et maintenu",
        "color": "#16A34A",
        "bg": "#F0FDF4",
        "border": "#86EFAC",
    },
    "en_consolidation": {
        "label": "En consolidation",
        "color": "#2563EB",
        "bg": "#EFF6FF",
        "border": "#93C5FD",
    },
    "a_etayer": {
        "label": "À étayer",
        "color": "#D97706",
        "bg": "#FFFBEB",
        "border": "#FDE68A",
    },
    "a_observer": {
        "label": "À observer davantage",
        "color": "#64748B",
        "bg": "#F8FAFC",
        "border": "#CBD5E1",
    },
    "donnees_insuffisantes": {
        "label": "Données insuffisantes",
        "color": "#9CA3AF",
        "bg": "#F9FAFB",
        "border": "#E5E7EB",
    },
}

MASTERY_HIGH = 0.65
MASTERY_LOW = 0.45
RETENTION_J7_MIN = 0.65
MIN_OBS_FOR_TREND = 3
CONTRADICTION_MINORITY = 0.40


def compute_status(
    n_obs: int,
    mastery: float | None,
    retention_j7: float | None,
    has_delayed: bool,
    contradictory: bool,
) -> str:
    if n_obs < MIN_OBS_FOR_TREND:
        return "donnees_insuffisantes"
    if contradictory:
        return "a_observer"
    m = mastery if mastery is not None else 0.0
    if m >= MASTERY_HIGH and has_delayed and retention_j7 is not None and retention_j7 >= RETENTION_J7_MIN:
        return "maitrise_maintenue"
    if m >= MASTERY_HIGH and (not has_delayed or retention_j7 is None or retention_j7 < RETENTION_J7_MIN):
        return "en_consolidation"
    if m < MASTERY_LOW:
        return "a_etayer"
    return "en_consolidation"


def pente_label(n_obs: int) -> str | None:
    if n_obs < MIN_OBS_FOR_TREND:
        return "Non calculable (< 3 obs.)"
    return None


def retention_display(has_delayed: bool, value: float | None) -> str | None:
    if not has_delayed or value is None:
        return "Rétention non mesurée"
    return None
