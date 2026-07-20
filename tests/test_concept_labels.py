"""Tests for Graph 1 bilingual concept label resolution."""

from concept_labels import (
    enrich_rows_with_graph_labels,
    normalize_lang,
    resolve_concept_label,
    resolve_concept_label_from_row,
)


def test_normalize_lang():
    assert normalize_lang("en") == "en"
    assert normalize_lang("EN") == "en"
    assert normalize_lang("fr") == "fr"
    assert normalize_lang(None) == "fr"


def test_resolve_concept_label_fr():
    assert resolve_concept_label(label="Balance des paiements", label_en="Balance of payments", lang="fr") == (
        "Balance des paiements"
    )


def test_resolve_concept_label_en():
    assert resolve_concept_label(label="Balance des paiements", label_en="Balance of payments", lang="en") == (
        "Balance of payments"
    )


def test_resolve_concept_label_en_fallback():
    assert resolve_concept_label(label="Risque de change", label_en="", lang="en") == "Risque de change"


def test_resolve_concept_label_from_row():
    row = {"label": "Crise de change", "label_en": "Currency crisis"}
    assert resolve_concept_label_from_row(row, "en") == "Currency crisis"


def test_enrich_rows_skips_fr():
    rows = [{"concept_id": "abc", "concept_name": "French"}]
    assert enrich_rows_with_graph_labels(None, rows, "fr") == rows
