"""Diagram validation — JSON shape, Mermaid syntax, diagram-worthiness heuristics."""

from __future__ import annotations

import json

import pytest

from diagram_validation import (
    estimate_node_count,
    is_diagram_worthy_suggestion,
    normalize_diagram_response,
    parse_diagram_json_raw,
    validate_diagram_response,
    validate_mermaid_src,
)


def test_is_diagram_worthy_french_keywords():
    assert is_diagram_worthy_suggestion("Ajouter un schéma du cycle de conversion")
    assert is_diagram_worthy_suggestion("Comparer les coûts — structure visuelle")
    assert not is_diagram_worthy_suggestion("Citer une étude récente post-2020")


def test_validate_flowchart_with_french_accents():
    src = (
        "flowchart TD\n"
        "  A[Élasticité-prix] --> B[Coûts fixes]\n"
        "  A --> C[Demande]"
    )
    ok, err = validate_mermaid_src(src, "flowchart")
    assert ok, err


def test_validate_rejects_unbalanced_brackets():
    ok, err = validate_mermaid_src("flowchart TD\n  A[Missing bracket --> B", "flowchart")
    assert not ok
    assert "Unbalanced" in err


def test_validate_rejects_too_many_nodes():
    lines = ["flowchart TD"]
    for i in range(9):
        nxt = i + 1
        lines.append(f"  N{i} --> N{nxt}")
    src = "\n".join(lines)
    ok, err = validate_mermaid_src(src, "flowchart")
    assert not ok
    assert "Too many" in err


def test_validate_rejects_long_label():
    src = f"flowchart TD\n  A[{'x' * 41}] --> B[Ok]"
    ok, err = validate_mermaid_src(src, "flowchart")
    assert not ok
    assert "40 characters" in err


def test_validate_sequence_diagram():
    src = (
        "sequenceDiagram\n"
        "  participant A as Banque\n"
        "  participant B as Client\n"
        "  B->>A: Demande de crédit"
    )
    ok, err = validate_mermaid_src(src, "sequence")
    assert ok, err


def test_validate_diagram_response_requires_schema():
    ok, err = validate_diagram_response({"title": "T"})
    assert not ok
    assert "Missing required field" in err


def test_normalize_diagram_response():
    parsed = {
        "title": "  Cycle  ",
        "diagramType": "Flowchart",
        "explanation": "Vue d'ensemble",
        "mermaidSrc": "flowchart TD\n  A --> B",
    }
    out = normalize_diagram_response(parsed)
    assert out["diagramType"] == "flowchart"
    assert out["title"] == "Cycle"


def test_parse_diagram_json_raw_strips_fences():
    raw = '```json\n{"title":"T","diagramType":"flowchart","explanation":"E","mermaidSrc":"flowchart TD\\n  A-->B"}\n```'
    parsed = parse_diagram_json_raw(raw)
    assert parsed["title"] == "T"


def test_estimate_node_count_flowchart():
    src = "flowchart TD\n  A --> B\n  A --> C"
    assert estimate_node_count(src) >= 2
