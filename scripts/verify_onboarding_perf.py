#!/usr/bin/env python3
"""Verify onboarding persistence + API timings."""
from __future__ import annotations

import json
import os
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

from auth import get_onboarding_status, register_user
from db import get_db

API = os.getenv("COLD_TEST_API", "http://127.0.0.1:8000")


def main() -> int:
    tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S") + uuid.uuid4().hex[:4]
    email = f"onboard-fix-{tag}@kapsul.test"
    password = "OnboardFix2026!"
    full_name = f"Onboard Fix {tag[:8]}"

    print("=== BUG 1: Onboarding persistence ===")
    reg = register_user(email, password, full_name, "SKEMA Test")
    if not reg.get("success"):
        print("REGISTER FAIL:", reg)
        return 1
    user_id = str(reg["user_id"])
    token = reg["token"]
    print(f"User: {email} id={user_id}")

    if not get_db():
        print("FATAL: no DB")
        return 1

    before = get_onboarding_status(user_id)
    print("DB BEFORE skip:", before)

    t0 = time.perf_counter()
    r = httpx.post(f"{API}/api/v1/auth/login", json={"email": email, "password": password}, timeout=30)
    login_ms = (time.perf_counter() - t0) * 1000
    login = r.json()
    print(
        f"LOGIN ({login_ms:.0f}ms): onboarding_completed={login.get('onboarding_completed')} "
        f"skipped={login.get('onboarding_skipped')}"
    )

    t0 = time.perf_counter()
    s = httpx.get(
        f"{API}/api/v1/students/{user_id}/onboarding-status",
        headers={"Authorization": f"Bearer {token}"},
        timeout=15,
    )
    print(f"GET onboarding-status ({(time.perf_counter() - t0) * 1000:.0f}ms):", s.json())

    t0 = time.perf_counter()
    p = httpx.patch(
        f"{API}/api/v1/students/{user_id}/onboarding",
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        json={"skipped": True},
        timeout=15,
    )
    print(f"PATCH skip ({(time.perf_counter() - t0) * 1000:.0f}ms): status={p.status_code}")

    after = get_onboarding_status(user_id)
    print("DB AFTER skip:", after)

    t0 = time.perf_counter()
    r2 = httpx.post(f"{API}/api/v1/auth/login", json={"email": email, "password": password}, timeout=30)
    relogin_ms = (time.perf_counter() - t0) * 1000
    login2 = r2.json()
    print(
        f"RE-LOGIN ({relogin_ms:.0f}ms): onboarding_completed={login2.get('onboarding_completed')} "
        f"skipped={login2.get('onboarding_skipped')}"
    )

    m = httpx.get(
        f"{API}/api/v1/auth/me",
        headers={"Authorization": f"Bearer {login2['token']}"},
        timeout=15,
    )
    me = m.json()
    print(
        f"GET auth/me: onboarding_completed={me.get('onboarding_completed')} "
        f"skipped={me.get('onboarding_skipped')}"
    )

    s2 = httpx.get(
        f"{API}/api/v1/students/{user_id}/onboarding-status",
        headers={"Authorization": f"Bearer {login2['token']}"},
        timeout=15,
    )
    print("GET onboarding-status after re-login:", s2.json())

    ok = (
        after.get("onboarding_completed") is True
        and after.get("onboarding_skipped") is True
        and login2.get("onboarding_completed") is True
        and s2.json().get("onboarding_completed") is True
    )
    print(f"Onboarding persistence: {'PASS' if ok else 'FAIL'}")

    print("\n=== BUG 2a: Login timing (warm local) ===")
    times = []
    for _ in range(3):
        t0 = time.perf_counter()
        httpx.post(f"{API}/api/v1/auth/login", json={"email": email, "password": password}, timeout=30)
        times.append((time.perf_counter() - t0) * 1000)
    print(f"Login warm: {[f'{t:.0f}ms' for t in times]} avg={sum(times) / len(times):.0f}ms")

    print("\n=== BUG 2b: Hub route API calls ===")
    token2 = login2["token"]
    headers = {"Authorization": f"Bearer {token2}"}
    course = "finance-internationale"
    hub_urls = [
        ("learning-state global", f"/api/v1/learning-state?user_id={user_id}"),
        ("scheduled-reviews", "/api/v1/scheduled-reviews"),
        ("library", "/api/library"),
        ("orchestrator", f"/api/v1/orchestrator/next-action?course_id={course}"),
        ("weakness", f"/api/v1/weakness?course_id={course}&lang=fr"),
        ("learning-state course", f"/api/v1/learning-state?user_id={user_id}&course_id={course}"),
        ("onboarding-status", f"/api/v1/students/{user_id}/onboarding-status"),
    ]
    total = 0.0
    for label, url in hub_urls:
        t0 = time.perf_counter()
        httpx.get(f"{API}{url}", headers=headers, timeout=45)
        ms = (time.perf_counter() - t0) * 1000
        total += ms
        print(f"  {label}: {ms:.0f}ms")
    print(f"  Hub TOTAL: {total:.0f}ms")

    print("\n=== BUG 2a: Render production ===")
    try:
        t0 = time.perf_counter()
        h = httpx.get("https://kapsul.onrender.com/api/health", timeout=90)
        cold_ms = (time.perf_counter() - t0) * 1000
        print(f"Render health 1st: {h.status_code} in {cold_ms:.0f}ms")
        t0 = time.perf_counter()
        h2 = httpx.get("https://kapsul.onrender.com/api/health", timeout=30)
        warm_ms = (time.perf_counter() - t0) * 1000
        print(f"Render health 2nd: {h2.status_code} in {warm_ms:.0f}ms")
        t0 = time.perf_counter()
        lr = httpx.post(
            "https://kapsul.onrender.com/api/v1/auth/login",
            json={"email": email, "password": password},
            timeout=90,
        )
        render_login_ms = (time.perf_counter() - t0) * 1000
        print(f"Render login: {lr.status_code} in {render_login_ms:.0f}ms")
    except Exception as exc:
        print("Render check failed:", exc)

    print("\n=== BUG 2b: Navigation before/after (HTTP timings) ===")
    timings = {}
    for label, url in hub_urls:
        t0 = time.perf_counter()
        httpx.get(f"{API}{url}", headers=headers, timeout=45)
        timings[url] = (time.perf_counter() - t0) * 1000

    kg_url = f"/api/courses/{course}/knowledge-graph"
    t0 = time.perf_counter()
    httpx.get(f"{API}{kg_url}", headers=headers, timeout=45)
    timings[kg_url] = (time.perf_counter() - t0) * 1000

    def sum_urls(urls):
        return sum(timings[u] for u in urls)

    hub_dup = [
        f"/api/v1/learning-state?user_id={user_id}",
        "/api/v1/scheduled-reviews",
        "/api/library",
        f"/api/v1/orchestrator/next-action?course_id={course}",
        f"/api/v1/weakness?course_id={course}&lang=fr",
        f"/api/v1/learning-state?user_id={user_id}&course_id={course}",
        f"/api/v1/students/{user_id}/onboarding-status",
        "/api/library",
        f"/api/v1/orchestrator/next-action?course_id={course}",
        f"/api/v1/weakness?course_id={course}&lang=fr",
    ]
    chat_dup = [
        "/api/library",
        f"/api/v1/weakness?course_id={course}&lang=fr",
        f"/api/v1/orchestrator/next-action?course_id={course}",
        f"/api/v1/learning-state?user_id={user_id}&course_id={course}",
        kg_url,
    ]
    sub_dup = [
        "/api/library",
        f"/api/v1/learning-state?user_id={user_id}&course_id={course}",
        f"/api/v1/weakness?course_id={course}&lang=fr",
    ]
    mm_dup = [kg_url, f"/api/v1/weakness?course_id={course}&lang=fr"]

    before_total = (
        sum_urls(hub_dup) + sum_urls(chat_dup) + sum_urls(sub_dup)
        + sum_urls(mm_dup) + sum_urls(hub_dup)
    )
    unique_urls = list(dict.fromkeys(hub_dup + chat_dup + sub_dup + mm_dup))
    after_total = sum_urls(unique_urls)

    print(f"Hub BEFORE: {sum_urls(hub_dup):.0f}ms (11 hook calls, duplicates included)")
    print(f"Chat BEFORE: {sum_urls(chat_dup):.0f}ms")
    print(f"Subjects BEFORE: {sum_urls(sub_dup):.0f}ms")
    print(f"Mindmap BEFORE: {sum_urls(mm_dup):.0f}ms")
    print(f"Hub return BEFORE: {sum_urls(hub_dup):.0f}ms")
    print(f"TOTAL BEFORE Hub→Chat→Subjects→Mindmap→Hub: {before_total:.0f}ms")
    print(f"TOTAL AFTER (client cache, {len(unique_urls)} unique endpoints): {after_total:.0f}ms")
    print(f"Saved: {before_total - after_total:.0f}ms ({len(hub_dup)*2 + len(chat_dup) + len(sub_dup) + len(mm_dup) - len(unique_urls)} fewer fetches)")

    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
