"""P2 — Extract shared Knowledge Graph from SKEMA course content via Mistral Small."""

from __future__ import annotations

import json
import os
import re
from io import BytesIO
from pathlib import Path
from typing import Optional

import fitz
from docx import Document
from pptx import Presentation

CONTENT_ROOT = Path(__file__).resolve().parent / "content" / "skema"

_LLM_TYPE_MAP = {
    "core": "concept",
    "supporting": "notion",
    "example": "example",
    "method": "method",
    "concept": "concept",
    "notion": "notion",
}


def course_content_dir(course_id: str) -> Path:
    return CONTENT_ROOT / course_id


def list_course_files(course_id: str) -> list[Path]:
    folder = course_content_dir(course_id)
    if not folder.is_dir():
        return []
    exts = {".pdf", ".docx", ".pptx", ".txt", ".md"}
    return sorted(
        p for p in folder.iterdir()
        if p.is_file()
        and p.suffix.lower() in exts
        and not p.name.startswith(".")
        and p.name.upper() != "README.MD"
    )


def extract_text(filename: str, data: bytes) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext == "pdf":
        doc = fitz.open(stream=data, filetype="pdf")
        parts = [page.get_text() for page in doc]
        doc.close()
        return "\n".join(parts).strip()
    if ext == "docx":
        doc = Document(BytesIO(data))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip()).strip()
    if ext == "pptx":
        prs = Presentation(BytesIO(data))
        lines: list[str] = []
        for slide in prs.slides:
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text:
                    lines.append(shape.text)
                elif shape.has_text_frame:
                    for para in shape.text_frame.paragraphs:
                        if para.text:
                            lines.append(para.text)
        return "\n".join(lines).strip()
    if ext in ("txt", "md"):
        return data.decode("utf-8", errors="replace").strip()
    raise ValueError(f"Unsupported file type: .{ext}")


def load_course_text(course_id: str, max_chars: int = 48000) -> tuple[str, list[str]]:
    files = list_course_files(course_id)
    if not files:
        return "", []
    parts: list[str] = []
    names: list[str] = []
    total = 0
    for path in files:
        text = extract_text(path.name, path.read_bytes())
        if not text:
            continue
        chunk = f"\n\n--- {path.name} ---\n\n{text}"
        if total + len(chunk) > max_chars:
            chunk = chunk[: max_chars - total]
        parts.append(chunk)
        names.append(path.name)
        total += len(chunk)
        if total >= max_chars:
            break
    return "\n".join(parts).strip(), names


def _parse_knowledge_json(raw: str) -> dict:
    result_text = raw.strip()
    if "```json" in result_text:
        result_text = result_text.split("```json")[1].split("```")[0].strip()
    elif "```" in result_text:
        result_text = result_text.split("```")[1].split("```")[0].strip()
    return json.loads(result_text)


def _normalize_concept(c: dict) -> Optional[dict]:
    label = (c.get("label") or c.get("name") or "").strip()
    if not label:
        return None
    raw_type = (c.get("type") or "concept").lower()
    return {
        "label": label,
        "type": _LLM_TYPE_MAP.get(raw_type, "concept"),
        "difficulty": c.get("difficulty"),
        "importance": c.get("importance"),
    }


def _normalize_relation(r: dict) -> dict:
    src = r.get("sourceLabel") or r.get("from") or r.get("source")
    tgt = r.get("targetLabel") or r.get("to") or r.get("target")
    rel_type = r.get("relationType") or r.get("type") or "prerequisite"
    if rel_type in ("depends_on", "prerequis"):
        rel_type = "prerequisite"
    if rel_type == "related":
        rel_type = "generalization"
    return {
        "sourceLabel": src,
        "targetLabel": tgt,
        "relationType": rel_type,
        "weight": r.get("weight", 1.0),
    }


def extract_graph_from_text(mistral_client, course_text: str, course_id: str) -> dict:
    """Use Mistral Small — max ~15 concepts, human-validation-friendly."""
    prompt = f"""Analyze this SKEMA course material for course "{course_id}".
Extract a clean knowledge graph with AT MOST 15 concepts — quality over quantity.
Use French labels exactly as they appear in the course when possible.

Course content:
{course_text[:40000]}

Return ONLY valid JSON (no markdown):
{{
  "concepts": [
    {{"label": "Seuil de rentabilité", "type": "concept", "difficulty": "medium", "importance": 0.9}},
    ...
  ],
  "relations": [
    {{"sourceLabel": "Coûts fixes", "targetLabel": "Seuil de rentabilité", "relationType": "prerequisite", "weight": 0.9}},
    ...
  ]
}}

Rules:
- type must be one of: concept, notion, example, method
- relationType must be one of: prerequisite, analogy, contradiction, application, generalization
- Only include relations clearly supported by the text
- Prefer foundational management-accounting concepts for Contrôle de gestion"""

    response = mistral_client.chat.complete(
        model=os.getenv("MISTRAL_SYNTHESIS_MODEL", "mistral-small-latest"),
        messages=[{"role": "user", "content": prompt}],
        max_tokens=2500,
        temperature=0.2,
    )
    parsed = _parse_knowledge_json(response.choices[0].message.content)
    concepts = []
    seen_labels: set[str] = set()
    for c in parsed.get("concepts") or []:
        norm = _normalize_concept(c)
        if norm and norm["label"] not in seen_labels:
            seen_labels.add(norm["label"])
            concepts.append(norm)
    concepts = concepts[:15]

    label_set = {c["label"] for c in concepts}
    relations = []
    for r in parsed.get("relations") or parsed.get("relationships") or []:
        norm = _normalize_relation(r)
        if norm["sourceLabel"] in label_set and norm["targetLabel"] in label_set:
            relations.append(norm)

    return {"concepts": concepts, "relations": relations}


def ingest_course(
    db,
    mistral_client,
    course_id: str,
    uploaded: Optional[list[tuple[str, bytes]]] = None,
) -> dict:
    from knowledge_graph_store import (
        count_pending_relations,
        delete_course_graph,
        get_course_graph,
        insert_concepts,
        insert_relations,
    )

    text, file_names = load_course_text(course_id)
    if uploaded:
        for fname, data in uploaded:
            try:
                chunk = extract_text(fname, data)
            except ValueError:
                continue
            if chunk:
                text += f"\n\n--- {fname} ---\n\n{chunk}"
                file_names.append(fname)

    if not text.strip():
        folder = course_content_dir(course_id)
        raise ValueError(
            f"No ingestible content for '{course_id}'. "
            f"Add PDF/DOCX/PPTX/MD files to {folder} or upload via POST.",
        )

    graph = extract_graph_from_text(mistral_client, text, course_id)
    delete_course_graph(db, course_id)
    label_to_id = insert_concepts(db, course_id, graph["concepts"])
    rel_count = insert_relations(db, label_to_id, graph["relations"])
    pending = count_pending_relations(db, course_id)
    result = get_course_graph(db, course_id)
    return {
        "summary": {
            "courseId": course_id,
            "conceptsCount": len(graph["concepts"]),
            "relationsCount": rel_count,
            "pendingValidation": pending,
            "sourceFiles": file_names,
        },
        "graph": result,
    }
