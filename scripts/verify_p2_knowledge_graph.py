#!/usr/bin/env python3
"""P2 verification — probe tables + report content folder status."""

from __future__ import annotations

import json
import os
import sys

from dotenv import load_dotenv

load_dotenv(".env.local")
load_dotenv()

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from db import get_db  # noqa: E402
from knowledge_graph_ingest import list_course_files, course_content_dir  # noqa: E402
from knowledge_graph_store import get_course_graph  # noqa: E402

COURSE_ID = "finance-internationale"


def main() -> int:
    db = get_db()
    if not db:
        print("FAIL: Supabase not configured")
        return 1

    try:
        db.table("concepts").select("id").limit(1).execute()
        print("OK: concepts table exists")
    except Exception as e:
        print(f"FAIL: concepts table — {e}")
        print("Apply supabase/migrations/p2_knowledge_graph.sql in Supabase SQL Editor")
        return 1

    folder = course_content_dir(COURSE_ID)
    files = list_course_files(COURSE_ID)
    print(f"\nContent folder: {folder}")
    if files:
        print(f"Found {len(files)} file(s):")
        for f in files:
            print(f"  - {f.name}")
    else:
        print("No SKEMA files yet — add PDF/DOCX/PPTX/MD to content/skema/finance-internationale/")
        print("Then: POST /api/courses/finance-internationale/ingest (authenticated)")

    graph = get_course_graph(db, COURSE_ID)
    print(f"\nGraph in DB: {len(graph.nodes)} concepts, {len(graph.edges)} relations")
    if graph.nodes:
        print("\nConcepts:")
        for n in graph.nodes[:20]:
            print(f"  · {n.label} ({n.type})")
        if graph.edges:
            print("\nRelations (pending validation shown):")
            for e in graph.edges[:15]:
                print(
                    f"  · {e.source_label} —[{e.relation_type}]→ {e.target_label}"
                    f" [{e.validation_status}]",
                )
        print("\nPASS: knowledge graph loaded from DB")
        return 0

    if not files:
        print("\nBLOCKED: P2 STEP 4 needs real SKEMA content + ingest run")
        return 2

    print("\nREADY: files present — run ingest endpoint to populate graph")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
