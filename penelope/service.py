"""The service layer — the one door between the app and the storage grammar.

Hallie's keystone (rem-architecture-hallie-the-keystone): the cutover to the spike
one-table grammar does NOT happen by rewriting inline SQL across ~18 endpoints (that
re-scatters the grammar — the duplicated-logic bug class, one level up). It happens by
putting THIS layer between the endpoints and the storage. Endpoints call
`service.board(observer)`; the service speaks occasion-grammar; the schema becomes ONE
swappable thing behind ONE interface.

Why this is the debt-free native path (rem-cutover-path-decided-hallie-native):
  - endpoints go thin — no SQL in a call-site means the death-mask debt can't live there;
  - the grammar gets ONE home (phase_at, reads_as_open_miss, the occasion reads), not 18
    copies that drift;
  - the cutover is ONE swap (`SCHEMA` below), reversible + atomic + no split-brain;
  - it ENFORCES modality-read-not-stored: every read goes through the spike resolvers, so
    nothing can read a stale stored column — there is one door, and the door reads live.

The spike SQL functions ARE the service interface, in the DB: board_card / phase_at /
reads_as_open_miss / yield_at / landings_on / prehend / dissolve. This module is the thin
typed Python wrapper over them. We grow it one method at a time (the native cutover is
incremental); each method is verified before the next. `public` stays intact as the
recoverable safety net throughout — supersedes-not-delete, no Year-Zero.
"""
from __future__ import annotations

import psycopg

from . import db

# THE SWAP POINT. Today the live app still reads `public` via the legacy engines; this
# service reads the one-table grammar from `SCHEMA`. When every endpoint has moved onto
# the service, flipping the whole app's grammar is changing this one string (and the
# write path) — not touching call-sites. `public` is never dropped; it remains the
# fallback and the audit trail.
SCHEMA = "spike"


def board(conn: psycopg.Connection, observer: str | None = None) -> list[dict]:
    """The board, read in the one-table grammar from `observer`'s frame. Every modal
    quality — phase, role, yield, contested, open-miss-ness — is COMPUTED at the
    prehension by spike.board_card(), never read off a stored column. The same occasion
    reads a different phase to a different observer, because phase is a fact about the
    prehension, not the node (§7, the anti-lie guarantee, made structural).

    This is the pattern exemplar for the whole service layer: the endpoint hands us only
    the observer; we return rendered rows; no SQL and no grammar leaks into the call-site.
    """
    with conn.cursor() as cur:
        cur.execute(f"SELECT * FROM {SCHEMA}.board_card(%s)", (observer,))
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]


def occasion_count(conn: psycopg.Connection) -> int:
    """How many occasions the grammar holds — a tiny read that proves the service is
    pointed at a live, populated schema (used by the health/readiness check)."""
    with conn.cursor() as cur:
        cur.execute(f"SELECT count(*) FROM {SCHEMA}.occasion")
        return int(cur.fetchone()[0])


def reachable(conn: psycopg.Connection) -> bool:
    """Is the service's schema present AND reachable by this connection's role? Mirrors
    the honest-empty guard the /spike/board endpoint already uses, so the service degrades
    to 'not yet' rather than a 500 if the grammar isn't there for this role."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT has_schema_privilege(current_user, %s, 'USAGE') "
            "  FROM information_schema.schemata WHERE schema_name = %s",
            (SCHEMA, SCHEMA),
        )
        row = cur.fetchone()
        return bool(row and row[0])
