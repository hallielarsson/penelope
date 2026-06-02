"""Postgres connection + schema bootstrap for Penelope.

Standalone: Penelope owns its own Postgres graph. No rhizome, no `edge`. The
DSN comes from the environment (docker-compose wires it); on boot we apply
db/schema.sql idempotently so a stranger's `docker compose up` lands a graph
with the ontology already enforced (the no-`is` check constraint, the phases,
corrigible-salt).
"""
from __future__ import annotations

import os
import pathlib

import psycopg

# db/schema.sql lives one level up from this package.
SCHEMA_PATH = pathlib.Path(__file__).resolve().parent.parent / "db" / "schema.sql"


def dsn() -> str:
    """Connection string from the environment, with a local-dev default.
    Prefers PENELOPE_DATABASE_URL; falls back to the legacy ITHACA_DATABASE_URL
    so an existing deployment doesn't break on the rename."""
    return (
        os.environ.get("PENELOPE_DATABASE_URL")
        or os.environ.get("ITHACA_DATABASE_URL")
        or "postgresql://penelope:penelope@localhost:5432/penelope"
    )


def connect() -> psycopg.Connection:
    return psycopg.connect(dsn())


def apply_schema() -> None:
    """Idempotently apply db/schema.sql. Safe to call on every boot — the schema
    is all CREATE ... IF NOT EXISTS / CREATE OR REPLACE."""
    sql = SCHEMA_PATH.read_text()
    with connect() as conn, conn.cursor() as cur:
        cur.execute(sql)
        conn.commit()
