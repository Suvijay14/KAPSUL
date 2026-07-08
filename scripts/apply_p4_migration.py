#!/usr/bin/env python3
"""Apply P4 interpretation layer migration when SUPABASE_DB_URL is set."""

from __future__ import annotations

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

MIGRATION = os.path.join(
    ROOT, "supabase", "migrations", "p4_interpretation_layer.sql",
)


def main() -> int:
    db_url = os.getenv("SUPABASE_DB_URL") or os.getenv("DATABASE_URL")
    if not db_url:
        print("Set SUPABASE_DB_URL to apply migration via psql, or paste SQL in Supabase editor:")
        print(MIGRATION)
        return 1

    import psycopg2

    with open(MIGRATION, encoding="utf-8") as f:
        sql = f.read()
    conn = psycopg2.connect(db_url)
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute(sql)
        print("OK: p4_interpretation_layer.sql applied")
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
