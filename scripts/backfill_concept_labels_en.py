#!/usr/bin/env python3
"""
One-time backfill: translate concepts.label → concepts.label_en via Mistral.

Usage:
  python3 scripts/backfill_concept_labels_en.py finance-internationale
  python3 scripts/backfill_concept_labels_en.py --all
  python3 scripts/backfill_concept_labels_en.py finance-internationale --dry-run
"""

from __future__ import annotations

import argparse
import json
import os
import sys

from dotenv import load_dotenv

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
load_dotenv(os.path.join(ROOT, ".env.local"))
load_dotenv()


def _parse_translation_json(raw: str) -> list[dict]:
    text = (raw or "").strip()
    if "```json" in text:
        text = text.split("```json")[1].split("```")[0].strip()
    elif "```" in text:
        text = text.split("```")[1].split("```")[0].strip()
    data = json.loads(text)
    if isinstance(data, dict):
        return data.get("concepts") or data.get("items") or []
    return data if isinstance(data, list) else []


def translate_concepts_batch(mistral_client, concepts: list[dict]) -> dict[str, dict]:
    """Return concept_id → {label_en, definition_en?}."""
    if not concepts:
        return {}

    payload = [
        {
            "id": str(c["id"]),
            "label": c.get("label") or "",
            "definition_en": c.get("definition_en"),
        }
        for c in concepts
    ]
    prompt = f"""Translate these SKEMA course concept labels from French to concise standard English.
Keep domain terminology accurate (international finance / economics).

Input JSON:
{json.dumps(payload, ensure_ascii=False, indent=2)}

Return ONLY valid JSON (no markdown):
{{
  "concepts": [
    {{
      "id": "<same id>",
      "label_en": "English name",
      "definition_en": "Optional one-sentence English definition or null"
    }}
  ]
}}

Rules:
- label_en is required for every item
- Preserve ids exactly
- Short labels only — not paragraphs"""

    response = mistral_client.chat.complete(
        model=os.getenv("MISTRAL_SYNTHESIS_MODEL", "mistral-small-latest"),
        messages=[{"role": "user", "content": prompt}],
        max_tokens=2000,
        temperature=0.1,
    )
    parsed = _parse_translation_json(response.choices[0].message.content)
    out: dict[str, dict] = {}
    for item in parsed:
        cid = str(item.get("id") or "")
        label_en = (item.get("label_en") or "").strip()
        if cid and label_en:
            out[cid] = {
                "label_en": label_en,
                "definition_en": (item.get("definition_en") or "").strip() or None,
            }
    return out


def fetch_missing(db, course_id: str | None) -> list[dict]:
    q = db.table("concepts").select("id,course_id,label,label_en,definition_en")
    if course_id:
        q = q.eq("course_id", course_id)
    res = q.execute()
    rows = res.data or []
    return [r for r in rows if not (r.get("label_en") or "").strip()]


def backfill_course(db, mistral_client, course_id: str, *, dry_run: bool) -> dict:
    missing = fetch_missing(db, course_id)
    if not missing:
        return {"course_id": course_id, "updated": 0, "skipped": 0, "total": 0}

    translations = translate_concepts_batch(mistral_client, missing)
    updated = 0
    skipped = 0
    details: list[dict] = []

    for row in missing:
        cid = str(row["id"])
        hit = translations.get(cid)
        if not hit:
            skipped += 1
            details.append({"id": cid, "label": row.get("label"), "status": "no_translation"})
            continue
        patch = {"label_en": hit["label_en"]}
        if hit.get("definition_en") and not (row.get("definition_en") or "").strip():
            patch["definition_en"] = hit["definition_en"]
        details.append({
            "id": cid,
            "label": row.get("label"),
            "label_en": hit["label_en"],
            "status": "dry_run" if dry_run else "updated",
        })
        if not dry_run:
            db.table("concepts").update(patch).eq("id", cid).execute()
        updated += 1

    return {
        "course_id": course_id,
        "updated": updated,
        "skipped": skipped,
        "total": len(missing),
        "details": details,
    }


def list_course_ids(db) -> list[str]:
    res = db.table("concepts").select("course_id").execute()
    ids = sorted({str(r.get("course_id") or "") for r in (res.data or []) if r.get("course_id")})
    return ids


def main() -> int:
    parser = argparse.ArgumentParser(description="Backfill concepts.label_en via Mistral")
    parser.add_argument("course_id", nargs="?", default="finance-internationale")
    parser.add_argument("--all", action="store_true", help="Backfill every course with missing label_en")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    api_key = os.getenv("MISTRAL_API_KEY")
    if not api_key:
        print("MISTRAL_API_KEY missing")
        return 1

    from db import get_db
    from mistralai.client import Mistral

    db = get_db()
    if not db:
        print("Supabase not configured")
        return 1

    client = Mistral(
        api_key=api_key,
        timeout_ms=int(os.getenv("MISTRAL_TIMEOUT_MS", "120000")),
    )

    course_ids = list_course_ids(db) if args.all else [args.course_id]
    if not course_ids:
        print("No courses found in concepts table")
        return 1

    print(f"Backfill label_en — courses: {', '.join(course_ids)} dry_run={args.dry_run}")
    summaries = []
    for cid in course_ids:
        print(f"\n=== {cid} ===")
        result = backfill_course(db, client, cid, dry_run=args.dry_run)
        summaries.append(result)
        print(json.dumps({k: v for k, v in result.items() if k != "details"}, indent=2))
        for d in result.get("details") or []:
            print(f"  · {d.get('label')} → {d.get('label_en', '—')} [{d.get('status')}]")

    total_updated = sum(s["updated"] for s in summaries)
    print(f"\nDone — updated {total_updated} concept(s) across {len(course_ids)} course(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
