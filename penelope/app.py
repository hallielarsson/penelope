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
from . import sprints as sprint_engine
from . import assignment as assign_engine
from . import hits as hit_engine
from . import users as user_engine
from . import retro as retro_engine
from . import service  # the one door to the one-table grammar (the cutover keystone)
from . import grief as grief_engine

_STATIC = pathlib.Path(__file__).resolve().parent / "static"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # On boot: ensure the graph exists with the ontology enforced, then fold any
    # pre-r10 ad-hoc person-frames into real users (idempotent, case-folding).
    db.apply_schema()
    try:
        with db.connect() as conn:
            user_engine.migrate_frames(conn)
    except Exception:
        pass  # never let a migration hiccup block boot
    yield


app = FastAPI(
    title="Penelope",
    description="The plan that re-tacks toward home.",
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
    """Every occasion held in the graph, read in the one-table grammar through the
    service door (the cutover, story-thin-the-read-endpoints). NATIVE shape: every
    modal quality — phase, role, yield, density, open-miss-ness, contested — is
    COMPUTED at the prehension by spike.board_card(), never read off a stored column.

    The grammar SHEDS what the old `/propositions` carried as substance residue: there
    is no `kind` (role is read from how others relate to it), no stored `confidence`,
    no `prehension_density` column (density is counted live). Consumers that still want
    the old names read across the strangler seam (the TS layer reads native; the legacy
    monofile falls back where a native field is absent — no dark period, supersedes-not-
    delete). Densest-first preserves the legacy ordering contract so the swap is invisible
    where the shape overlaps. `public` stays the recoverable legacy underneath."""
    with db.connect() as conn:
        return service.propositions(conn)


@app.get("/prehensions")
def list_prehensions() -> list[dict]:
    """The live prehensions — the edges that relate occasions (the only way they
    relate; no `is`). The board draws these as the association lines. Read native
    through the service from the one-table grammar; dissolved prehensions are omitted
    (currency IS being-prehended-now, §7)."""
    with db.connect() as conn:
        return service.prehensions(conn)


@app.get("/standup")
def standup(cut: str | None = None) -> dict:
    """The Stand Up View (story-standup-*): four columns (done/blocked/doing/next) computed
    live from edges for THE CUT (a sprint; default the current one). The Trello-legible face
    over prehension-true depth. cut= query param overrides which sprint the stand-up is about."""
    with db.connect() as conn:
        return service.standup(conn, cut=cut)


class EmergencyIn(BaseModel):
    slug: str
    by: str                      # the frame that signs the emergency (the signer)
    reason: str                  # the felt WHY — why the panic was necessary
    freezes_cut: str             # the cut everything else waits on while the emergency stands


@app.get("/emergencies")
def list_emergencies() -> list[dict]:
    """The emergency ledger — every state of emergency with its LIVE cost (how many features
    it makes unusable), who signed it, and why. An emergency is expensive + accountable; this
    is where its hamartia is read (rem-directive-hallie-6-9-the-state)."""
    with db.connect() as conn:
        return service.emergencies(conn)


@app.post("/emergencies")
def declare_emergency(body: EmergencyIn) -> dict:
    """Declare a state of emergency — an expensive, signed, traceable Actual Event. NOT a free
    escape hatch: the emergency becomes, the signer's frame felt-misses it (the reason as
    felt — it IS a hamartia), and it freezes a cut. Returns the live cost (features frozen)."""
    with db.connect() as conn:
        out = service.declare_emergency(conn, body.slug, body.by, body.reason, body.freezes_cut)
        conn.commit()
    return out


@app.get("/emergencies/{slug}/cost")
def emergency_cost(slug: str) -> dict:
    """The live cost of one emergency — features frozen (climbs the longer it stands) + why."""
    with db.connect() as conn:
        return service.emergency_cost(conn, slug)


@app.get("/can-create-under/{target}")
def can_create_under(target: str) -> dict:
    """The creation-cutoff (Hallie's emergency rule): may NEW work be spawned off `target`?
    An emergency cuts off new-task creation on its closure (anything that prehends anything it
    froze — potentially the sublime) until its resolving story lands. The resolver is the one
    carve-out. Returns {allowed, blocked_by, reason, resolver} — the UI grays out 'new task'
    affordances on a frozen target, leaving only the resolver workable."""
    with db.connect() as conn:
        return service.can_create_under(conn, target)


@app.get("/stories/{slug}/frozen-by")
def frozen_by(slug: str) -> dict:
    """Trace a frozen feature BACK to the emergency that froze it (and why) — the other
    direction of accountability. Returns null-ish if the story is free."""
    with db.connect() as conn:
        return service.emergency_of(conn, slug) or {"frozen_story": slug, "by_emergency": None}


@app.get("/topology")
def topology() -> dict:
    """The planning topology (projection layer) for the sprint view's controls: the
    sublimes (NJ/CT), the sprints they lure (precipitated cuts), the predicted dates
    (date--predicts-->sprint, the by-when), and the cross-sprint deps. All read live."""
    with db.connect() as conn:
        return service.topology(conn)


# ── STRANGLER read-projection (r41 spike, served): the call-site layer over the
# spike resolvers, reached through a served endpoint. Proves a frontend can render
# a full board reading modality ONLY at the prehension — the node contributes only
# its Direction (content); phase/yield/role are computed per observer by
# spike.board_card(). There is NO stored kind/phase column to read. Read-only,
# isolated to schema `spike`; if the spike isn't present it returns [] honestly
# (never a 500), so the live tool is unaffected. This is SUPERSEDES-not-DELETE made
# physical — the new grammar grows beside the old, both served, no dark period.
@app.get("/spike/board")
def spike_board(observer: str | None = None, plan_only: bool = True) -> list[dict]:
    """The read-projection rendered from `observer`'s frame (a line through the
    graph). Same card reads a different phase to a different observer — because
    phase is read at the prehension, not stored. Honest empty if the spike schema
    is absent.

    `plan_only` is a LENS (default True), not a truth: when set, the read excludes
    occasions that exist only in the spike (the spike_test.sql fixtures — ct-*/nv-*/
    h*/c* and the rerack demo trio), keeping the view to occasions that are also in
    the live public plan. Pass ?plan_only=false to see the whole grammar including the
    test society (the acceptance test's subject).

    The endpoint still SERVES the whole grammar faithfully; the caller chooses the
    lens (read-at-prehension: the view picks its frame, the data isn't mutated).
    The fixtures stay in spike — they are the acceptance test's society, not the
    plan's — they're just not the board's subject by default."""
    with db.connect() as conn, conn.cursor() as cur:
        # Guard on EXECUTABILITY, not mere existence: the spike schema may be present
        # but ungranted to this role (rem-miss-claude-6-4-strangler-2 — created by a
        # superuser session, the app connects as `penelope`). has_schema_privilege
        # tests what THIS connection can actually reach, so a missing grant returns
        # an honest empty board instead of a 500.
        cur.execute(
            "SELECT has_schema_privilege(current_user, 'spike', 'USAGE') "
            "  FROM information_schema.schemata WHERE schema_name = 'spike'"
        )
        row = cur.fetchone()
        if row is None or not row[0]:
            return []  # spike absent or unreachable from this role — honest empty
        cur.execute("SELECT * FROM spike.board_card(%s)", (observer,))
        cols = [c.name for c in cur.description]
        rows = [dict(zip(cols, row)) for row in cur.fetchall()]
        if plan_only:
            # which served slugs exist in the live public plan? (proposition/remainder/hit)
            slugs = [r["slug"] for r in rows]
            if slugs:
                cur.execute(
                    """
                    SELECT slug FROM public.proposition WHERE slug = ANY(%(s)s)
                    UNION SELECT slug FROM public.remainder WHERE slug = ANY(%(s)s)
                    UNION SELECT slug FROM public.hit        WHERE slug = ANY(%(s)s)
                    """,
                    {"s": slugs},
                )
                in_plan = {r[0] for r in cur.fetchall()}
                rows = [r for r in rows if r["slug"] in in_plan]
        return rows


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
    short_name: str | None = None      # the authored glance; a miss can be born named


class ResolveIn(BaseModel):
    into_slug: str                     # the user-story / bugfix the remainder was divided into


class PromoteIn(BaseModel):
    kind: str = "bugfix"               # 'bugfix' (a fix) | 'story' (a NEW clarity that wasn't there before)
    title: str | None = None           # optional title (defaults from kind + content)
    short_name: str | None = None      # the authored glance for the born story


class DeferIn(BaseModel):
    tier: str = "elder"                # 'elder' (New Jersey, unseen) | 'younger' (near backlog)
    snooze_days: int = 14              # for elder: how long until it kicks back to younger


@app.post("/remainders")
def drop_remainder(body: RemainderIn) -> dict:
    """Record a raw 'this doesn't work right' into the graph, NATIVE (spike canon). A miss
    becomes an occasion + a frame felt-miss edge (being-a-miss is relational, §4.1). No
    story required — structure grows toward it later. Returns the slug it landed under."""
    with db.connect() as conn:
        slug = service.unique_slug(conn, service.slugify(body.content, prefix="rem"))
        service.record_remainder(conn, slug, body.content, reported_by=body.reported_by)
        if body.short_name:
            # naming is its own act, after becoming — a miss born in volume still gets a glance
            service.name_occasion(conn, slug, body.short_name)
        conn.commit()
    return {"slug": slug, "status": "open", "short_name": (body.short_name or "").strip() or None}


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
        # native: lay a `into_slug --divides-into--> slug` prehension (rests the miss by
        # the edge, read-at-prehension — no stored resolved flag).
        service.resolve_remainder(conn, slug, body.into_slug)
        conn.commit()
    return {"slug": slug, "resolved_into": body.into_slug, "status": "rested"}


@app.post("/remainders/{slug}/promote")
def promote_remainder(slug: str, body: PromoteIn) -> dict:
    """Promote a raw remainder into a tracked user-story (the §5.2 'divides into'
    path). kind='bugfix' (a fix) or kind='story' (a NEW clarity that wasn't there
    before). Records `story --prehends--> remainder` (the story gathers the miss as
    its origin) and rests the remainder. Returns the new story slug."""
    with db.connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT content FROM occasion WHERE slug = %s", (slug,))
        row = cur.fetchone()
        if row is None:
            raise HTTPException(404, f"no occasion: {slug}")
        prefix = "story" if body.kind == "story" else "bugfix"
        title = body.title or row[0]
        new_slug = service.unique_slug(conn, service.slugify(title, prefix=prefix))
        # native: the story BECOMES + prehends/divides-into the miss (gathers it as origin,
        # which rests it — read live, not a flag).
        service.promote_remainder(conn, slug, new_slug, title)
        if body.short_name:
            service.name_occasion(conn, new_slug, body.short_name)
        conn.commit()
    return {"slug": slug, "promoted_to": new_slug, "kind": body.kind, "status": "rested"}


@app.post("/rerack/emit-not-met")
def emit_not_met(judged_by: str = "rerack") -> dict:
    """Stories found NOT MET (ground dissolved → invalidated) auto-emit a VOLATILE,
    frame-attributed Remainder — rendered grief, held lightly, never salted until a
    stakes-having entity signs off (the deferred human-only lock). The verdict is
    'not met FROM THIS FRAME' (situated coherence), never absolute. Returns the
    stories newly marked not-met."""
    with db.connect() as conn:
        newly = rerack_engine.emit_not_met(conn, judged_by=judged_by)
    return {"judged_by": judged_by, "newly_not_met": newly, "count": len(newly)}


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


# ── sprints (as lures) + assignment + view-by (r8) ─────────────────────────
class SprintIn(BaseModel):
    slug: str
    content: str
    predecessor: str | None = None     # the prior sprint this one prehends (society)
    short_name: str | None = None      # the authored glance; band headers read it


class PlanIn(BaseModel):
    story_slug: str


class PrecipitateIn(BaseModel):
    slug: str
    content: str
    from_sublime: str = "sublime-ct-near-future"   # CT (near) by default; NJ for a far cut
    short_name: str | None = None      # the authored glance; a cut can be born named


class PredictDateIn(BaseModel):
    sprint: str
    when: str                       # the by-when, free text (e.g. "2026-W27", "end of June")
    date_slug: str | None = None    # optional explicit slug; else derived from `when`


class DependIn(BaseModel):
    dependent: str      # the story that leans on another
    dependency: str     # the ground it leans on (a change here re-racks the dependent)


class AssignIn(BaseModel):
    person: str


class NameIn(BaseModel):
    short_name: str | None = None   # the authored glance; None/blank clears it (read derives a clip)


@app.get("/sprints")
def list_sprints() -> dict:
    """All sprints (version-projections), with the current one flagged and a
    grieving count (open reflow remainders). 'current' is the active lure."""
    with db.connect() as conn:
        sprints = sprint_engine.list_sprints(conn)
        cur = sprint_engine.current(conn)
    return {"current": cur, "sprints": sprints}


@app.post("/sprints")
def create_sprint(body: SprintIn) -> dict:
    """Create a sprint — a version-projection. If predecessor given, it joins the
    society (prehends the prior sprint), so a later change there reflows here."""
    with db.connect() as conn:
        if body.predecessor:
            try:
                inertia_engine.inertia_of(conn, body.predecessor)
            except KeyError:
                raise HTTPException(404, f"no predecessor sprint: {body.predecessor}")
        # native: the sprint occasion BECOMES; if it has a predecessor it prehends it
        # (joins the society — a later change there reflows here, §5).
        service.become(conn, body.slug, body.content)
        if body.predecessor:
            service.prehend(conn, body.slug, "prehends", body.predecessor)
        if body.short_name:
            service.name_occasion(conn, body.slug, body.short_name)
        conn.commit()
    return {"slug": body.slug, "kind": "version"}


@app.post("/sprints/precipitate")
def precipitate_sprint(body: PrecipitateIn) -> dict:
    """Schedule a sprint by PRECIPITATING it from a sublime (story-sprints-precipitate-from-ct):
    a concrete cut coalesces out of the near-haze (CT) born ALREADY-LURED — not an empty
    container you then fill. The sprint becomes and the `sublime --lures--> sprint` edge is laid
    in the same breath. from_sublime defaults to CT (near); pass NJ for a far cut. WHICH sprints
    precipitate is planning content (a projection, aimed by the human); this is just the door."""
    with db.connect() as conn:
        service.precipitate_sprint(conn, body.slug, body.content, fromsublime=body.from_sublime)
        if body.short_name:
            service.name_occasion(conn, body.slug, body.short_name)
        conn.commit()
    return {"slug": body.slug, "kind": "sprint", "precipitated_from": body.from_sublime}


@app.post("/stories/depend")
def add_dependency(body: DependIn) -> dict:
    """One story depends on another (story-cross-sprint-feature-deps): a
    `dependent --depends-on--> dependency` edge — cross-sprint by nature (the dep is between
    the STORIES, not their sprints). Direction is load-bearing: A depends-on B means a change
    in B re-racks A. The dep GRAPH reads live via GET /prehensions (predicate='depends-on');
    this is the named write door. WHICH stories depend on which is planning content (human-aimed)."""
    with db.connect() as conn:
        service.depend(conn, body.dependent, body.dependency)
        conn.commit()
    return {"dependent": body.dependent, "depends_on": body.dependency}


@app.post("/stories/undepend")
def drop_dependency(body: DependIn) -> dict:
    """Drop a dependency — the depends-on edge perishes WRT now (the record survives, §5).
    The toggle-off of the depends picker."""
    with db.connect() as conn:
        n = service.undepend(conn, body.dependent, body.dependency)
        conn.commit()
    return {"dependent": body.dependent, "dropped": body.dependency, "dissolved": n}


class HideIn(BaseModel):
    sublime: str                      # the sublime-tree to hide/show
    frame: str | None = None          # the frame doing the hiding (a user; defaults to the observer)


@app.get("/hidden-sublimes")
def get_hidden_sublimes(observer: str | None = None) -> dict:
    """The sublimes this observer-FRAME hides from its field (frame --hides--> sublime), read
    live. Per-frame = per-user (users are frames). The field asks this to drop hidden trees."""
    with db.connect() as conn:
        return {"observer": (observer or "anon"), "hidden": service.hidden_sublimes(conn, observer)}


@app.post("/sublimes/hide")
def hide_sublime_tree(body: HideIn) -> dict:
    """A frame hides a sublime + its lured subtree from its own graph view (operable from the
    graph). frame --hides--> sublime; read live per observer; toggled, not destructive."""
    with db.connect() as conn:
        service.hide_sublime(conn, body.frame or "anon", body.sublime)
        conn.commit()
    return {"frame": body.frame or "anon", "hides": body.sublime}


@app.post("/sublimes/show")
def show_sublime_tree(body: HideIn) -> dict:
    """A frame un-hides a sublime — the hides-edge perishes WRT now; the tree returns."""
    with db.connect() as conn:
        n = service.show_sublime(conn, body.frame or "anon", body.sublime)
        conn.commit()
    return {"frame": body.frame or "anon", "shows": body.sublime, "dissolved": n}


@app.post("/sprints/predict-date")
def predict_date(body: PredictDateIn) -> dict:
    """Give a sprint a by-when as a PROJECTED prehension (story-predicted-dates-as-projected-
    prehension): a Date-occasion `date --predicts--> sprint`. Time lives in the Date, NOT in
    the sprint's shape — so a date slipping is just that edge re-racking, and the by-when never
    happens (it's a projection, fuzzy/revisable; only a sign-off landing perishes to actual).
    WHICH dates predict WHICH sprints is planning content (a projection the human aims)."""
    with db.connect() as conn:
        ds = service.predict_date(conn, body.sprint, body.when, date_slug=body.date_slug)
        conn.commit()
    return {"date": ds, "predicts": body.sprint, "when": body.when, "projection": True}


@app.post("/sprints/{slug}/plan")
def plan_story(slug: str, body: PlanIn) -> dict:
    """The sprint plans (lures toward) a story. A prehension, not containment."""
    with db.connect() as conn:
        for s in (slug, body.story_slug):
            try:
                inertia_engine.inertia_of(conn, s)
            except KeyError:
                raise HTTPException(404, f"no proposition: {s}")
        # native: a `sprint --plans--> story` prehension (lures-toward, not containment).
        service.plan_story(conn, slug, body.story_slug)
        conn.commit()
    return {"sprint": slug, "plans": body.story_slug}


@app.post("/sprints/{slug}/current")
def make_current(slug: str) -> dict:
    """Declare this sprint the active lure (at most one current at a time)."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no sprint: {slug}")
        sprint_engine.set_current(conn, slug)
    return {"current": slug}


@app.post("/sprints/{slug}/reflow")
def reflow_sprint(slug: str, reason: str = "its plan changed") -> dict:
    """A sprint changed: walk the society downstream and mark each affected sprint
    🕯 grieving (drop a reflow Remainder), to be reconciled into a new plan. Returns
    the sprints newly marked grieving."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no sprint: {slug}")
        newly = sprint_engine.reflow(conn, slug, reason=reason)
    return {"changed": slug, "now_grieving": newly, "count": len(newly)}


