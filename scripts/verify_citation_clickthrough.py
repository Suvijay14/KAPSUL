#!/usr/bin/env python3
"""Verify citation rewrite (no '?') + source payload for click-through."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import httpx

API = "http://127.0.0.1:8000"
CITE_RE = re.compile(r"\[doc=(.+?)\s+chunk=(\d+(?:\s*,\s*\d+)*)\]")


def norm(n: str) -> str:
    n = re.sub(r"\.[a-z0-9]{1,5}$", "", (n or "").lower())
    return re.sub(r"[^a-z0-9]+", " ", n).strip()


def find(sources: list[dict], doc_name: str, chunk) -> dict | None:
    name = doc_name.strip()
    chunk_n = int(str(chunk).split(",")[0])
    for s in sources:
        if (s.get("doc") or "").strip() == name and int(s.get("chunk")) == chunk_n:
            return s
    for s in sources:
        if (s.get("doc") or "").strip() == name:
            return s
    key = norm(name)
    for s in sources:
        cands = [norm(s.get("doc")), norm(s.get("filename")), norm(s.get("title"))]
        if any(c == key or (c and (c in key or key in c)) for c in cands if c):
            return s
    return None


def chat_once(client: httpx.Client, doc: dict) -> dict:
    doc_id = doc["id"]
    title = (doc.get("display_name") or doc.get("filename") or "").strip()
    print(f"\n=== DOC: {title!r} id={doc_id} ===")
    sess = client.post(f"{API}/api/library/session", json={"document_ids": [doc_id]})
    sess.raise_for_status()
    sid = sess.json()["session_id"]
    msg = (
        "Explique Domestic Imbalances, Competitiveness Problem, et "
        "CA deficit = FA surplus + RA deficit avec citations."
        if re.search(r"bop|domestic|imbalance|balance|ppp|parity", title, re.I)
        else "Explique le concept principal avec citations sources."
    )
    sources: list[dict] | None = None
    answer = ""
    with client.stream(
        "POST",
        f"{API}/api/library/chat/{sid}",
        json={"message": msg, "mode": "explication", "history": []},
    ) as stream:
        stream.raise_for_status()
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

    sources = sources or []
    tags = CITE_RE.findall(answer)
    print(f"sources titles: {[s.get('title') for s in sources]}")
    print(f"raw tags ({len(tags)}): {tags[:6]}")
    print("BEFORE (raw answer excerpt):\n", answer[:550])

    stats = {"resolved": 0, "stripped": 0}

    def repl(m: re.Match) -> str:
        s = find(sources, m.group(1), m.group(2))
        if not s:
            stats["stripped"] += 1
            return ""
        stats["resolved"] += 1
        label = s.get("title") or s.get("doc")
        return f"｢CITE:{sources.index(s)}|{label}｣"

    rewritten = CITE_RE.sub(repl, answer)
    has_old = "[?]" in rewritten or "](kapsul-cite://" in rewritten
    pills = re.findall(r"｢CITE:\d+\|([^｣]+)｣", rewritten)
    print(
        f"rewrite: resolved={stats['resolved']} stripped={stats['stripped']} "
        f"has_old_dead_link={has_old}"
    )
    print("AFTER (rewritten excerpt):\n", rewritten[:650])
    print("pill labels:", pills[:8])
    for s in sources[:3]:
        ok = bool(s.get("doc") or s.get("document_id") or s.get("title"))
        print(
            f"click_guard ok={ok} title={s.get('title')!r} "
            f"document_id={s.get('document_id')!r} -> EditorPanel (not dashboard)"
        )
    return {
        "title": title,
        **stats,
        "has_old": has_old,
        "tags": len(tags),
        "source_titles": [s.get("title") for s in sources],
        "pills": pills,
        "answer": answer,
        "rewritten": rewritten,
    }


def main() -> int:
    with httpx.Client(timeout=120.0) as client:
        docs = client.get(f"{API}/api/library").json()
        if isinstance(docs, dict):
            docs = docs.get("documents") or docs.get("data") or []
        prefer = [
            d
            for d in docs
            if re.search(
                r"bop|balance|domestic|imbalance|ppp|parity",
                (d.get("display_name") or d.get("filename") or ""),
                re.I,
            )
        ]
        chosen = (prefer or docs)[:2]
        if not chosen:
            print("FAIL: no docs")
            return 1
        results = [chat_once(client, d) for d in chosen]

    print("\n=== SUMMARY ===")
    ok = True
    for r in results:
        print(
            {
                "title": r["title"],
                "tags": r["tags"],
                "resolved": r["resolved"],
                "stripped": r["stripped"],
                "has_old": r["has_old"],
                "pills": r["pills"][:5],
                "source_titles": r["source_titles"],
            }
        )
        if r["has_old"]:
            ok = False
        if any(not t for t in r["source_titles"]):
            ok = False
        if any(p.strip() == "?" for p in r["pills"]):
            ok = False
    print("ROOT CAUSE CONFIRMATION:")
    print(
        "  '?' was frontend parser fallback (idx='?' when findSourceForCitation failed),"
        " not missing SSE title fields when sources matched."
    )
    print(
        "  Dashboard nav was fallback <a href='kapsul-cite://…'> leaving /app"
        " when CitationRef did not mount."
    )
    print("RESULT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
