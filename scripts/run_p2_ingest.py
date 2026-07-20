#!/usr/bin/env python3
"""Unified course ingest: content/skema/{courseId}/ → library + knowledge graph."""

from __future__ import annotations

import json
import os
import sys

from dotenv import load_dotenv

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from mistralai.client import Mistral
from db import get_db
from db_library import lib_course_id_column_ready
from knowledge_graph_ingest import ingest_course, list_course_files

COURSE = os.getenv("P2_COURSE_ID", "finance-internationale")


def main() -> int:
    files = list_course_files(COURSE)
    print(f"Course: {COURSE}")
    print(f"Files ({len(files)}):")
    for f in files:
        print(f"  - {f.name}")

    if not files:
        print("No files to ingest.")
        return 1

    api_key = os.getenv("MISTRAL_API_KEY")
    if not api_key:
        print("MISTRAL_API_KEY missing in .env.local")
        return 1

    db = get_db()
    if not db:
        print("Supabase not configured")
        return 1

    if not lib_course_id_column_ready():
        print("P3 migration required before unified ingest.")
        print("Run: python3 scripts/apply_p3_migration.py")
        print("Or paste supabase/migrations/p3_unified_course_ingest.sql in Supabase SQL Editor.")
        return 1

    client = Mistral(
        api_key=api_key,
        timeout_ms=int(os.getenv("MISTRAL_TIMEOUT_MS", "600000")),
    )

    print("\nRunning unified ingest (library + graph — may take several min for many decks)...")
    result = ingest_course(db, client, COURSE)
    summary = result["summary"]
    graph = result["graph"]

    print("\n=== INGEST SUMMARY ===")
    print(json.dumps(summary, indent=2, default=str))
    print(f"\nLibrary: {summary.get('libraryIndexed', 0)}/{summary.get('libraryTotal', 0)} documents indexed")
    if summary.get("libraryErrors"):
        print("Library errors:")
        for err in summary["libraryErrors"]:
            print(f"  - {err.get('filename')}: {err.get('error')}")
    print(f"\n=== CONCEPTS ({len(graph.nodes)}) ===")
    for n in graph.nodes:
        en = f" / {n.label_en}" if getattr(n, "label_en", None) else ""
        print(f"  · {n.label}{en} ({n.type})")
    print(f"\n=== RELATIONS ({len(graph.edges)}) ===")
    for e in graph.edges:
        print(
            f"  · {e.source_label} —[{e.relation_type}]→ {e.target_label}"
            f" [{e.validation_status}]",
        )
    print("\nPASS: graph written to Supabase.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
