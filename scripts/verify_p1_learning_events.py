#!/usr/bin/env python3
"""
P1 verification — insert 5 LearningEvents and print the rows.
Run: python scripts/verify_p1_learning_events.py
Requires SUPABASE_URL + SUPABASE_SERVICE_KEY in .env.local
"""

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
from learning_event_models import LearningEventCreate  # noqa: E402
from learning_event_store import fetch_recent_learning_events, insert_learning_event  # noqa: E402

DEMO_USER = os.getenv("P1_VERIFY_USER_ID", "p1-verify-user")
DEMO_COURSE = "controle-de-gestion"


def main() -> int:
    db = get_db()
    if not db:
        print("FAIL: Supabase not configured (SUPABASE_URL + SUPABASE_SERVICE_KEY)")
        return 1

    samples = [
        LearningEventCreate(
            userId=DEMO_USER,
            courseId=DEMO_COURSE,
            activityType="explanation",
            targetType="course",
            targetId=DEMO_COURSE,
            freeTextAnswer="Qu'est-ce que le seuil de rentabilité ?",
            timeSpentSec=42,
        ),
        LearningEventCreate(
            userId=DEMO_USER,
            courseId=DEMO_COURSE,
            activityType="quiz",
            targetType="concept",
            targetId="seuil-de-rentabilite",
            score=1.0,
            attempts=1,
        ),
        LearningEventCreate(
            userId=DEMO_USER,
            courseId=DEMO_COURSE,
            activityType="quiz",
            targetType="concept",
            targetId="couts-fixes",
            score=0.0,
            attempts=2,
            hintsRequested=1,
        ),
        LearningEventCreate(
            userId=DEMO_USER,
            courseId=DEMO_COURSE,
            activityType="socratic",
            targetType="concept",
            targetId="marge-sur-cout-variable",
            freeTextAnswer="La marge couvre les coûts variables puis les fixes.",
            timeSpentSec=90,
        ),
        LearningEventCreate(
            userId=DEMO_USER,
            courseId=DEMO_COURSE,
            activityType="flashcard",
            targetType="notion",
            targetId="point-mort",
            score=1.0,
            timeSpentSec=8,
        ),
    ]

    print(f"Inserting {len(samples)} LearningEvents for user={DEMO_USER} course={DEMO_COURSE}…")
    created = []
    for i, event in enumerate(samples, 1):
        try:
            row = insert_learning_event(db, event)
            created.append(row)
            print(f"  [{i}] OK eventId={row.event_id} activityType={row.activity_type}")
        except Exception as e:
            print(f"  [{i}] FAIL {e}")
            print("\nIf columns are missing, apply supabase/migrations/p1_learning_events_contract.sql")
            return 1

    recent = fetch_recent_learning_events(db, DEMO_USER, limit=5, course_id=DEMO_COURSE)
    print("\n--- Last 5 rows (API shape) ---")
    print(json.dumps(
        [e.model_dump(by_alias=True, mode="json") for e in recent],
        indent=2,
        default=str,
    ))
    print(f"\nPASS: {len(created)} events written.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
