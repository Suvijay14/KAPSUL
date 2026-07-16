#!/usr/bin/env python3
"""
Production smoke: GuidedActionCard chain via kapsul-one.vercel.app → Render.
Reports SSE turn meta, recommend-next-action status, learning-state failure mode.
"""
from __future__ import annotations

import json
import os
import statistics
import sys
import time
import uuid
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from dotenv import load_dotenv

load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()

import httpx

API = os.getenv("PROD_SMOKE_API", "https://kapsul-one.vercel.app")
RENDER = os.getenv("PROD_RENDER_API", "https://kapsul.onrender.com")
COURSE_ID = os.getenv("P2_COURSE_ID", "finance-internationale")
FRENCH_MSG = (
    "Explique-moi la balance des paiements et le risque de change, "
    "avec un exemple tiré du cours."
)


def _parse_sse(text: str) -> list[dict]:
    events = []
    for line in text.split("\n"):
        if not line.startswith("data: "):
            continue
        payload = line[6:].strip()
        if payload == "[DONE]":
            events.append({"_done": True})
            continue
        try:
            events.append(json.loads(payload))
        except json.JSONDecodeError:
            pass
    return events


def main() -> int:
    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    email = f"smoke-guided-{tag}@kapsul.test"
    password = "SmokeTest2026!"

    print(f"API base: {API}")
    print(f"Render direct: {RENDER}")

    with httpx.Client(timeout=120.0) as client:
        # Register
        reg = client.post(
            f"{API}/api/v1/auth/register",
            json={
                "email": email,
                "password": password,
                "full_name": f"Smoke {tag}",
                "school": "SKEMA",
            },
        )
        print(f"\n1. REGISTER: {reg.status_code}")
        if reg.status_code not in (200, 201):
            print(reg.text[:500])
            return 1
        token = reg.json().get("token")
        user_id = reg.json().get("user_id")
        headers = {"Authorization": f"Bearer {token}"}
        print(f"   user_id={user_id}")

        # Learning state (sidebar Offline probe)
        ls = client.get(
            f"{API}/api/v1/learning-state",
            params={"user_id": user_id, "course_id": COURSE_ID},
            headers=headers,
        )
        print(f"\n2. LEARNING-STATE (fresh user): {ls.status_code}")
        print(f"   body: {ls.text[:400]}")

        # Library docs + session
        lib = client.get(f"{API}/api/library", headers=headers, timeout=45)
        print(f"\n3. LIBRARY: {lib.status_code}")
        docs = lib.json().get("documents") or lib.json() if lib.status_code == 200 else []
        if isinstance(docs, dict):
            docs = docs.get("documents") or []
        doc_ids = [d["id"] for d in docs[:2] if d.get("id")]
        if not doc_ids:
            print("   No indexed docs — cannot start chat session")
            return 1

        sess = client.post(
            f"{API}/api/library/session",
            json={"document_ids": doc_ids},
            headers=headers,
        )
        print(f"\n4. LIBRARY SESSION: {sess.status_code}")
        session_id = sess.json().get("session_id")
        print(f"   session_id={session_id}")

        # French explication chat (SSE)
        t0 = time.perf_counter()
        with client.stream(
            "POST",
            f"{API}/api/library/chat/{session_id}",
            json={
                "message": FRENCH_MSG,
                "history": [],
                "enabled_sources": [],
                "mode": "explication",
                "response_time_ms": 8000,
                "session_duration_s": 30,
            },
            headers={**headers, "Content-Type": "application/json"},
        ) as stream:
            buf = ""
            for chunk in stream.iter_text():
                buf += chunk
        chat_ms = (time.perf_counter() - t0) * 1000
        sse = _parse_sse(buf)

        learning_events = [e for e in sse if e.get("learning_event")]
        turns = [e.get("turn") for e in sse if e.get("turn")]
        tokens = sum(1 for e in sse if e.get("token"))

        print(f"\n5. LIBRARY CHAT SSE ({chat_ms:.0f}ms, {tokens} tokens)")
        print(f"   learning_event count: {len(learning_events)}")
        if learning_events:
            le = learning_events[0]["learning_event"]
            print(f"   learning_event.turn_id: {le.get('turn_id')}")
            print(f"   learning_event.concept_id: {le.get('concept_id')}")
            print(f"   learning_event.classification: {le.get('classification')}")
        print(f"   turn events: {len(turns)}")
        if turns:
            print(f"   turn payload: {json.dumps(turns[0], ensure_ascii=False)}")

        turn_id = None
        concept_id = None
        if turns:
            turn_id = turns[0].get("turn_id")
            concept_id = turns[0].get("concept_id")
        elif learning_events:
            le = learning_events[0]["learning_event"]
            turn_id = le.get("turn_id")
            concept_id = le.get("concept_id")

        # recommend-next-action via Vercel proxy
        rec_status = None
        rec_body = None
        rec_ms = None
        if turn_id and concept_id:
            t1 = time.perf_counter()
            rec = client.post(
                f"{API}/api/chat/recommend-next-action",
                json={
                    "concept_id": concept_id,
                    "turn_id": turn_id,
                    "lang": "fr",
                    "course_id": COURSE_ID,
                },
                headers=headers,
            )
            rec_ms = (time.perf_counter() - t1) * 1000
            rec_status = rec.status_code
            rec_body = rec.text[:600]
            print(f"\n6. RECOMMEND-NEXT-ACTION (Vercel proxy): {rec_status} in {rec_ms:.0f}ms")
            print(f"   body: {rec_body}")
        else:
            print("\n6. RECOMMEND-NEXT-ACTION: SKIPPED (missing turn_id or concept_id)")
            print(f"   turn_id={turn_id} concept_id={concept_id}")

        # Render direct route check (post-fix deploy)
        route_probe = client.post(
            f"{RENDER}/api/chat/recommend-next-action",
            json={
                "concept_id": concept_id or "5202e746-fc3a-47ec-9aeb-5168841fe169",
                "turn_id": turn_id or str(uuid.uuid4()),
                "lang": "fr",
            },
            headers=headers,
        )
        print(f"\n7. RECOMMEND ROUTE PROBE (Render direct): {route_probe.status_code}")
        print(f"   body: {route_probe.text[:400]}")

        # P95 copy latency — 20 recommend calls with known concept
        concept_for_bench = concept_id or "5202e746-fc3a-47ec-9aeb-5168841fe169"
        latencies = []
        generated_by = []
        for i in range(20):
            t2 = time.perf_counter()
            r = client.post(
                f"{API}/api/chat/recommend-next-action",
                json={
                    "concept_id": concept_for_bench,
                    "turn_id": f"bench-{tag}-{i}",
                    "lang": "fr",
                },
                headers=headers,
            )
            latencies.append((time.perf_counter() - t2) * 1000)
            if r.status_code == 200:
                generated_by.append(r.json().get("generated_by"))
        latencies.sort()
        p95_idx = max(0, int(len(latencies) * 0.95) - 1)
        p95 = latencies[p95_idx] if latencies else 0
        print(f"\n8. RECOMMEND P95 LATENCY (n=20, full endpoint): {p95:.0f}ms")
        print(f"   min={min(latencies):.0f}ms max={max(latencies):.0f}ms mean={statistics.mean(latencies):.0f}ms")
        print(f"   generated_by mix: {dict((g, generated_by.count(g)) for g in set(generated_by))}")
        print(f"   RECOMMEND_COPY_TIMEOUT_S=4.0 → p95 {'EXCEEDS' if p95 > 4000 else 'within'} timeout")

        # Learning-state after chat (Offline reprobe)
        ls2 = client.get(
            f"{API}/api/v1/learning-state",
            params={"user_id": user_id, "course_id": COURSE_ID},
            headers=headers,
        )
        print(f"\n9. LEARNING-STATE (after chat): {ls2.status_code}")
        print(f"   body: {ls2.text[:400]}")

        # Card render verdict
        card_would_mount = bool(turn_id and concept_id)
        card_would_show = card_would_mount and rec_status == 200
        print("\n=== NETWORK SEQUENCE SUMMARY ===")
        print(json.dumps({
            "register": reg.status_code,
            "library_session": sess.status_code,
            "sse_tokens": tokens,
            "sse_turn_fired": len(turns) > 0,
            "turn_id": turn_id,
            "concept_id": concept_id,
            "recommend_status": rec_status,
            "recommend_ms": rec_ms,
            "card_gate_passes": card_would_mount,
            "card_would_render": card_would_show,
            "learning_state_after_chat": ls2.status_code,
            "recommend_p95_ms": round(p95),
        }, indent=2))

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
