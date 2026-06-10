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

from . import remainders as remainder_engine

#MISS: This has a lot of this is this not this. 
#MISS: Sprint changes shoudl generate a new sprint which -- then generates a new everything that prehends it.
#I think this might want to work like a "version conflict"? When it updates say "all of these have updated, please sign off on this new sprint 
#Plan" -- with as much auto commit as possible and questions / points to resolve promoted to user.


def create(conn: psycopg.Connection, slug: str, content: str,
           *, predecessor: str | None = None) -> str:
    """Create a sprint — a society of the PROCESS (kind='sprint', distinct from a
    product 'version'). If `predecessor` is given, the new sprint `prehends` it —
    joining the process-society, inheriting from the prior sprint."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO proposition (slug, content, kind, phase, confidence)
            VALUES (%s, %s, 'sprint', 'fluid', 0.6)
            ON CONFLICT (slug) DO NOTHING
            """,
            (slug, content),
        )
        if predecessor:
            cur.execute(
                """
                INSERT INTO prehension (subject, predicate, object)
                VALUES (%s, 'prehends', %s) ON CONFLICT DO NOTHING
                """,
                (slug, predecessor),
            )
        conn.commit()
    return slug


def plan(conn: psycopg.Connection, sprint_slug: str, story_slug: str) -> None:
    """The sprint plans (lures-toward) a story. A prehension, not containment."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO prehension (subject, predicate, object)
            VALUES (%s, 'plans', %s) ON CONFLICT DO NOTHING
            """,
            (sprint_slug, story_slug),
        )
        conn.commit()


def set_current(conn: psycopg.Connection, sprint_slug: str) -> None:
    """Declare which sprint is the active lure we stand under NOW. Human act. At
    most one current at a time (the partial unique index enforces it). A sprint
    becoming current is a commit-point — snapshot the graph (best-effort, never blocks)."""
    with conn.cursor() as cur:
        cur.execute("UPDATE proposition SET is_current = NULL WHERE is_current = true")
        cur.execute("UPDATE proposition SET is_current = true WHERE slug = %s", (sprint_slug,))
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


def banish(conn: psycopg.Connection, story_slug: str, *, snooze_days: int = 14) -> None:
    """Send a story to New Jersey — the outer darkness, out of sight. Recorded as a
    banish remainder with a surface_at; a tick returns it. (Reuses the remainder
    two-tier defer machinery; the story simply drops off the board until then.)"""
    from . import remainders as remainder_engine
    rem_slug = remainder_engine.drop(
        conn, f"banish:{story_slug} sent to New Jersey (out of sight)", reported_by="banish")
    remainder_engine.defer(conn, rem_slug, tier="elder", snooze_days=snooze_days)


def new_jersey(conn: psycopg.Connection) -> list[dict]:
    """What's currently banished — so New Jersey isn't a black hole (r13). A
    banished thing being invisible AND unrecoverable felt like deletion ("it went
    the fuck away"); this makes the outer darkness at least PEEKABLE."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT r.slug AS remainder_slug, r.content, r.surface_at
              FROM remainder r
             WHERE r.resolved_into IS NULL AND r.content LIKE 'banish:%'
             ORDER BY r.reported_at DESC
            """
        )
        out = []
        for rem_slug, content, surface_at in cur.fetchall():
            story = content.split(":", 1)[1].split()[0]
            cur2 = conn.cursor()
            cur2.execute("SELECT content FROM proposition WHERE slug = %s", (story,))
            row = cur2.fetchone()
            out.append({
                "story": story,
                "title": row[0] if row else story,
                "surface_at": surface_at.isoformat() if surface_at else None,
                "remainder_slug": rem_slug,
            })
        return out


def recall(conn: psycopg.Connection, story_slug: str) -> bool:
    """Pull a story BACK from New Jersey early (un-banish) — the missing undo. Rests
    the banish remainder (resolved). Returns whether anything was banished to recall."""
    from . import remainders as remainder_engine
    with conn.cursor() as cur:
        cur.execute(
            "SELECT slug FROM remainder WHERE resolved_into IS NULL AND content LIKE %s",
            (f"banish:{story_slug}%",),
        )
        rows = cur.fetchall()
    for (rem_slug,) in rows:
        # resolve the banish into the recalled story (records that it came back)
        remainder_engine.resolve(conn, rem_slug, story_slug)
    return len(rows) > 0


def aim(conn: psycopg.Connection, story_slug: str, column: str) -> None:
    """Re-aim a story to a board column by DRAG (a real re-prehension, not a status
    set). 'in_progress' → plan into the current sprint; 'up_next' → plan into the
    nearest non-current sprint; 'backlog' → unplan (dissolve its plans-edges)."""
    cur_sprint = current(conn)
    with conn.cursor() as cur:
        if column == "backlog":
            cur.execute(
                "UPDATE prehension SET dissolved_at = now() "
                "WHERE object = %s AND predicate = 'plans' AND dissolved_at IS NULL",
                (story_slug,),
            )
            conn.commit()
            return
        target = None
        if column == "in_progress":
            target = cur_sprint
        elif column == "up_next":
            # nearest non-current sprint (latest created that isn't current)
            cur.execute(
                """
                SELECT slug FROM proposition
                 WHERE kind='sprint' AND COALESCE(is_current,false) = false
                 ORDER BY created_at DESC LIMIT 1
                """
            )
            r = cur.fetchone()
            target = r[0] if r else None
    if target is None:
        raise ValueError(f"no sprint to aim '{column}' into (create one / set current first)")
    # re-plan: dissolve old plans-edges, add the new one
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE prehension SET dissolved_at = now() "
            "WHERE object = %s AND predicate = 'plans' AND dissolved_at IS NULL",
            (story_slug,),
        )
        conn.commit()
    plan(conn, target, story_slug)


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
    have an open reflow remainder. Returns the sprints newly marked grieving."""
    downstream = _downstream_sprints(conn, sprint_slug)
    newly: list[str] = []
    for ds in downstream:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT 1 FROM remainder
                 WHERE resolved_into IS NULL AND content LIKE %s
                   AND content LIKE %s
                """,
                ("reflow:%", f"%{ds}%"),
            )
            if cur.fetchone() is not None:
                continue  # already grieving on this sprint — don't pile on
        content = (f"reflow: {ds} requires reconciliation — its ground {sprint_slug} "
                   f"changed ({reason}). Reconcile into a new sprint plan.")
        remainder_engine.drop(conn, content, reported_by="reflow")
        newly.append(ds)
    if newly:  # a reflow re-racked the society — snapshot the commit-point (best-effort)
        from . import snapshot
        snapshot.snapshot(f"reflow-{sprint_slug}")
    return newly
