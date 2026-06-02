"""Penelope's FastAPI surface.

The backend thesis (r0–r5): load the schema on boot, expose the live graph.
`docker compose up` gives a stranger a running Penelope whose graph already
enforces the ontology (no-`is`, computed phase, corrigible salt).

r6 adds the read the human SEES (`GET /` → the force-directed board) and the
raw-remainder primitive: drop "this doesn't work right" in with no story, watch
it sit as grief until something divides into it.
"""
from __future__ import annotations

import pathlib
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import db
from . import inertia as inertia_engine
from . import perishing as perishing_engine
from . import rerack as rerack_engine
from . import remainders as remainder_engine
from . import focus as focus_engine

_STATIC = pathlib.Path(__file__).resolve().parent / "static"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # On boot: ensure the graph exists with the ontology enforced.
    db.apply_schema()
    yield


app = FastAPI(
    title="Penelope",
    description="The plan that cannot lie. See PHILOSOPHY.md — the metaphysics is the design.",
    version="0.1.0",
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


@app.get("/prehensions")
def list_prehensions() -> list[dict]:
    """The live prehensions — the edges that relate propositions (the only way
    they relate; no `is`). The board draws these as UML association lines so you
    can see what gathers what. Dissolved prehensions are omitted (currency IS
    being-prehended-now, §7)."""
    with db.connect() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT subject, predicate, object FROM live_prehension ORDER BY subject"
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


# ── the raw-remainder primitive (PHILOSOPHY §5.2) ──────────────────────────
# "This doesn't work right." Dropped in as primary signal, before it's theorized
# into a story or bugfix. The cheapest, most honest input the tool takes.

class RemainderIn(BaseModel):
    content: str                       # full text of the felt miss — never truncated
    reported_by: str | None = None


class ResolveIn(BaseModel):
    into_slug: str                     # the user-story / bugfix the remainder was divided into


class PromoteIn(BaseModel):
    title: str | None = None           # optional title for the bugfix story (defaults to "Fix: <content>")


class DeferIn(BaseModel):
    tier: str = "elder"                # 'elder' (New Jersey, unseen) | 'younger' (near backlog)
    snooze_days: int = 14              # for elder: how long until it kicks back to younger


@app.post("/remainders")
def drop_remainder(body: RemainderIn) -> dict:
    """Record a raw 'this doesn't work right' into the graph. No story required —
    the structure grows toward it later. Returns the slug it landed under."""
    with db.connect() as conn:
        slug = remainder_engine.drop(conn, body.content, body.reported_by)
    return {"slug": slug, "status": "open"}


@app.get("/remainders")
def list_remainders(include_resolved: bool = False, surfaced_only: bool = False) -> list[dict]:
    """The open remainders — raw misses still un-rested. Grief in the plan,
    rendered, not hidden. Includes each one's backlog tier (younger/elder/none).
    ?surfaced_only=true hides the elder ('New Jersey') ones until a tick surfaces
    them; ?include_resolved=true also shows what divided into what."""
    with db.connect() as conn:
        return remainder_engine.list_all(
            conn, include_resolved=include_resolved, surfaced_only=surfaced_only)


@app.post("/remainders/{slug}/resolve")
def resolve_remainder(slug: str, body: ResolveIn) -> dict:
    """A story or bugfix has divided into this remainder — record what, and rest
    it. The proposition it resolved into must already exist (no silent invention)."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, body.into_slug)  # 404 if target missing
        except KeyError:
            raise HTTPException(404, f"no proposition to resolve into: {body.into_slug}")
        ok = remainder_engine.resolve(conn, slug, body.into_slug)
        if not ok:
            raise HTTPException(404, f"no open remainder: {slug}")
    return {"slug": slug, "resolved_into": body.into_slug, "status": "rested"}


@app.post("/remainders/{slug}/promote")
def promote_remainder(slug: str, body: PromoteIn) -> dict:
    """Promote a raw remainder into a tracked BUGFIX story (the §5.2 'divides into'
    path, one click). Creates the bugfix, records bugfix --prehends--> remainder,
    and rests the remainder — so the miss isn't forgotten; its child is now live in
    the rerack. Returns the new bugfix slug."""
    with db.connect() as conn:
        bugfix = remainder_engine.promote(conn, slug, title=body.title)
        if bugfix is None:
            raise HTTPException(404, f"no open remainder: {slug}")
    return {"slug": slug, "promoted_to": bugfix, "status": "rested"}


@app.post("/remainders/{slug}/defer")
def defer_remainder(slug: str, body: DeferIn) -> dict:
    """Send a remainder to a backlog tier without authoring a story. 'elder' = the
    unseen future ('New Jersey'), hidden until snoozed long enough then kicked back
    to 'younger' (the near backlog) by a tick. So it isn't lost, just out of sight."""
    try:
        ok = False
        with db.connect() as conn:
            ok = remainder_engine.defer(conn, slug, tier=body.tier, snooze_days=body.snooze_days)
    except ValueError as e:
        raise HTTPException(422, str(e))
    if not ok:
        raise HTTPException(404, f"no open remainder: {slug}")
    return {"slug": slug, "backlog": body.tier, "status": "deferred"}


@app.post("/tick")
def tick() -> dict:
    """Advance the clock: elder ('New Jersey') remainders snoozed long enough kick
    back to the younger backlog to resurface. (The time mechanism; a pulse calls
    this.) Returns the slugs that just surfaced."""
    with db.connect() as conn:
        kicked = remainder_engine.tick(conn)
    return {"kicked_back": kicked, "count": len(kicked)}


@app.get("/focus/{slug}")
def focus(slug: str) -> dict:
    """'See this as graph' — the focused prehension graph around one card: itself
    centered, its grounds 2 hops UP (what it leans on), and the actual commit-events
    DOWN (what perished toward it, with their remainders). Click a neighbor to
    re-center. Git history ⇄ graph, in one picture."""
    with db.connect() as conn:
        try:
            return focus_engine.focus(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no proposition: {slug}")


# ── the read the human SEES (r6) ───────────────────────────────────────────
@app.get("/")
def board() -> FileResponse:
    """The force-directed board — Penelope made legible. Renders the rerack output
    as a gravity field: node mass = inertia, phase = visual temperature, do-able-now
    glows, invalidated stories detach. The first surface a non-technical user sees."""
    return FileResponse(_STATIC / "index.html")


# static assets (vendored d3, the board JS/CSS) — kept dependency-light for the
# "stranger runs docker compose up" story: no npm, no build step.
if _STATIC.is_dir():
    app.mount("/static", StaticFiles(directory=str(_STATIC)), name="static")