class AimIn(BaseModel):
    column: str                        # backlog | up_next | in_progress


@app.get("/board")
def board_columns() -> dict:
    """The aim-axis board (r9): open stories bucketed Backlog · Up Next · In Progress
    by which sprint plans them. Each card carries computed state (assignees → Active;
    the UI derives Blocked/Done from rerack). Banished (New Jersey) stories omitted."""
    with db.connect() as conn:
        return sprint_engine.board_columns(conn)


@app.post("/stories/{slug}/aim")
def aim_story(slug: str, body: AimIn) -> dict:
    """Re-aim a story to a column by drag — a real re-prehension (re-plan), NOT a
    status set. backlog = unplan; up_next/in_progress = plan into that sprint."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no story: {slug}")
        try:
            sprint_engine.aim(conn, slug, body.column)
        except ValueError as e:
            raise HTTPException(422, str(e))
    return {"story": slug, "aimed": body.column}


@app.post("/stories/{slug}/name")
def name_story(slug: str, body: NameIn) -> dict:
    """Give the occasion its authored SHORT name (the glance). content stays the LONG
    body; short_name is the card face / field node / standup column. A blank/None clears
    it (the read derives a clip). Naming is its own act — the occasion already became."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no proposition: {slug}")
        service.name_occasion(conn, slug, body.short_name)
        conn.commit()
    return {"slug": slug, "short_name": (body.short_name or "").strip() or None}


