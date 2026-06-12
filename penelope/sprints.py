"""Sprints — lures that aim at stories (r8).

A sprint **is a version-projection** (a cut of the play we're aiming at) that
**lures-toward / plans** a set of stories: it *aims at* them. Concretely — the
positive picture first, for the newcomer — a sprint is a node the stories point
*toward*, and dragging a story onto it is re-aiming, a real re-plan.

(The negation, for the substance-thinker who expects a container: a sprint is NOT
a box that HOLDS stories. The stories aren't *in* it. No `is`, no substance —
aiming-at, not containing.)

Sprints live in a **society** (Whitehead): each sprint `prehends` its predecessor,
inheriting from it. The consequence: when a sprint changes, every sprint that
(transitively) prehends it must **reflow** — and we don't do that silently. We walk
the existing prehension closure down the society and drop a **Remainder** on each
downstream sprint: it goes 🕯 *grieving · requires reflow*, an open miss that the
human reconciles into a new sprint plan. Reflow = closure + the raw-remainder
primitive, composed — no new engine. (An unrested miss is grief in the plan, §8.)

Everything here is a PROJECTION of a future event: a planned `plans` edge between
two projections is itself a projected-prehension. It becomes actual only when the
work perishes into a commit (§5). No `is`. No substance.
"""
from __future__ import annotations

import psycopg

from . import remainders as remainder_engine  # kept for list_all / other non-write reads
from . import service

#MISS: This has a lot of this is this not this. 
#MISS: Sprint changes shoudl generate a new sprint which -- then generates a new everything that prehends it.
#I think this might want to work like a "version conflict"? When it updates say "all of these have updated, please sign off on this new sprint 
#Plan" -- with as much auto commit as possible and questions / points to resolve promoted to user.


def create(conn: psycopg.Connection, slug: str, content: str,
           *, predecessor: str | None = None) -> str:
    """Create a sprint — a society of the PROCESS (kind='sprint', distinct from a
    product 'version'). If `predecessor` is given, the new sprint `prehends` it —
    joining the process-society, inheriting from the prior sprint.

    Native: the sprint occasion BECOMES (service.become), then prehends its
    predecessor if given. Dead code path (app.py uses service.become directly now),
    but kept for the internal API surface and ported for consistency."""
    service.become(conn, slug, content, became_by="sprint-create")
    if predecessor:
        service.prehend(conn, slug, "prehends", predecessor)
    conn.commit()
    return slug


def plan(conn: psycopg.Connection, sprint_slug: str, story_slug: str) -> None:
    """The sprint plans (lures-toward) a story. A prehension, not containment.
    Native: service.prehend upserts-with-revive (ON CONFLICT → revive dissolved edge)."""
    service.prehend(conn, sprint_slug, "plans", story_slug)
    conn.commit()


def set_current(conn: psycopg.Connection, sprint_slug: str) -> None:
    """Declare which sprint is the active lure we stand under NOW. Human act. At
    most one current at a time (the partial unique index enforces it). A sprint
    becoming current is a commit-point — snapshot the graph (best-effort, never blocks).

    Native: `is_current` is a legacy column on the public proposition table. The spike
    occasion table has no such column — currency IS a prehension (the 'current' sublime
    lures the current sprint). Until the full is_current→prehension migration lands, this
    function writes the legacy column directly on proposition (the public base table, not
    the spike view — writes there are still valid during the cutover). Reads in board_columns
    and list_sprints still come from the public schema for is_current; this is the one
    place that writes it. Marked as in-flight strangler debt for the is_current story."""
    with conn.cursor() as cur:
        # write to public.proposition directly (the base table, writable by the app role)
        cur.execute("UPDATE public.proposition SET is_current = NULL WHERE is_current = true")
        cur.execute("UPDATE public.proposition SET is_current = true WHERE slug = %s", (sprint_slug,))
        conn.commit()
    from . import snapshot
    snapshot.snapshot(f"current-{sprint_slug}")  # sprint-bound backup (rem-feature-...-db-backups)


