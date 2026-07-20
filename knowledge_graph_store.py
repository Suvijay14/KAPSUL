"""P2 Knowledge Graph — Postgres persistence (shared canonical map)."""

from __future__ import annotations

from typing import Optional

from knowledge_graph_models import (
    ConceptEdge,
    ConceptNode,
    KnowledgeGraphResponse,
    ValidationStatus,
)


def _row_to_node(row: dict) -> ConceptNode:
    return ConceptNode(
        id=str(row["id"]),
        course_id=row["course_id"],
        label=row["label"],
        label_en=row.get("label_en"),
        definition_en=row.get("definition_en"),
        type=row.get("type") or "concept",
        difficulty=row.get("difficulty"),
        importance=row.get("importance"),
    )


def _row_to_edge(row: dict, labels: dict[str, str]) -> ConceptEdge:
    sid = str(row["source_id"])
    tid = str(row["target_id"])
    return ConceptEdge(
        id=str(row["id"]),
        source_id=sid,
        target_id=tid,
        relation_type=row["relation_type"],
        weight=float(row.get("weight") or 1.0),
        validation_status=row.get("validation_status") or "pending",
        source_label=labels.get(sid),
        target_label=labels.get(tid),
    )


def delete_course_graph(db, course_id: str) -> None:
    db.table("concepts").delete().eq("course_id", course_id).execute()


def insert_concepts(db, course_id: str, concepts: list[dict]) -> dict[str, str]:
    """Insert concepts; return label → id map."""
    label_to_id: dict[str, str] = {}
    for c in concepts:
        row = {
            "course_id": course_id,
            "label": c["label"],
            "type": c.get("type") or "concept",
            "difficulty": c.get("difficulty"),
            "importance": c.get("importance"),
        }
        if c.get("label_en"):
            row["label_en"] = c["label_en"]
        if c.get("definition_en"):
            row["definition_en"] = c["definition_en"]
        res = db.table("concepts").insert(row).execute()
        if res.data:
            label_to_id[c["label"]] = str(res.data[0]["id"])
    return label_to_id


def insert_relations(
    db,
    label_to_id: dict[str, str],
    relations: list[dict],
) -> int:
    count = 0
    for rel in relations:
        src = rel.get("sourceLabel") or rel.get("source_label") or rel.get("from")
        tgt = rel.get("targetLabel") or rel.get("target_label") or rel.get("to")
        if not src or not tgt:
            continue
        source_id = label_to_id.get(src) or label_to_id.get(str(src))
        target_id = label_to_id.get(tgt) or label_to_id.get(str(tgt))
        if not source_id or not target_id:
            continue
        rel_type = rel.get("relationType") or rel.get("relation_type") or rel.get("type") or "prerequisite"
        if rel_type in ("depends_on", "related", "prerequis"):
            rel_type = "prerequisite" if rel_type != "related" else "generalization"
        row = {
            "source_id": source_id,
            "target_id": target_id,
            "relation_type": rel_type,
            "weight": rel.get("weight", 1.0),
            "validation_status": "pending",
        }
        try:
            db.table("concept_relations").insert(row).execute()
            count += 1
        except Exception as e:
            print(f"[knowledge_graph] relation insert skip: {e}")
    return count


def validate_relation(db, relation_id: str, status: ValidationStatus) -> ConceptEdge:
    res = (
        db.table("concept_relations")
        .update({"validation_status": status})
        .eq("id", relation_id)
        .execute()
    )
    if not res.data:
        raise ValueError("Relation not found")
    row = res.data[0]
    labels = _fetch_labels_for_ids(db, [row["source_id"], row["target_id"]])
    return _row_to_edge(row, labels)


def _fetch_labels_for_ids(db, ids: list) -> dict[str, str]:
    if not ids:
        return {}
    res = db.table("concepts").select("id,label").in_("id", ids).execute()
    return {str(r["id"]): r["label"] for r in (res.data or [])}


def get_course_graph(
    db,
    course_id: str,
    confirmed_only: bool = False,
) -> KnowledgeGraphResponse:
    concepts_res = (
        db.table("concepts")
        .select("*")
        .eq("course_id", course_id)
        .order("label")
        .execute()
    )
    nodes = [_row_to_node(r) for r in (concepts_res.data or [])]
    labels = {n.id: n.label for n in nodes}
    id_list = list(labels.keys())

    edges: list[ConceptEdge] = []
    if id_list:
        rel_res = (
            db.table("concept_relations")
            .select("*")
            .in_("source_id", id_list)
            .execute()
        )
        for row in (rel_res.data or []):
            if confirmed_only and row.get("validation_status") != "confirmed":
                continue
            if str(row["target_id"]) not in labels:
                continue
            edges.append(_row_to_edge(row, labels))

    relationships = [
        {
            "from": e.source_id,
            "to": e.target_id,
            "type": e.relation_type,
            "id": e.id,
            "validationStatus": e.validation_status,
            "fromLabel": e.source_label,
            "toLabel": e.target_label,
        }
        for e in edges
    ]

    return KnowledgeGraphResponse(
        course_id=course_id,
        nodes=nodes,
        edges=edges,
        concepts=nodes,
        relationships=relationships,
    )


def count_pending_relations(db, course_id: str) -> int:
    graph = get_course_graph(db, course_id)
    return sum(1 for e in graph.edges if e.validation_status == "pending")
