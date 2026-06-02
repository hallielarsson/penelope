"""Sprints — as lures, not containers (r8).

A sprint is NOT a box that HOLDS stories (substance). It is a **version-projection**
(kind='version') that **lures-toward / plans** a set of stories — a cut of the play
we're aiming at. The stories aren't *in* it; it *aims at* them.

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


def create(conn: psycopg.Connection, slug: str, content: str,
           *, predecessor: str | None = None) -> str:
    """Create a sprint (a version-projection). If `predecessor` is given, the new
    sprint `prehends` it — joining the society, inheriting from the prior sprint."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO proposition (slug, content, kind, phase, confidence)
            VALUES (%s, %s, 'version', 'fluid', 0.6)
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
    most one current at a time (the partial unique index enforces it)."""
    with conn.cursor() as cur:
        cur.execute("UPDATE proposition SET is_current = NULL WHERE is_current = true")
        cur.execute("UPDATE proposition SET is_current = true WHERE slug = %s", (sprint_slug,))
        conn.commit()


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
    """All sprints (version-projections), with current flag and an open-grieving
    count (reflow remainders not yet reconciled)."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT p.slug, p.content, p.phase, COALESCE(p.is_current, false) AS is_current,
                   (SELECT count(*) FROM remainder r
                     WHERE r.resolved_into IS NULL
                       AND r.content LIKE '%%' || p.slug || '%%'
                       AND r.content LIKE 'reflow:%%') AS grieving
              FROM proposition p
             WHERE p.kind = 'version'
             ORDER BY p.created_at
            """
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]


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
                 WHERE lp.object = %s AND p.kind = 'version'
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
    return newly