def current(conn: psycopg.Connection) -> str | None:
    with conn.cursor() as cur:
        cur.execute("SELECT slug FROM proposition WHERE is_current = true LIMIT 1")
        row = cur.fetchone()
    return row[0] if row else None


def planned_stories(conn: psycopg.Connection, sprint_slug: str) -> list[dict]:
    """The stories a sprint plans (lures toward) — view-by-sprint. Live edges only."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT p.slug, p.content, p.kind, p.phase
              FROM live_prehension lp
              JOIN proposition p ON p.slug = lp.object
             WHERE lp.subject = %s AND lp.predicate = 'plans'
             ORDER BY p.slug
            """,
            (sprint_slug,),
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]


def list_sprints(conn: psycopg.Connection) -> list[dict]:
    """The two live societies the board reads by: SPRINTS (the time axis — the
    calendar window we stand in) and VERSIONS (the perfection axis — each project's
    rung toward its horizon). Both carry their kind so the view can group by society
    (sprint!=version). Salt (perished) drops off; haze (kind=proposition) is not a
    society member. Each row carries current flag + open-grieving count (reflow owed)."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT p.slug, p.content, p.phase, p.kind,
                   COALESCE(p.is_current, false) AS is_current,
                   (SELECT count(*) FROM remainder r
                     WHERE r.resolved_into IS NULL
                       AND r.content LIKE '%%' || p.slug || '%%'
                       AND r.content LIKE 'reflow:%%') AS grieving
              FROM proposition p
             WHERE (p.kind = 'sprint'  AND p.phase <> 'salt')   -- perished time-windows drop off
                OR (p.kind = 'version')                          -- shipped (salt) versions stay: the ladder IS the history
             ORDER BY p.kind, p.created_at
            """
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]


def board_columns(conn: psycopg.Connection) -> dict:
    """Bucket open user-stories by AIM (the draggable axis), the Scrum-familiar face:
      - In Progress: planned by the CURRENT sprint (the active lure)
      - Up Next:     planned by some NON-current sprint (on deck)
      - Backlog:     planned by no sprint yet (unaimed)
    Stories banished to New Jersey (an open 'banish:<slug>' remainder) are OMITTED —
    the outer darkness, out of sight until a tick returns them.

    Aim is the axis you DRAG along (moving = re-planning, a real re-prehension).
    Active/Blocked/Done are NOT columns — they're computed appearance returned per
    card so the UI can render state without it ever being a stored, fakeable status.
    """
    from . import assignment as assign_engine  # local import avoids a cycle
    cur_sprint = current(conn)
    with conn.cursor() as cur:
        # which sprint (if any) plans each open story, current-first
        cur.execute(
            """
            SELECT p.slug, p.content, p.short_name, p.phase,
                   (SELECT lp.subject FROM live_prehension lp
                      JOIN proposition sp ON sp.slug = lp.subject AND sp.kind = 'sprint'
                     WHERE lp.object = p.slug AND lp.predicate = 'plans'
                     ORDER BY (sp.is_current IS TRUE) DESC
                     LIMIT 1) AS aimed_by
              FROM proposition p
             WHERE p.kind = 'user-story' AND p.phase NOT IN ('salt','locked')
             ORDER BY p.slug
            """
        )
        rows = cur.fetchall()
        # stories currently banished to New Jersey (out of sight)
        cur.execute(
            "SELECT content FROM remainder WHERE resolved_into IS NULL AND content LIKE 'banish:%%'"
        )
        banished = set()
        for (content,) in cur.fetchall():
            # content form: 'banish:<slug> ...'
            banished.add(content.split(":", 1)[1].split()[0])

    cols = {"backlog": [], "up_next": [], "in_progress": []}
    for slug, content, short_name, phase, aimed_by in rows:
        if slug in banished:
            continue
        assignees = assign_engine.assignees_of(conn, slug)
        card = {"slug": slug, "content": content, "short_name": short_name, "phase": phase,
                "aimed_by": aimed_by, "assignees": assignees}
        if aimed_by is None:
            cols["backlog"].append(card)
        elif aimed_by == cur_sprint:
            cols["in_progress"].append(card)
        else:
            cols["up_next"].append(card)
    return {"current_sprint": cur_sprint, "columns": cols}


