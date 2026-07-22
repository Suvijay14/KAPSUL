#!/usr/bin/env python3
"""Apply Wave 1 fiche migrations (p19-p21) when SUPABASE_DB_URL is set."""

from __future__ import annotations

import os
import sys

from dotenv import load_dotenv

load_dotenv(".env.local")
load_dotenv()

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIGRATIONS = [
    os.path.join(ROOT, "supabase", "migrations", name)
    for name in (
        "p19_fiche_signals_flag.sql",
        "p20_learning_events_payload.sql",
        "p21_retention_is_delayed.sql",
    )
]


def main() -> int:
    db_url = os.getenv("SUPABASE_DB_URL") or os.getenv("DATABASE_URL")
    if not db_url:
        print("Set SUPABASE_DB_URL (postgres connection string) then re-run.")
        for path in MIGRATIONS:
            print(f"\n--- {os.path.basename(path)} ---\n")
            with open(path) as f:
                print(f.read())
        return 1

    try:
        import psycopg2
    except ImportError:
        print("pip install psycopg2-binary then re-run")
        return 1

    conn = psycopg2.connect(db_url)
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            for path in MIGRATIONS:
                with open(path) as f:
                    cur.execute(f.read())
                print(f"OK: {os.path.basename(path)} applied")
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
