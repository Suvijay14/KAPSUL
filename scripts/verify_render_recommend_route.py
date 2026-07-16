#!/usr/bin/env python3
"""Post-deploy: verify recommend route + P95 on production."""
from __future__ import annotations

import os
import statistics
import sys
import time
import uuid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

import httpx
from auth import register_user

API = os.getenv("PROD_SMOKE_API", "https://kapsul-one.vercel.app")
RENDER = os.getenv("PROD_RENDER_API", "https://kapsul.onrender.com")
CONCEPT = "5202e746-fc3a-47ec-9aeb-5168841fe169"


def main() -> int:
    for host in (RENDER, API):
        r = httpx.post(
            f"{host}/api/chat/recommend-next-action",
            json={"concept_id": CONCEPT, "turn_id": "route-probe", "lang": "fr"},
            timeout=30,
        )
        print(f"POST {host} (no auth): HTTP {r.status_code}")
        print(r.text[:300])

    tag = uuid.uuid4().hex[:8]
    reg = register_user(
        f"render-route-{tag}@kapsul.test", "RenderRoute2026!", "Render Route", "SKEMA",
    )
    if not reg.get("success"):
        print("register failed:", reg)
        return 1
    headers = {"Authorization": f"Bearer {reg['token']}"}

    r0 = httpx.post(
        f"{API}/api/chat/recommend-next-action",
        json={"concept_id": CONCEPT, "turn_id": f"auth-{tag}", "lang": "fr"},
        headers=headers,
        timeout=30,
    )
    print(f"\nPOST {API} (authed): HTTP {r0.status_code}")
    print(r0.text[:600])

    latencies: list[float] = []
    generated_by: list[str] = []
    for i in range(20):
        t0 = time.perf_counter()
        r = httpx.post(
            f"{API}/api/chat/recommend-next-action",
            json={"concept_id": CONCEPT, "turn_id": f"p95-{tag}-{i}", "lang": "fr"},
            headers=headers,
            timeout=30,
        )
        latencies.append((time.perf_counter() - t0) * 1000)
        if r.status_code == 200:
            generated_by.append(r.json().get("generated_by") or "?")

    latencies.sort()
    p95 = latencies[max(0, int(len(latencies) * 0.95) - 1)]
    print(f"\nP95 endpoint latency (n=20): {p95:.0f}ms")
    print(f"min={min(latencies):.0f} max={max(latencies):.0f} mean={statistics.mean(latencies):.0f}")
    print(f"generated_by: {dict((g, generated_by.count(g)) for g in set(generated_by))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