# The Shadow Realm (Hallie 6/12: "skip" is the surface verb; the realm is the place).
# It superseded New Jersey 6/11 (sublime-the-shadow-below-the-horizon --supersedes--> NJ);
# her + Chris's team cut: things we are not paying attention to now — a REGION below the
# horizon, not a star. The lore keeps "banish to the Shadow Realm"; the button says skip.
SHADOW = "sublime-the-shadow-below-the-horizon"
NJ = SHADOW  # old name kept as alias for any straggler import; same realm


def banish(conn: psycopg.Connection, story_slug: str) -> None:
    """Skip a story to the Shadow Realm, native (banished = lured by the shadow).
    The shadow is a sublime-region — it lures, never contains — so skipping is the
    edge `the-shadow --lures--> story`, read live. The future timer that throws
    stories back toward Connecticut is its own act, not built yet; time stays out
    of the shape."""
    from . import service
    service.prehend(conn, SHADOW, "lures", story_slug,
                    note="skipped — resting in the Shadow Realm until recalled (or, someday, the timer)")


def new_jersey(conn: psycopg.Connection) -> list[dict]:
    """What's currently skipped — so the Shadow Realm isn't a black hole (r13). A
    banished thing being invisible AND unrecoverable felt like deletion ("it went
    the fuck away"); this makes the outer darkness at least PEEKABLE. Read from
    the NJ lure edges; stories and bugfixes only (NJ also lures sublimes and
    sprints, which are not banishments)."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT lp.object, o.content, o.short_name, lp.created_at
              FROM live_prehension lp
              JOIN occasion o ON o.slug = lp.object
             WHERE lp.subject = %s AND lp.predicate = 'lures'
               AND (lp.object LIKE 'story%%' OR lp.object LIKE 'bugfix%%')
             ORDER BY lp.created_at DESC
            """,
            (SHADOW,),
        )
        return [
            {"story": slug, "title": short_name or content,
             "surface_at": None, "banished_at": at.isoformat() if at else None}
            for slug, content, short_name, at in cur.fetchall()
        ]


def recall(conn: psycopg.Connection, story_slug: str) -> bool:
    """Pull a story BACK from the Shadow Realm early (un-skip) — the missing undo.
    Dissolves the shadow lure (recorded, not deleted; the skip stays in the
    record as a dissolved edge). Returns whether anything was skipped to recall."""
    from . import service
    return service.dissolve(conn, SHADOW, "lures", story_slug) > 0


def _live_planners(conn: psycopg.Connection, story_slug: str) -> list[str]:
    """The sprint slugs that currently have a live 'plans' edge to `story_slug`."""
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT subject FROM {service.SCHEMA}.live_prehension"
            " WHERE predicate = 'plans' AND object = %s",
            (story_slug,),
        )
        return [r[0] for r in cur.fetchall()]