@app.post("/stories/{slug}/banish")
def banish_story(slug: str) -> dict:
    """Skip a story to the Shadow Realm — skipped = lured by the region below the
    horizon (Hallie 6/12: skip is the surface verb; "banish to the Shadow Realm" is
    the lore). Not deletion; a shadow lure edge, dissolvable by recall."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no story: {slug}")
        sprint_engine.banish(conn, slug)
        conn.commit()
    return {"story": slug, "banished_to": "the-shadow-realm"}


@app.get("/shadow-realm")
@app.get("/new-jersey")  # the old door stays open; same realm, earlier name
def peek_new_jersey() -> list[dict]:
    """Peek into the Shadow Realm — what's skipped (r13). So the outer darkness isn't a
    black hole: a skipped story being invisible AND unrecoverable felt like deletion."""
    with db.connect() as conn:
        return sprint_engine.new_jersey(conn)


@app.post("/stories/{slug}/recall")
def recall_story(slug: str) -> dict:
    """Pull a story back from New Jersey early — the missing undo for banish."""
    with db.connect() as conn:
        ok = sprint_engine.recall(conn, slug)
        if not ok:
            raise HTTPException(404, f"story not in New Jersey: {slug}")
        conn.commit()
    return {"story": slug, "recalled": True}


@app.get("/view/sprint/{slug}")
def view_by_sprint(slug: str) -> dict:
    """View-by-sprint: the stories this sprint plans (lures toward). The first of
    Hallie's two lures — 'see what a sprint's requested stories/features are.'"""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no sprint: {slug}")
        stories = sprint_engine.planned_stories(conn, slug)
        # decorate each with its current assignees (the seats working it)
        for s in stories:
            s["assignees"] = assign_engine.assignees_of(conn, s["slug"])
    return {"sprint": slug, "stories": stories}


@app.get("/view/current-assigned")
def view_current_assigned(person: str | None = None) -> dict:
    """View-by-assignee within the current sprint — Hallie's second lure: 'current
    sprint assigned work.' The current sprint's planned stories ∩ assigned stories
    (optionally filtered to one person)."""
    with db.connect() as conn:
        cur_sprint = sprint_engine.current(conn)
        if cur_sprint is None:
            return {"current_sprint": None, "stories": []}
        planned = sprint_engine.planned_stories(conn, cur_sprint)
        out = []
        for s in planned:
            assignees = assign_engine.assignees_of(conn, s["slug"])
            if not assignees:
                continue
            if person and assign_engine._person_slug(person) not in assignees:
                continue
            s["assignees"] = assignees
            out.append(s)
    return {"current_sprint": cur_sprint, "person": person, "stories": out}


@app.post("/stories/{slug}/assign")
def assign_story(slug: str, body: AssignIn) -> dict:
    """Assign a person to a story (UI-simple). Underneath: projects a completion
    -event the story prehends — the future tense of the commit that will perish it."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no story: {slug}")
        res = assign_engine.assign(conn, slug, body.person)
    return {"assigned": res["person"], "to": slug}


