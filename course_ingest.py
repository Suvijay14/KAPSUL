"""
Unified SKEMA course ingest — one folder → library (chat RAG) + knowledge graph.

University-controlled: files live in content/skema/{courseId}/ (not student uploads).
"""

from __future__ import annotations

from typing import Any, Optional

from db_library import (
    lib_course_id_column_ready,
    lib_create_document,
    lib_delete_documents_for_course,
    lib_save_chunks,
    lib_update_document_error,
    lib_update_document_ready,
)
from knowledge_graph_ingest import (
    course_content_dir,
    extract_graph_from_text,
    extract_text,
    list_course_files,
    load_course_text,
)
from knowledge_graph_store import (
    count_pending_relations,
    delete_course_graph,
    get_course_graph,
    insert_concepts,
    insert_relations,
)
from rag_pipeline import chunk_text, embed_chunks, synthesize_master_md

try:
    from prompts import MASTER_MD_SYSTEM
except ImportError:
    from prompts_example import MASTER_MD_SYSTEM


def course_id_to_label(course_id: str) -> str:
    return " ".join(w.capitalize() for w in course_id.replace("-", " ").split())


def _display_name(filename: str) -> str:
    base = filename.rsplit(".", 1)[0]
    return base.replace("_", " ").replace("-", " ").strip()


def index_library_file(
    db,
    mistral_client: Any,
    course_id: str,
    filename: str,
    data: bytes,
    subject: str,
) -> dict:
    """One file → library_documents + library_chunks (student chat RAG)."""
    doc_id, db_err = lib_create_document(
        filename=filename,
        display_name=_display_name(filename),
        subject=subject,
        description=f"SKEMA · {subject}",
        file_size=len(data),
        course_id=course_id,
    )
    if not doc_id:
        return {"filename": filename, "status": "error", "error": db_err or "DB create failed"}

    try:
        text = extract_text(filename, data)
        if not text.strip():
            lib_update_document_error(doc_id, "No text extracted")
            return {"filename": filename, "status": "error", "error": "No text extracted"}

        chunks = chunk_text(text, filename, doc_id)
        chunks = embed_chunks(mistral_client, chunks)
        embedded_count = sum(1 for c in chunks if c.get("embedding"))

        master_md = synthesize_master_md(mistral_client, text, MASTER_MD_SYSTEM)
        lib_save_chunks(doc_id, chunks)
        lib_update_document_ready(
            doc_id=doc_id,
            master_md=master_md,
            chunk_count=embedded_count,
            word_count=len(text.split()),
        )
        return {
            "filename": filename,
            "doc_id": doc_id,
            "status": "indexed",
            "chunk_count": embedded_count,
            "word_count": len(text.split()),
        }
    except Exception as e:
        lib_update_document_error(doc_id, str(e)[:200])
        return {"filename": filename, "status": "error", "error": str(e)}


def ingest_course_unified(
    db,
    mistral_client: Any,
    course_id: str,
    uploaded: Optional[list[tuple[str, bytes]]] = None,
) -> dict:
    """
    Single pipeline: content/skema/{courseId}/ (+ optional uploads)
      → library_documents + chunks (student picker + chat)
      → concepts + concept_relations (knowledge graph)
    """
    folder = course_content_dir(course_id)
    file_paths = list_course_files(course_id)
    subject = course_id_to_label(course_id)

    if not lib_course_id_column_ready():
        raise ValueError(
            "Missing library_documents.course_id — run supabase/migrations/p3_unified_course_ingest.sql "
            "(python3 scripts/apply_p3_migration.py or Supabase SQL Editor) then re-run ingest.",
        )

    # Replace prior ingest for this course
    lib_delete_documents_for_course(course_id)
    delete_course_graph(db, course_id)

    library_results: list[dict] = []
    for path in file_paths:
        print(f"[ingest] library: {path.name}")
        library_results.append(
            index_library_file(
                db, mistral_client, course_id, path.name, path.read_bytes(), subject,
            ),
        )

    if uploaded:
        for fname, data in uploaded:
            if data:
                print(f"[ingest] library (upload): {fname}")
                library_results.append(
                    index_library_file(
                        db, mistral_client, course_id, fname, data, subject,
                    ),
                )

    indexed = [r for r in library_results if r.get("status") == "indexed"]
    if not indexed and not file_paths and not uploaded:
        raise ValueError(
            f"No content for '{course_id}'. Add files to {folder} or POST with uploads.",
        )

    # Knowledge graph from combined course text
    text, source_names = load_course_text(course_id)
    if uploaded:
        for fname, data in uploaded:
            try:
                chunk = extract_text(fname, data)
            except ValueError:
                continue
            if chunk:
                text += f"\n\n--- {fname} ---\n\n{chunk}"
                source_names.append(fname)

    if not text.strip():
        raise ValueError(f"Files found but no extractable text for '{course_id}'.")

    print(f"[ingest] knowledge graph for {course_id}...")
    graph_data = extract_graph_from_text(mistral_client, text, course_id)
    label_to_id = insert_concepts(db, course_id, graph_data["concepts"])
    rel_count = insert_relations(db, label_to_id, graph_data["relations"])
    pending = count_pending_relations(db, course_id)
    graph = get_course_graph(db, course_id)

    return {
        "courseId": course_id,
        "subject": subject,
        "libraryIndexed": len(indexed),
        "libraryTotal": len(library_results),
        "libraryDocuments": indexed,
        "libraryErrors": [r for r in library_results if r.get("status") == "error"],
        "conceptsCount": len(graph_data["concepts"]),
        "relationsCount": rel_count,
        "pendingValidation": pending,
        "sourceFiles": source_names,
        "graph": graph,
    }
