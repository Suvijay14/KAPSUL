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
    label_en = (c.get("label_en") or c.get("labelEn") or c.get("name_en") or "").strip()
    definition_en = (c.get("definition_en") or c.get("definitionEn") or "").strip()
    out = {
        "label": label,
        "type": _LLM_TYPE_MAP.get(raw_type, "concept"),
        "difficulty": c.get("difficulty"),
        "importance": c.get("importance"),
    }
    if label_en:
        out["label_en"] = label_en
    if definition_en:
        out["definition_en"] = definition_en
    return out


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
    """Use Mistral Small — max ~15 concepts, human-validation-friendly.

    Single LLM call requests both French (canonical) and English labels so ingest
    stays one round-trip (~15 concepts). A second translation pass would add
    latency and cost without improving quality for short course terms.
    """
    prompt = f"""Analyze this SKEMA course material for course "{course_id}".
Extract a clean knowledge graph with AT MOST 15 concepts — quality over quantity.
Use French labels exactly as they appear in the course when possible.
For each concept also provide label_en: a concise standard English name for the same concept.

Course content:
{course_text[:40000]}

Return ONLY valid JSON (no markdown):
{{
  "concepts": [
    {{
      "label": "Seuil de rentabilité",
      "label_en": "Break-even point",
      "type": "concept",
      "difficulty": "medium",
      "importance": 0.9,
      "definition_en": "Optional one-sentence English definition"
    }},
    ...
  ],
  "relations": [
    {{"sourceLabel": "Coûts fixes", "targetLabel": "Seuil de rentabilité", "relationType": "prerequisite", "weight": 0.9}},
    ...
  ]
}}

Rules:
- label: French, as in course material
- label_en: English equivalent (required for every concept)
- type must be one of: concept, notion, example, method
- relationType must be one of: prerequisite, analogy, contradiction, application, generalization
- sourceLabel and targetLabel must match French label values exactly
- Only include relations clearly supported by the text"""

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
    """Unified ingest: folder → library (chat) + knowledge graph."""
    from course_ingest import ingest_course_unified

    raw = ingest_course_unified(db, mistral_client, course_id, uploaded)
    return {
        "summary": {
            "courseId": raw["courseId"],
            "subject": raw["subject"],
            "libraryIndexed": raw["libraryIndexed"],
            "libraryTotal": raw["libraryTotal"],
            "conceptsCount": raw["conceptsCount"],
            "relationsCount": raw["relationsCount"],
            "pendingValidation": raw["pendingValidation"],
            "sourceFiles": raw["sourceFiles"],
            "libraryErrors": raw.get("libraryErrors") or [],
        },
        "graph": raw["graph"],
    }
