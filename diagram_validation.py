"""Validate student diagram LLM responses and Mermaid source syntax."""
from __future__ import annotations

import json
import re
from typing import Any

ALLOWED_DIAGRAM_TYPES = frozenset({"flowchart", "sequence"})
REQUIRED_JSON_FIELDS = ("title", "mermaidSrc", "explanation", "diagramType")
MAX_NODES = 8
MAX_LABEL_CHARS = 40

FLOWCHART_HEADERS = ("flowchart", "graph")
SEQUENCE_HEADER = "sequencediagram"

DIAGRAM_WORTHY_KEYWORDS = (
    "schéma",
    "schema",
    "diagramme",
    "diagram",
    "figure",
    "flux",
    "processus",
    "process",
    "étapes",
    "etapes",
    "steps",
    "structure",
    "comparaison",
    "comparison",
    "hiérarchie",
    "hierarchy",
    "cycle",
    "pipeline",
    "workflow",
    "séquence",
    "sequence",
    "cartographie",
    "organigramme",
    "timeline",
    "chronologie",
    "visualiser",
    "visualize",
    "illustrer",
    "illustrate",
)


def is_diagram_worthy_suggestion(text: str) -> bool:
    lower = (text or "").lower()
    return any(kw in lower for kw in DIAGRAM_WORTHY_KEYWORDS)


def parse_diagram_json_raw(raw: str) -> dict[str, Any]:
    text = (raw or "").strip()
    if text.startswith("```"):
        parts = text.split("```")
        for part in parts:
            chunk = part.strip()
            if chunk.startswith("json"):
                chunk = chunk[4:].strip()
            if chunk.startswith("{"):
                text = chunk
                break
    return json.loads(text.strip())


def _first_line_lower(src: str) -> str:
    for line in src.splitlines():
        stripped = line.strip()
        if stripped and not stripped.startswith("%%"):
            return stripped.lower()
    return ""


def _balanced_delimiters(src: str) -> tuple[bool, str]:
    for open_c, close_c in (("[", "]"), ("(", ")"), ("{", "}")):
        if src.count(open_c) != src.count(close_c):
            return False, f"Unbalanced {open_c}{close_c} in mermaidSrc"
    return True, ""


def _check_label_lengths(src: str) -> tuple[bool, str]:
    labels = re.findall(r"[\[\(\{]([^\]\)\}]+)[\]\)\}]", src)
    for label in labels:
        clean = label.strip().strip('"').strip("'")
        if re.search(r"<[^>]+>", clean):
            return False, "HTML tags are not allowed in node labels"
        if len(clean) > MAX_LABEL_CHARS:
            return False, f"Label exceeds {MAX_LABEL_CHARS} characters: {clean[:24]}…"
    return True, ""


def estimate_node_count(src: str) -> int:
    first = _first_line_lower(src)
    if first.startswith(SEQUENCE_HEADER):
        participants = set(
            re.findall(r"^\s*participant\s+(\w+)", src, re.MULTILINE | re.IGNORECASE)
        )
        actors = set(re.findall(r"^\s*(\w+)\s*->>", src, re.MULTILINE))
        return max(len(participants | actors), 1)

    nodes = set(re.findall(r"\b([A-Za-z]\w*)\s*[\[\(\{]", src))
    if nodes:
        return len(nodes)
    return max(src.count("-->") + src.count("---"), 1)


def validate_mermaid_src(src: str, diagram_type: str) -> tuple[bool, str]:
    if not src or not str(src).strip():
        return False, "mermaidSrc is empty"

    text = str(src).strip()
    first = _first_line_lower(text)
    dtype = (diagram_type or "").strip().lower()

    if dtype == "sequence":
        if not first.startswith(SEQUENCE_HEADER):
            return False, "sequence diagrams must start with sequenceDiagram"
    elif dtype == "flowchart":
        if not any(first.startswith(h) for h in FLOWCHART_HEADERS):
            return False, "flowchart diagrams must start with flowchart or graph"
        if first.startswith(SEQUENCE_HEADER):
            return False, "flowchart diagramType cannot use sequenceDiagram syntax"
    else:
        return False, f"Unsupported diagramType: {diagram_type}"

    ok, err = _balanced_delimiters(text)
    if not ok:
        return ok, err

    ok, err = _check_label_lengths(text)
    if not ok:
        return ok, err

    nodes = estimate_node_count(text)
    if nodes > MAX_NODES:
        return False, f"Too many nodes/participants ({nodes} > {MAX_NODES})"

    return True, ""


def validate_diagram_response(parsed: Any) -> tuple[bool, str]:
    if not isinstance(parsed, dict):
        return False, "Response must be a JSON object"

    for field in REQUIRED_JSON_FIELDS:
        if field not in parsed:
            return False, f"Missing required field: {field}"
        if field != "explanation" and not str(parsed.get(field, "")).strip():
            return False, f"Field {field} must be non-empty"

    diagram_type = str(parsed.get("diagramType", "")).strip().lower()
    if diagram_type not in ALLOWED_DIAGRAM_TYPES:
        allowed = ", ".join(sorted(ALLOWED_DIAGRAM_TYPES))
        return False, f"diagramType must be one of: {allowed}"

    title = str(parsed.get("title", "")).strip()
    if len(title) > 80:
        return False, "title must be at most 80 characters"

    return validate_mermaid_src(str(parsed.get("mermaidSrc", "")), diagram_type)


def normalize_diagram_response(parsed: dict[str, Any]) -> dict[str, str]:
    return {
        "title": str(parsed["title"]).strip(),
        "diagramType": str(parsed["diagramType"]).strip().lower(),
        "explanation": str(parsed.get("explanation", "")).strip(),
        "mermaidSrc": str(parsed["mermaidSrc"]).strip(),
    }
