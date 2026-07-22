#!/usr/bin/env python3
"""Apply Wave 2 fiche migration (p22) when SUPABASE_DB_URL or SUPABASE_DB_PASSWORD is set."""

from __future__ import annotations

import os
import socket
import sys

from dotenv import load_dotenv

load_dotenv(".env.local")
load_dotenv()

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIGRATIONS = [
    os.path.join(ROOT, "supabase", "migrations", name)
    for name in ("p22_fiche_configurations.sql",)
]


def _project_ref() -> str | None:
    url = os.getenv("SUPABASE_URL", "")
    if "://" in url:
        host = url.split("://", 1)[1].split("/")[0]
        return host.split(".")[0] if host else None
    return None


def _resolve_db_url() -> str | None:
    direct = os.getenv("SUPABASE_DB_URL") or os.getenv("DATABASE_URL")
    if direct:
        return direct
    password = os.getenv("SUPABASE_DB_PASSWORD")
    ref = _project_ref()
    if not password or not ref:
        return None
    try:
        host = socket.getaddrinfo(f"db.{ref}.supabase.co", 5432)[0][4][0]
    except socket.gaierror:
        host = f"db.{ref}.supabase.co"
    user = f"postgres.{ref}"
    return f"postgresql://{user}:{password}@{host}:5432/postgres?sslmode=require"


def main() -> int:
    db_url = _resolve_db_url()
    if not db_url:
        print("Set SUPABASE_DB_URL or SUPABASE_DB_PASSWORD (+ SUPABASE_URL) then re-run.")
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
