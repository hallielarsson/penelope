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
    """Connect with the spike grammar as CANON (Hallie, 2026-06-09: "make the spike
    the main"). `search_path = spike, public` means every unqualified engine query
    (FROM proposition, FROM live_prehension, …) resolves against spike's COMPUTED
    compat views (db/spike_canon.sql) — the one-table occasion grammar, modality read
    at the prehension, not stored. `public` is the fallback for machinery not yet grown
    in-grammar (app_user/assignment, the git perishing linkage) and the superseded
    legacy tables — kept, not dropped (supersedes-not-delete §5). Flip this back to
    `public` alone to revert the whole cutover in one line."""
    conn = psycopg.connect(dsn())
    with conn.cursor() as cur:
        cur.execute("SET search_path TO spike, public")
    conn.commit()
    return conn


def apply_schema() -> None:
    """Idempotently apply db/schema.sql. Safe to call on every boot — the schema
    is all CREATE ... IF NOT EXISTS / CREATE OR REPLACE."""
    sql = SCHEMA_PATH.read_text()
    # the legacy schema is DDL on `public` (the superseded predecessor); apply it in
    # public, not under the spike-canon search_path (where the app role only has SELECT).
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SET search_path TO public")
        cur.execute(sql)
        conn.commit()
