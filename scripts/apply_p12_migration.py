#!/usr/bin/env python3
"""Apply P12 bilingual concept labels migration when SUPABASE_DB_URL is set."""

from __future__ import annotations

import os
import sys

from dotenv import load_dotenv

load_dotenv(".env.local")
load_dotenv()

MIGRATION = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "supabase", "migrations", "p12_concepts_bilingual.sql",
)


def main() -> int:
    db_url = os.getenv("SUPABASE_DB_URL") or os.getenv("DATABASE_URL")
    if not db_url:
        print("Set SUPABASE_DB_URL (postgres connection string) then re-run.")
        print("Or paste this file in Supabase → SQL Editor:")
        print(f"  {MIGRATION}")
        with open(MIGRATION) as f:
            print("\n--- SQL ---\n")
            print(f.read())
        return 1

    try:
        import psycopg2
    except ImportError:
        print("pip install psycopg2-binary then re-run")
        return 1

    with open(MIGRATION) as f:
        sql = f.read()

    conn = psycopg2.connect(db_url)
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute(sql)
        print("OK: p12_concepts_bilingual.sql applied")
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