@app.post("/stories/{slug}/unassign")
def unassign_story(slug: str, body: AssignIn) -> dict:
    """Unassign — the projected completion-event dissolves (an aim withdrawn, not a
    commit)."""
    with db.connect() as conn:
        ok = assign_engine.unassign(conn, slug, body.person)
    return {"unassigned": body.person, "from": slug, "was_live": ok}


# ── users: People Are Real (r10) ───────────────────────────────────────────
class UserIn(BaseModel):
    handle: str
    kind: str = "human"


@app.get("/users")
def list_users() -> list[dict]:
    """The real people — identified actors (case-folded), with open-assignment count.
    reported_by / assignment / sign-off resolve here, not to ad-hoc frames."""
    with db.connect() as conn:
        return user_engine.list_users(conn)


@app.post("/users")
def create_user(body: UserIn) -> dict:
    """Get-or-create a user by handle (case-folded — 'Claude' and 'claude' are one).
    Creates the paired seat-frame the planning machinery reads from."""
    with db.connect() as conn:
        return user_engine.get_or_create(conn, body.handle, kind=body.kind)


# ── hits: the symmetric inverse of remainders (r9) ─────────────────────────
class HitIn(BaseModel):
    content: str
    perceived_by: str | None = None    # a human, or a test runner ("pytest", CI)
    confirms: str | None = None        # the projection this hit confirms landed
    note: str | None = None            # the felt-quality of the landing — what you saw
    short_name: str | None = None      # the authored glance; joy can be born named too