def aim(conn: psycopg.Connection, story_slug: str, column: str) -> None:
    """Re-aim a story to a board column by DRAG (a real re-prehension, not a status
    set). 'in_progress' → plan into the current sprint; 'up_next' → plan into the
    nearest non-current sprint; 'backlog' → unplan (dissolve its plans-edges).

    Native: dissolves via service.dissolve (one call per live plans-edge), then
    service.prehend for the new edge. No raw UPDATE on prehension."""
    cur_sprint = current(conn)
    if column == "backlog":
        # dissolve every live plans-edge pointing at this story
        for planner in _live_planners(conn, story_slug):
            try:
                service.dissolve(conn, planner, "plans", story_slug)
            except Exception:
                pass  # already dissolved by a concurrent writer — skip
        return
    target = None
    if column == "in_progress":
        target = cur_sprint
    elif column == "up_next":
        # nearest non-current sprint (latest created that isn't current) — read-only
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT o.slug FROM {service.SCHEMA}.occasion o
                  JOIN {service.SCHEMA}.live_prehension lp
                    ON lp.subject = o.slug AND lp.predicate = 'lures'
                   AND lp.subject LIKE 'sprint%%'
                 WHERE o.slug LIKE 'sprint%%'
                   AND o.slug <> %s
                 ORDER BY o.created_at DESC LIMIT 1
                """,
                (cur_sprint or "",),
            )
            r = cur.fetchone()
            if r is None:
                # fall back: any sprint that isn't the current one
                cur.execute(
                    f"""
                    SELECT slug FROM {service.SCHEMA}.occasion
                     WHERE slug LIKE 'sprint%%' AND slug <> %s
                     ORDER BY created_at DESC LIMIT 1
                    """,
                    (cur_sprint or "",),
                )
                r = cur.fetchone()
            target = r[0] if r else None
    if target is None:
        raise ValueError(f"no sprint to aim '{column}' into (create one / set current first)")
    # re-plan: dissolve old plans-edges, add the new one
    for planner in _live_planners(conn, story_slug):
        try:
            service.dissolve(conn, planner, "plans", story_slug)
        except Exception:
            pass
    service.prehend(conn, target, "plans", story_slug)


def _downstream_sprints(conn: psycopg.Connection, sprint_slug: str) -> list[str]:
    """The sprints that (transitively) prehend `sprint_slug` — the society members
    downstream of it. Reuses the same closure shape grief-cost walks. Cycle-safe."""
    seen: set[str] = set()
    frontier = [sprint_slug]
    with conn.cursor() as cur:
        while frontier:
            cur_slug = frontier.pop()
            cur.execute(
                """
                SELECT lp.subject FROM live_prehension lp
                  JOIN proposition p ON p.slug = lp.subject
                 WHERE lp.object = %s AND p.kind = 'sprint'
                """,
                (cur_slug,),
            )
            for (subj,) in cur.fetchall():
                if subj not in seen:
                    seen.add(subj)
                    frontier.append(subj)
    return sorted(seen)


def reflow(conn: psycopg.Connection, sprint_slug: str, *, reason: str = "its plan changed") -> list[str]:
    """A sprint changed: walk the society downstream and drop a 🕯 grieving·reflow
    Remainder on each affected sprint (so the grief is rendered, not silent). The
    human reconciles each into a new plan. Idempotent: skips sprints that already
    have an open reflow remainder. Returns the sprints newly marked grieving.

    Native: emits reflow misses via service.record_remainder (two moves: become +
    felt-miss edge) instead of remainder_engine.drop (raw INSERT into remainder).
    Each miss also carries a short_name for the doors."""
    downstream = _downstream_sprints(conn, sprint_slug)
    newly: list[str] = []
    for ds in downstream:
        # idempotency check: does a live reflow rem-occasion already prehend this sprint?
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT 1 FROM {service.SCHEMA}.live_prehension
                 WHERE object = %s AND predicate = 'felt-miss'
                   AND subject LIKE 'rem-reflow%%' LIMIT 1
                """,
                (ds,),
            )
            if cur.fetchone() is not None:
                continue  # already grieving this sprint — don't pile on
        content = (f"reflow: {ds} requires reconciliation — its ground {sprint_slug} "
                   f"changed ({reason}). Reconcile into a new sprint plan.")
        short_name = f"Reflow: {ds} ground moved"[:80]
        slug = service.unique_slug(
            conn,
            service.slugify(f"reflow {ds} after {sprint_slug}", prefix="rem-reflow"),
        )
        service.record_remainder(conn, slug, content, reported_by="reflow")
        # name the occasion for the doors
        service.name_occasion(conn, slug, short_name)
        # the reflow miss prehends the sprint it concerns (so focus/standup shows it there)
        service.prehend(conn, slug, "prehends", ds, line="reflow")
        newly.append(ds)
    if newly:  # a reflow re-racked the society — snapshot the commit-point (best-effort)
        from . import snapshot
        snapshot.snapshot(f"reflow-{sprint_slug}")
    return newly
