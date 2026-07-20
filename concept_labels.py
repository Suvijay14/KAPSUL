"""Lang-aware concept label resolution for Graph 1 (concepts table)."""

from __future__ import annotations

from typing import Optional


def normalize_lang(lang: Optional[str]) -> str:
    return "en" if (lang or "").strip().lower() == "en" else "fr"


def resolve_concept_label(
    *,
    label: str = "",
    label_en: Optional[str] = None,
    lang: str = "fr",
) -> str:
    """Mirror of courseGraphAdapter.resolveConceptLabel (frontend)."""
    locale = normalize_lang(lang)
    fr_label = (label or "").strip()
    en_label = (label_en or "").strip()
    if locale == "fr":
        return fr_label
    return en_label or fr_label


def resolve_concept_label_from_row(row: dict, lang: str = "fr") -> str:
    return resolve_concept_label(
        label=(
            row.get("label")
            or row.get("name")
            or row.get("concept")
            or row.get("concept_name")
            or ""
        ),
        label_en=row.get("label_en") or row.get("name_en"),
        lang=lang,
    )


def fetch_course_concept_label_map(db, course_id: str) -> dict[str, dict]:
    """concept_id → {label, label_en, definition_en}."""
    if not db or not course_id:
        return {}
    try:
        res = (
            db.table("concepts")
            .select("id,label,label_en,definition_en")
            .eq("course_id", course_id)
            .execute()
        )
        out: dict[str, dict] = {}
        for row in res.data or []:
            cid = str(row.get("id") or "")
            if cid:
                out[cid] = row
        return out
    except Exception:
        return {}


def resolve_concept_id_label(
    concept_id: str,
    label_map: dict[str, dict],
    lang: str = "fr",
    fallback: str = "",
) -> str:
    row = label_map.get(str(concept_id or "")) or {}
    resolved = resolve_concept_label_from_row(row, lang)
    return resolved or fallback or str(concept_id or "")


def fetch_concepts_by_ids(db, concept_ids: list[str]) -> dict[str, dict]:
    """concept_id → concept row (label, label_en, course_id, …)."""
    ids = [str(i) for i in concept_ids if i]
    if not db or not ids:
        return {}
    try:
        res = (
            db.table("concepts")
            .select("id,label,label_en,definition_en,course_id")
            .in_("id", ids)
            .execute()
        )
        return {str(r["id"]): r for r in (res.data or []) if r.get("id")}
    except Exception:
        return {}


def enrich_rows_with_graph_labels(
    db,
    rows: list[dict],
    lang: str,
    *,
    concept_id_key: str = "concept_id",
    name_keys: tuple[str, ...] = ("concept_name", "concept", "name", "notion"),
) -> list[dict]:
    """Resolve display names from Graph 1 when UI language is EN."""
    if normalize_lang(lang) == "fr" or not rows:
        return rows

    concept_ids = [
        str(r.get(concept_id_key) or "")
        for r in rows
        if r.get(concept_id_key)
    ]
    by_id = fetch_concepts_by_ids(db, concept_ids)
    if not by_id:
        return rows

    enriched: list[dict] = []
    for row in rows:
        out = dict(row)
        cid = str(out.get(concept_id_key) or "")
        graph_row = by_id.get(cid)
        if not graph_row:
            enriched.append(out)
            continue
        resolved = resolve_concept_label_from_row(graph_row, lang)
        for key in name_keys:
            if key in out:
                out[key] = resolved
        enriched.append(out)
    return enriched