class AcceptIn(BaseModel):
    by: str = "hallie"                 # who accepts (the human signature — §8)
    note: str | None = None            # UAT comment: what you noticed on acceptance


@app.get("/hits")
def list_hits() -> list[dict]:
    """The landings — aims that struck true. The joy in the plan, rendered alongside
    grief. A passing test run records one of these (a failing run → a remainder)."""
    with db.connect() as conn:
        return hit_engine.list_all(conn)


@app.post("/hits")
def record_hit(body: HitIn) -> dict:
    """Record a perceived landing — a human perception of progress, OR a machine
    landing (a green test run, perceived_by='pytest', confirms=<tested story>). A
    hit perishes into salt the moment it's perceived; it is already an actual event.
    `note` carries the felt-quality of the landing (what you saw) IN the hit's content."""
    content = body.content + (f" — {body.note}" if body.note else "")
    with db.connect() as conn:
        slug = service.unique_slug(conn, service.slugify(content, prefix="hit"))
        # native: the hit BECOMES + lands-on what it confirms (incl a raw remainder —
        # the symmetric Miss the old FK wall forbade).
        service.record_hit(conn, slug, content,
                           lands_on=body.confirms, perceived_by=body.perceived_by)
        if body.short_name:
            service.name_occasion(conn, slug, body.short_name)
        conn.commit()
    return {"slug": slug, "kind": "hit"}


