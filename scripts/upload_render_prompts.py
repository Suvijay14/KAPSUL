#!/usr/bin/env python3
"""Upload local prompts.py to Render as secret file prompts.py (Option D).

Requires:
  RENDER_API_KEY — from Render Dashboard → Account Settings → API Keys
  RENDER_SERVICE_ID — optional; auto-resolved from RENDER_SERVICE_NAME (default kapsul-api)
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import httpx

API = "https://api.render.com/v1"
SERVICE_NAME = os.getenv("RENDER_SERVICE_NAME", "kapsul-api")


def _service_id(client: httpx.Client) -> str:
    sid = os.getenv("RENDER_SERVICE_ID", "").strip()
    if sid:
        return sid
    cursor = ""
    while True:
        params = {"limit": 100}
        if cursor:
            params["cursor"] = cursor
        res = client.get(f"{API}/services", params=params)
        res.raise_for_status()
        payload = res.json()
        for item in payload:
            svc = item.get("service") or item
            if svc.get("name") == SERVICE_NAME:
                return svc["id"]
        cursor = payload[-1].get("cursor") if payload else ""
        if not cursor:
            break
    raise SystemExit(f"Render service not found: {SERVICE_NAME}")


def main() -> int:
    api_key = os.getenv("RENDER_API_KEY", "").strip()
    if not api_key:
        print("Set RENDER_API_KEY (Render Dashboard → Account → API Keys)", file=sys.stderr)
        return 1

    prompts_path = Path(os.getenv("KAPSUL_PROMPTS_PATH", "prompts.py"))
    if not prompts_path.is_file():
        print(f"Missing {prompts_path} — copy from prompts_example.py locally first", file=sys.stderr)
        return 1

    content = prompts_path.read_text(encoding="utf-8")
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}

    with httpx.Client(timeout=60.0, headers=headers) as client:
        service_id = _service_id(client)
        res = client.put(
            f"{API}/services/{service_id}/secret-files/prompts.py",
            json={"content": content},
        )
        if res.status_code not in (200, 201):
            print(f"Upload failed {res.status_code}: {res.text[:500]}", file=sys.stderr)
            return 1
        print(f"Uploaded prompts.py to service {SERVICE_NAME} ({service_id})")
        deploy = client.post(f"{API}/services/{service_id}/deploys")
        if deploy.status_code in (200, 201, 202):
            print("Triggered redeploy")
        else:
            print(f"Secret saved; redeploy manually if needed ({deploy.status_code})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
