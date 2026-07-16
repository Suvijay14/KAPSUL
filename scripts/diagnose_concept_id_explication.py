#!/usr/bin/env python3
"""
Part 3: Pull 10 real explication turns and classify A (honest null) vs B (missed match).
STOP — diagnosis only, no interpretation fixes.
"""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

from db import get_db
from interpretation_layer import (
    load_graph_context,
    match_concepts,
    resolve_course_id_from_documents,
)
from server import client

THRESHOLD_NOTE = (
    "Gate: match_concepts returns [] when match_confidence=='low' OR no ids; "
    "interpret_chat_turn sets concept_id=null when not concept_ids OR match_confidence=='low'."
)


def _best_course_concept_match(message: str, concepts: list[dict]) -> tuple[str | None, str]:
    """Heuristic: does any course concept label appear in the question?"""
    msg = (message or "").lower()
    hits = []
    for c in concepts:
        label = (c.get("label") or "").strip().lower()
        if not label or len(label) < 4:
            continue
        if label in msg or any(w in msg for w in label.split() if len(w) > 4):
            hits.append(c)
    if not hits:
        return None, "none"
    return hits[0].get("id"), hits[0].get("label") or ""


def main() -> int:
    db = get_db()
    if not db:
        print("FATAL: Supabase not configured")
        return 1

    print(THRESHOLD_NOTE)
    print()

    events = (
        db.table("learning_events")
        .select(
            "id,user_id,session_id,course_id,concept_id,concept_name,tutor_mode,"
            "classification,turn_id,created_at,misconception"
        )
        .eq("tutor_mode", "explication")
        .order("created_at", desc=True)
        .limit(30)
        .execute()
    ).data or []

    rows = []
    for ev in events:
        if len(rows) >= 10:
            break
        turn_id = ev.get("turn_id")
        session_id = ev.get("session_id")
        if not turn_id or not session_id:
            continue

        msgs = (
            db.table("student_messages")
            .select("role,content,turn_id")
            .eq("session_id", session_id)
            .eq("turn_id", turn_id)
            .eq("role", "user")
            .limit(1)
            .execute()
        ).data or []
        if not msgs:
            continue
        question = msgs[0].get("content") or ""

        sess = (
            db.table("student_sessions")
            .select("document_ids")
            .eq("id", session_id)
            .limit(1)
            .execute()
        ).data or []
        doc_ids = (sess[0].get("document_ids") if sess else None) or []
        course_id = ev.get("course_id") or resolve_course_id_from_documents(db, doc_ids)
        concepts, graph_source = load_graph_context(db, session_id, course_id)

        stored_confidence = None
        misc = ev.get("misconception")
        if misc and isinstance(misc, str):
            try:
                meta = json.loads(misc)
                stored_confidence = meta.get("match_confidence")
            except json.JSONDecodeError:
                pass

        rematch_ids, rematch_conf = match_concepts(client, question, concepts, [])
        heuristic_id, heuristic_label = _best_course_concept_match(question, concepts)

        returned_id = ev.get("concept_id")
        below_threshold = (
            rematch_conf == "low"
            or (not rematch_ids and rematch_conf != "high")
        )

        # A: no concept genuinely applies; B: course has match but interpretation missed
        if returned_id:
            classification = "matched"
        elif heuristic_id and rematch_conf in ("high", "medium") and rematch_ids:
            classification = "B"
        elif heuristic_id and not returned_id:
            classification = "B"
        else:
            classification = "A"

        rows.append({
            "question": question[:200],
            "course_id": course_id,
            "graph_concepts": len(concepts),
            "heuristic_match": heuristic_label or None,
            "returned_concept_id": returned_id,
            "returned_concept_name": ev.get("concept_name"),
            "rematch_confidence": rematch_conf,
            "rematch_ids": rematch_ids,
            "stored_match_confidence": stored_confidence,
            "below_threshold": below_threshold,
            "class": classification,
            "created_at": ev.get("created_at"),
        })

    if len(rows) < 10:
        print(f"WARNING: only found {len(rows)} turns with user message + turn_id")

    type_a = sum(1 for r in rows if r["class"] == "A")
    type_b = sum(1 for r in rows if r["class"] == "B")
    matched = sum(1 for r in rows if r["class"] == "matched")
    below = sum(1 for r in rows if r["below_threshold"])

    print("=== 10 RECENT EXPLICATION TURNS ===")
    for i, r in enumerate(rows, 1):
        print(f"\n--- Turn {i} ({r['created_at']}) ---")
        print(f"Question: {r['question']}")
        print(f"Course: {r['course_id']} ({r['graph_concepts']} concepts, graph)")
        print(f"Heuristic course match: {r['heuristic_match']}")
        print(f"Returned concept_id: {r['returned_concept_id']} ({r['returned_concept_name']})")
        print(f"Re-match confidence: {r['rematch_confidence']} ids={r['rematch_ids']}")
        print(f"Below threshold (low/empty): {r['below_threshold']}")
        print(f"Classification: {r['class']}")

    n = len(rows) or 1
    print("\n=== SUMMARY ===")
    print(f"Match threshold: confidence must not be 'low' and concept_ids non-empty")
    print(f"Fell below threshold (re-match): {below}/{len(rows)}")
    print(f"Type A (honest null): {type_a}/{len(rows)} = {type_a/n:.0%}")
    print(f"Type B (quality bug): {type_b}/{len(rows)} = {type_b/n:.0%}")
    print(f"Already matched: {matched}/{len(rows)} = {matched/n:.0%}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