@app.post("/stories/{slug}/accept")
def accept_story(slug: str, body: AcceptIn) -> dict:
    """UAT: a human ACCEPTS a story — the one act the AI can't do (§8). Records the
    accept-Hit (with your `note` as its felt-quality) and REFLOWS the downstream sprint
    society — each sprint that leaned on this story now re-racks against the firmer ground.
    Returns {hit, reflowed: [sprints newly grieving]} so the UI can show the ripple."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)  # 404 if the story doesn't exist
        except KeyError:
            raise HTTPException(404, f"no story: {slug}")
        result = service.accept(conn, slug, by=body.by, note=body.note)
        conn.commit()
    return {"slug": slug, "accepted_by": body.by, **result}


class RequireSignoffIn(BaseModel):
    by: str                            # the IAP frame that owes the sign-off
    note: str | None = None            # why this frame must sign (the felt obligation)
    asked_by: str | None = None        # who lays the ask — speaks in their own line, not by's


class SignOffIn(BaseModel):
    by: str = "hallie"                 # the IAP frame signing (its line)
    verdict: str | None = None         # 'hit' | 'miss' | None (no verdict, just observing)
    felt: str | None = None            # the felt-quality of the verdict (required IF verdict)
    remainder: str | None = None       # always-invited texture, any verdict or none


@app.post("/stories/{slug}/sign-off")
def sign_off_story(slug: str, body: SignOffIn) -> dict:
    """A frame signs off (§sign-off-invites-a-remainder): a hit and/or a miss (each with its
    felt-quality) and/or an always-invited raw remainder — a NEW Actual Event, not a binary
    thumbs. Then reflows downstream sprints (the acceptance re-racks the plan) and returns
    the per-frame closure so the UI shows what still owes."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no story: {slug}")
        try:
            landed = service.sign_off(conn, slug, by=body.by, verdict=body.verdict,
                                      felt=body.felt, remainder=body.remainder)
        except ValueError as e:
            raise HTTPException(422, str(e))
        conn.commit()
        closure = service.closure_by_frame(conn, slug)
    return {"slug": slug, "by": body.by, **landed,
            "closed_all": closure["closed_all"], "open": closure["open"], "missed": closure["missed"]}


@app.post("/stories/{slug}/require-signoff")
def require_signoff(slug: str, body: RequireSignoffIn) -> dict:
    """Lay a PROJECTED sign-off (§12.2): the IAP `by` owes a sign-off on this story. The one
    primitive behind policy / frames-for / accrual (§12.4). Does NOT stop work — it sits as
    the event that must perish before the story reads closed FROM `by`'s frame."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no story: {slug}")
        service.require_signoff(conn, slug, body.by, note=body.note, asked_by=body.asked_by)
        conn.commit()
        closure = service.closure_by_frame(conn, slug)
    return {"slug": slug, "owes": f"frame-{body.by.removeprefix('frame-')}", **closure}


@app.get("/stories/{slug}/closure")
def story_closure(slug: str) -> dict:
    """The per-frame closure vector (§12.3) — NO global done. For each frame that owes a
    sign-off, has its salt landed? The unfilled ones are what the story still openly owes."""
    with db.connect() as conn:
        return service.closure_by_frame(conn, slug)


# ── take-back: undo as re-prehension (Hallie 6/12, story-put-the-old-state-back) ──
class TakeBackPlanIn(BaseModel):
    sprint: str
    story: str


class TakeBackIn(BaseModel):
    by: str                              # who takes back — undo is somebody's gesture
    hit: str | None = None               # a sign-off verdict unsaid (its lands-on dissolves)
    remainder: str | None = None         # a just-dropped scrap unsaid (leaves every read)
    plan: TakeBackPlanIn | None = None   # a plans-edge unsaid (the native un-plan)
    edge_id: int | None = None           # escape hatch: one prehension, own line only


@app.post("/take-back")
def take_back(body: TakeBackIn) -> dict:
    """Put the old state back. Writes land at once; THIS door is the undo — a precise
    reversal through the grammar (dissolved_at set, rows stay; supersedes-not-delete),
    never a time-window guess. Exactly one target: hit / remainder / plan / edge_id.
    Fresh gestures only (24h) — deeper history corrections go through re-lining.
    Returns what dissolved (ids + predicates) so the UI can show the door it opened."""
    given = [name for name, v in (("hit", body.hit), ("remainder", body.remainder),
                                  ("plan", body.plan), ("edge_id", body.edge_id))
             if v is not None]
    if len(given) != 1:
        raise HTTPException(
            422, f"give exactly one of hit / remainder / plan / edge_id (got {given or 'none'})")
    with db.connect() as conn:
        try:
            out = service.take_back(
                conn, body.by, hit=body.hit, remainder=body.remainder,
                plan=(body.plan.model_dump() if body.plan else None),
                edge_id=body.edge_id)
        except service.TooOldToTakeBack as e:
            raise HTTPException(409, str(e))
        except PermissionError as e:
            raise HTTPException(403, str(e))
        except LookupError as e:
            raise HTTPException(404, str(e))
        except ValueError as e:
            raise HTTPException(422, str(e))
        conn.commit()
    return out


# ── retrospective interface (r14) ──────────────────────────────────────────
@app.get("/retro")
def retro_overview() -> list[dict]:
    """One-line retro summary per sprint (stories / hits / open misses), newest
    first — pick a sprint to review. The entry to Hallie's Sprint Retro Protocol."""
    with db.connect() as conn:
        return retro_engine.overview(conn)


