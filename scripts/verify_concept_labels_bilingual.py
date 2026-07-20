#!/usr/bin/env python3
"""Verify bilingual Graph 1 coverage for a course (post-migration + backfill)."""

from __future__ import annotations

import json
import os
import sys

from dotenv import load_dotenv

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

COURSE = os.getenv("P2_COURSE_ID", "finance-internationale")


def main() -> int:
    from db import get_db
    from knowledge_graph_store import get_course_graph

    db = get_db()
    if not db:
        print("Supabase not configured")
        return 1

    try:
        graph = get_course_graph(db, COURSE)
    except Exception as exc:
        print(f"Failed to load graph: {exc}")
        print("Apply supabase/migrations/p12_concepts_bilingual.sql first.")
        return 1

    concepts = graph.nodes or []
    total = len(concepts)
    with_en = sum(1 for n in concepts if (n.label_en or "").strip())
    print(f"Course: {COURSE}")
    print(f"Total concepts: {total}")
    print(f"With label_en: {with_en}")
    print(f"Without label_en: {total - with_en}")
    print("\nSample:")
    for n in concepts[:5]:
        print(f"  FR: {n.label}")
        print(f"  EN: {n.label_en or '(missing)'}")
        print()

    payload = {
        "courseId": COURSE,
        "total": total,
        "withEnName": with_en,
        "withoutEnName": total - with_en,
        "concepts": [
            {"id": n.id, "label": n.label, "label_en": n.label_en}
            for n in concepts
        ],
    }
    print(json.dumps({"summary": {k: payload[k] for k in ("courseId", "total", "withEnName", "withoutEnName")}}, indent=2))
    return 0 if with_en > 0 else 2


if __name__ == "__main__":
    raise SystemExit(main())
