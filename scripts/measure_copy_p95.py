#!/usr/bin/env python3
"""Measure Mistral copy-only P95 and learning-state failure modes on production."""
from __future__ import annotations

import os
import statistics
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

import httpx

from auth import generate_token
from db import get_db
from recommendation_copy import RECOMMEND_COPY_TIMEOUT_S, generate_recommendation_copy
from server import client

API = os.getenv("PROD_SMOKE_API", "https://kapsul-one.vercel.app")
COURSE = os.getenv("P2_COURSE_ID", "finance-internationale")


def main() -> int:
    latencies: list[float] = []
    generated_by: list[str] = []
    for _ in range(20):
        t0 = time.perf_counter()
        out = generate_recommendation_copy(
            action="understand",
            reason_code="no_evidence",
            concept_name="Balance des paiements",
            evidence_summary="no learning_events yet",
            lang="fr",
            client=client,
        )
        latencies.append((time.perf_counter() - t0) * 1000)
        generated_by.append(out.get("generated_by") or "?")

    latencies.sort()
    p95 = latencies[max(0, int(len(latencies) * 0.95) - 1)]
    print("=== MISTRAL COPY-ONLY P95 (production Mistral API) ===")
    print(f"p95={p95:.0f}ms  RECOMMEND_COPY_TIMEOUT_S={RECOMMEND_COPY_TIMEOUT_S}")
    print(f"min={min(latencies):.0f} max={max(latencies):.0f} mean={statistics.mean(latencies):.0f}")
    print(f"generated_by: {dict((g, generated_by.count(g)) for g in set(generated_by))}")
    print(
        f"copy p95 {'EXCEEDS' if p95 > RECOMMEND_COPY_TIMEOUT_S * 1000 else 'within'} "
        f"{RECOMMEND_COPY_TIMEOUT_S}s timeout",
    )

    db = get_db()
    if not db:
        print("\nNo DB for learning-state probe")
        return 0

    user_id = os.getenv("INTERPRET_TEST_USER", "e9462530-b30b-4c5c-8ecc-d8cb0680d1c3")
    res = (
        db.table("auth_tokens")
        .select("token")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    token = res.data[0]["token"] if res.data else generate_token()

    print("\n=== LEARNING-STATE OFFLINE PROBE (existing user) ===")
    print(f"user_id={user_id} course={COURSE}")
    for label, headers in [
        ("valid_token", {"Authorization": f"Bearer {token}"}),
        ("no_token", {}),
        ("bad_token", {"Authorization": "Bearer invalid-token-xyz"}),
    ]:
        r = httpx.get(
            f"{API}/api/v1/learning-state",
            params={"user_id": user_id, "course_id": COURSE},
            headers=headers,
            timeout=30,
        )
        print(f"{label}: HTTP {r.status_code}")
        print(f"  {r.text[:250]}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