@app.get("/retro/{sprint_slug}")
def retro_for_sprint(sprint_slug: str) -> dict:
    """A sprint's retrospective ledger: what went well (Hits), what could have gone
    better (open Remainders), and the work that perished (commits). A pure read of
    accrued evidence for a stakes-having entity to review."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, sprint_slug)
        except KeyError:
            raise HTTPException(404, f"no sprint: {sprint_slug}")
        return retro_engine.for_sprint(conn, sprint_slug)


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


@app.get("/stories/{slug}/lures")
def story_lures(slug: str) -> dict:
    """The lures a story is under — its 'why', READ by following prehensions UP the
    chain to the Sublimes that lure it (a story inherits the lure of the version/
    sprint that prehends it; the green light reaches it mediated). Nothing is stored
    on the story; this walks the live prehensions. Each lure carries its path (via
    which version/sprint/story) and whether it's a DIRECT aim. Empty = this story is
    lured by no green light yet (the honest 'what is this for?' gap)."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)  # 404 if the slug isn't real
        except KeyError:
            raise HTTPException(404, f"no story: {slug}")
        return {"slug": slug, "lures": focus_engine.lures_of(conn, slug)}


class LureIn(BaseModel):
    sublime: str            # the star — the SUBJECT of the edge it lays
    by: str                 # whose hands pick it; the edge speaks in their line
    note: str | None = None


# placement sublimes are scaffolding, not service — they say WHERE work sits,
# never whom it serves; the grail line walks past them and this door refuses them
_PLACEMENT_SUBLIMES = {"sublime-ct-near-future", "sublime-the-shadow-below-the-horizon",
                       "event-horizon"}


