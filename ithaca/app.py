"""Ithaca's FastAPI surface.

r2: the smallest honest thing — load the schema on boot, expose the live
propositions. This proves `docker compose up` gives a stranger a running
Ithaca whose graph already enforces the ontology. Read-only for now; the
write/rerack/grief-cost surfaces come in later rotations.
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import db


@asynccontextmanager
async def lifespan(app: FastAPI):
    # On boot: ensure the graph exists with the ontology enforced.
    db.apply_schema()
    yield


app = FastAPI(
    title="Ithaca",
    description="The plan that cannot lie. See PHILOSOPHY.md — the metaphysics is the design.",
    version="0.0.1",
    lifespan=lifespan,
)


@app.get("/health")
def health() -> dict:
    """Liveness: is the graph reachable? Honest — if Postgres is down, this fails
    loudly rather than reporting a cached 'ok'."""
    with db.connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT 1")
        cur.fetchone()
    return {"status": "alive", "graph": "reachable"}


@app.get("/propositions")
def list_propositions() -> list[dict]:
    """Every proposition held in the graph, with its live prehension density —
    the mass that curves the planning space (PHILOSOPHY.md §1.3). Phase is read
    live; there is no stored 'status' to go stale (§7, the anti-lie guarantee)."""
    with db.connect() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT p.slug, p.content, p.kind, p.phase, p.confidence,
                   COALESCE(d.density, 0) AS prehension_density,
                   p.locked_by, p.locked_why
              FROM proposition p
              LEFT JOIN prehension_density d ON d.slug = p.slug
             ORDER BY prehension_density DESC, p.slug
            """
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]
