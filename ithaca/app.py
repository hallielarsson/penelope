"""Ithaca's FastAPI surface.

r2: the smallest honest thing — load the schema on boot, expose the live
propositions. This proves `docker compose up` gives a stranger a running
Ithaca whose graph already enforces the ontology. Read-only for now; the
write/rerack/grief-cost surfaces come in later rotations.
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException

from . import db
from . import inertia as inertia_engine
from . import perishing as perishing_engine
from . import rerack as rerack_engine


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


@app.get("/inertia/{slug}")
def get_inertia(slug: str) -> dict:
    """One proposition's inertia as a live read (the gravity it exerts)."""
    with db.connect() as conn:
        try:
            i = inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no proposition: {slug}")
    return i.__dict__


@app.get("/grief-cost/{slug}")
def get_grief_cost(slug: str) -> dict:
    """What would it cost to grieve this proposition — declare it false and
    re-concresce everything that leaned on it? The transitive prehension closure,
    summed by inertia. Read this BEFORE you unlock/falsify (PHILOSOPHY.md §10).
    The differentiating feature: no substance tracker can answer this."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)  # 404 if the slug doesn't exist
        except KeyError:
            raise HTTPException(404, f"no proposition: {slug}")
        gc = inertia_engine.grief_cost(conn, slug)
    return {
        "slug": gc.slug,
        "dependents": gc.dependents,
        "total_inertia_to_grieve": gc.total_inertia,
        "heaviest": gc.heaviest,
    }


@app.post("/perishings/sync")
def sync_perishings() -> dict:
    """Ingest git history into the perishing table — close the commit⇄graph loop.
    Reads `Ithaca-serves:` trailers from commits and records each as a perishing.
    Idempotent. Returns how many rows were newly recorded."""
    with db.connect() as conn:
        recorded = perishing_engine.record(conn)
    return {"newly_recorded": recorded}


@app.get("/propositions/{slug}/commits")
def commits_for_proposition(slug: str) -> dict:
    """The commits (perishings) that contribute to this proposition, by lineage.
    The payoff of commit-as-salt: a live story shows the actual work that perished
    toward it — not a status field. (story-commits-rolled-to-prefigurement)"""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no proposition: {slug}")
        commits = perishing_engine.commits_for(conn, slug)
    return {"slug": slug, "commit_count": len(commits), "commits": commits}


@app.get("/rerack")
def get_rerack() -> dict:
    """Re-concresce all open stories against current salt — the central move
    (PHILOSOPHY.md §4.2). A PURE READ: never edits, only re-presents. This is the
    anti-lie property — the board is always a live query, so it cannot show a stale
    snapshot. Returns do-able-now (distance 0), concrescing (distance>0, nearest
    first), and invalidated (leaned on something dissolved)."""
    with db.connect() as conn:
        r = rerack_engine.rerack(conn)
    def dump(states):
        return [s.__dict__ for s in states]
    return {
        "do_able_now": dump(r.do_able_now),
        "concrescing": dump(r.concrescing),
        "invalidated": dump(r.invalidated),
    }