@app.post("/stories/{slug}/lure")
def lure_story(slug: str, body: LureIn) -> dict:
    """PICK THE STAR (her not-quite on the grail line, 6/12: 'might not want to
    accept without picking a star'; story-pick-the-star-an-unlit-letter). r140 gave
    every letter its grail line; an unlit one read '✦ serves no named star yet' and
    offered nothing. This door lets the picker lay the lure right there, in their
    own line. DIRECTION MATTERS ABSOLUTELY: the sublime is the SUBJECT — the star
    casts toward the work (sublime --lures--> story). story-prehends-sublime is the
    recorded historic inversion bug; never lay it the other way. Returns edge_id so
    the glass can offer ↩ through /take-back (own-line check applies)."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no story: {slug}")
        try:
            inertia_engine.inertia_of(conn, body.sublime)
        except KeyError:
            raise HTTPException(404, f"no sublime: {body.sublime}")
        if body.sublime in _PLACEMENT_SUBLIMES:
            raise HTTPException(409, "the near haze and the Shadow say where work "
                                     "sits, never whom it serves")
        edge_id = service.prehend(
            conn, body.sublime, "lures", slug, line=body.by,
            note=body.note or f"named by {body.by} at the glass — whom this work serves")
        conn.commit()
    return {"lures": body.sublime, "story": slug, "line": body.by, "edge_id": edge_id}


# ── grief ledger (story-as-hallie-i-can-read-my) ───────────────────────────

class NotThisIn(BaseModel):
    why: str   # the felt reason: "not this frame" — what the re-line says
    by: str    # the frame doing the re-lining (a user slug or handle)


@app.get("/grief")
def get_grief() -> dict:
    """The grief ledger: today's band (hit/grief counts + ratio) and four groups
    of open remainders — ready (confirmed by a hit), fresh (reported within 48h,
    unconfirmed), deep (older, unconfirmed), records (always empty — the salt-record
    read awaits Hallie's cut; rem-ontology-groping-hallie-6-10-verbatim).

    Re-lined remainders are excluded from all groups (a remainder that is the OBJECT
    of a live re-lines prehension does not surface as open — conservative read,
    Hallie's review invited; reversible by dissolving the re-lines edge)."""
    with db.connect() as conn:
        return grief_engine.grief_ledger(conn)


@app.get("/remainders/{slug}/rest-candidates")
def remainder_rest_candidates(slug: str) -> dict:
    """The ranked rest-candidate offering for one remainder (story-as-hallie-the-picker-
    remembers-for). RECOGNITION OVER RECALL — the graph remembers for her.

    Returns {"candidates": [...]} with up to 6 ranked candidates, each:
      {slug, short_name, content_clip (first 80 chars), why, score}

    Score priority: 100 = already gathers this miss (live prehends edge to it from a
    story/bugfix/sprint); 80 = the vouching hit points here (confirming hit lands-on a
    story); 60 = in the cut that gathers it (sprint that prehends this rem plans it);
    40 = born the same day (same became_at date); 20 = token overlap (shares: w1, w2).
    Deduped by slug, strongest reason kept. Empty candidates is honest if nothing matches.
    404 if the slug is unknown."""
    with db.connect() as conn:
        result = grief_engine.rest_candidates(conn, slug)
    if result is None:
        raise HTTPException(404, f"no remainder: {slug}")
    return {"candidates": result}


@app.get("/remainders/{slug}/lineage")
def remainder_lineage(slug: str) -> dict:
    """The lineage of one remainder: the miss itself, what it divided into (if anything),
    the hits that confirm it (or confirm its divided_into successor), and the re-line
    occasion if it has been re-lined. This is the 'story sentence' read — the full arc
    of one piece of grief, from felt miss to metabolism."""
    with db.connect() as conn:
        result = grief_engine.lineage(conn, slug)
    if result is None:
        raise HTTPException(404, f"no remainder: {slug}")
    return result


@app.post("/remainders/{slug}/not-this")
def not_this(slug: str, body: NotThisIn) -> dict:
    """Re-line a remainder: 'not this frame — the why says why.'

    The why BECOMES as its own occasion (rem-reline-<derived>); a
    `why_slug --re-lines--> slug` prehension is laid. The open-miss read then
    excludes remainders that are the OBJECT of a live re-lines prehension. Nothing
    is deleted; the re-line is reversible by dissolving the edge. Conservative cut;
    Hallie's review invited."""
    with db.connect() as conn:
        result = grief_engine.not_this(conn, slug, body.why, body.by)
    if result is None:
        raise HTTPException(404, f"no remainder: {slug}")
    return result


# ── the read the human SEES (r6) ───────────────────────────────────────────
@app.get("/")
def board() -> FileResponse:
    """The force-directed board — Penelope made legible. Renders the rerack output
    as a gravity field: node mass = inertia, phase = visual temperature, do-able-now
    glows, invalidated stories detach. The first surface a non-technical user sees."""
    return FileResponse(_STATIC / "index.html")


@app.get("/ledger")
def ledger() -> FileResponse:
    """The Asks ledger — the live list glass ('fine', her word 6/12; canon belongs
    to the mail). Recursive bucketed lines read live, gestures through the real
    doors with a six-second take-it-back. ?list=<slug> walks another bucket."""
    return FileResponse(_STATIC / "ledger.html")


@app.get("/mail")
def mail() -> FileResponse:
    """THE MAIL — CANON (Hallie 6/12: 'the single mail view' is the one we go canon
    on). Folders are frames (Today / The Sprint / Inbox of misses / the Shadow
    Realm); the reading pane is the THREAD — history as correspondence, every edge
    a letter; yesterday offers, never demands. Gestures write through the doors,
    six seconds of take-it-back each. ?today= ?sprint= ?yesterday= re-aim folders."""
    return FileResponse(_STATIC / "mail.html")


class BeginIn(BaseModel):
    by: str                            # whose hands open the plan
    perishes: str | None = None        # the plan that perishes into this beginning
    note: str | None = None


@app.post("/sprints/{slug}/begin")
def begin_plan(slug: str, body: BeginIn) -> dict:
    """THE BEGINNING EVENT (her ruling 6/12, signed on the organizing-verb gate:
    'a plan becomes current when the proposition of the plan is prehended by the
    actual event of the plan beginning'). Births the begin-event occasion; the
    event prehends THIS plan — that prehension IS currency, read not stored —
    and gathers the plan that perishes into it (objective immortality: perished
    into the next beginning, never deleted). The migration rite closes here."""
    with db.connect() as conn:
        try:
            inertia_engine.inertia_of(conn, slug)
        except KeyError:
            raise HTTPException(404, f"no plan: {slug}")
        ev = service.unique_slug(conn, service.slugify(f"begin {slug}", prefix="event"))
        service.become(conn, ev,
                       f"THE BEGINNING ({body.by}): {slug} begins"
                       + (f" — {body.note}" if body.note else ""),
                       became_by=body.by)
        service.prehend(conn, ev, "prehends", slug, line=body.by,
                        note="the actual event of the plan beginning — this prehension "
                             "is what current means (her ruling, 6/12)")
        if body.perishes:
            service.prehend(conn, ev, "prehends", body.perishes, line=body.by,
                            note=f"gathered — {body.perishes} perished into this beginning")
        conn.commit()
    return {"event": ev, "begins": slug, "perishes": body.perishes}


@app.get("/walk")
def walk() -> FileResponse:
    """THE WALK — one letter at a time on a small screen; every verb of the mail,
    review as motion. Built by the walk-ling (6/12); the flush-on-overlap pend
    started here and the mail inherited it."""
    return FileResponse(_STATIC / "walk.html")


@app.get("/plans")
def plans() -> FileResponse:
    """THE PLANS, standalone — last | this | next side by side, the detail docking
    beside the clicked column. The mail carries the same trinity as a sliding pane;
    this is the directly addressable room."""
    return FileResponse(_STATIC / "plans.html")


# static assets (vendored d3, the board JS/CSS) — kept dependency-light for the
# "stranger runs docker compose up" story: no npm, no build step.
if _STATIC.is_dir():
    app.mount("/static", StaticFiles(directory=str(_STATIC)), name="static")
