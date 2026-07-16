#!/usr/bin/env python3
"""Verify RAG citation payload includes real titles + tag format."""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env.local")
load_dotenv(ROOT)

API = os.getenv("KAPSUL_API_BASE", "http://127.0.0.1:8000").rstrip("/")
EMAIL = os.getenv("KAPSUL_SMOKE_EMAIL") or os.getenv("SMOKE_EMAIL")
PASSWORD = os.getenv("KAPSUL_SMOKE_PASSWORD") or os.getenv("SMOKE_PASSWORD")
SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_ANON = os.getenv("SUPABASE_ANON_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY", "")

# Live model output may include spaces in FILENAME and comma lists in chunk.
CITE_RE = re.compile(r"\[doc=(.+?)\s+chunk=(\d+(?:\s*,\s*\d+)*)\]")


def auth_headers() -> dict:
    if not (EMAIL and PASSWORD and SUPABASE_URL and SUPABASE_ANON):
        return {}
    r = httpx.post(
        f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
        headers={"apikey": SUPABASE_ANON, "Content-Type": "application/json"},
        json={"email": EMAIL, "password": PASSWORD},
        timeout=30,
    )
    r.raise_for_status()
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def main() -> int:
    headers = auth_headers()
    headers["Content-Type"] = "application/json"

    with httpx.Client(timeout=120.0, headers=headers) as client:
        lib = client.get(f"{API}/api/library")
        print(f"1. LIBRARY: {lib.status_code}")
        lib.raise_for_status()
        docs = lib.json()
        if isinstance(docs, dict):
            docs = docs.get("documents") or docs.get("data") or []
        if not docs:
            print("FAIL: no library documents")
            return 1
        doc = docs[0]
        doc_id = doc["id"]
        expected_title = (doc.get("display_name") or doc.get("filename") or "").strip()
        print(f"   using doc_id={doc_id}")
        print(f"   expected_title={expected_title!r}")

        sess = client.post(f"{API}/api/library/session", json={"document_ids": [doc_id]})
        print(f"2. SESSION: {sess.status_code}")
        sess.raise_for_status()
        session_id = sess.json()["session_id"]
        print(f"   session_id={session_id}")

        with client.stream(
            "POST",
            f"{API}/api/library/chat/{session_id}",
            json={
                "message": "Explique brièvement le concept principal du document en citant tes sources.",
                "mode": "explication",
                "history": [],
            },
        ) as stream:
            print(f"3. CHAT: {stream.status_code}")
            stream.raise_for_status()
            sources = None
            answer = ""
            for line in stream.iter_lines():
                if not line.startswith("data: "):
                    continue
                payload = line[6:]
                if payload.strip() == "[DONE]":
                    break
                try:
                    data = json.loads(payload)
                except json.JSONDecodeError:
                    continue
                if "sources" in data:
                    sources = data["sources"]
                if "token" in data:
                    answer += data["token"]

    print("\n--- SSE sources ---")
    print(json.dumps(sources, ensure_ascii=False, indent=2)[:2000])
    print("\n--- answer excerpt ---")
    print(answer[:800])
    print("\n--- citation tags in answer ---")
    tags = CITE_RE.findall(answer)
    print(tags[:10] if tags else "(none found)")

    ok = True
    if not sources:
        print("FAIL: no sources in SSE")
        ok = False
    else:
        for i, s in enumerate(sources):
            title = (s.get("title") or "").strip()
            doc_name = (s.get("doc") or "").strip()
            print(f"source[{i}] title={title!r} doc={doc_name!r} document_id={s.get('document_id')!r}")
            if not title:
                print(f"FAIL: source[{i}] missing title")
                ok = False
            if title.startswith("Source "):
                print(f"FAIL: source[{i}] still placeholder title")
                ok = False
            if expected_title and title != expected_title and doc_name != expected_title:
                # Title should be display_name; doc may be filename — either is real metadata.
                if title != doc_name and not s.get("document_id"):
                    print(f"WARN: title/doc mismatch vs library display_name={expected_title!r}")

    if tags:
        print(f"OK: confirmed raw tag format [doc=FILENAME chunk=N] — {len(tags)} tag(s)")
    else:
        print("WARN: model answer had no [doc=… chunk=N] tags (sources panel still testable)")

    # Frontend rewrite smoke (local import of regex only)
    sample = "Foo [doc=Finance_ch3.pdf chunk=2] bar"
    rewritten = CITE_RE.sub(r"[\2](kapsul-cite://\1/\2)", sample)
    print(f"rewrite smoke: {sample!r} -> {rewritten!r}")
    if "kapsul-cite://" not in rewritten:
        ok = False

    print("\nRESULT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
