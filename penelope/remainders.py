"""The raw-remainder primitive (PHILOSOPHY.md §5.2).

A *remainder* is the windage between aimed and landed. A perishing's `remainder`
column records the miss of an aim that EXISTED. THIS module records the other
kind: a felt miss with NO aim attached yet — "this doesn't work right" — dropped
in as primary signal before it is theorized into a user-story or a bugfix.

It is the cheapest, most honest input Penelope takes: you don't have to author a
well-formed story to report that something is wrong. The structure then grows
TOWARD the remainder —

    remainder --prehended-into--> user-story   (a fixed-world claim is born)
    remainder --prehended-into--> bugfix       (a bugfix is itself a tidy story)

Resolution is a perishing: the remainder rests when an aim has divided into it.
Until then it sits, live and visible — an un-rested miss is grief in the plan
(§8). We never delete remainders; we record what divided into them.

No `is`. A remainder held open is a proposition the graph has not yet metabolized.
"""
from __future__ import annotations

import re

import psycopg


def _slugify(content: str) -> str:
    """A stable-ish handle from the first words of the miss. Collisions get a
    numeric suffix at insert time, so this need only be a readable prefix."""
    words = re.findall(r"[a-z0-9]+", content.lower())[:5]
    base = "-".join(words) or "remainder"
    return f"rem-{base}"[:60]


def drop(conn: psycopg.Connection, content: str, reported_by: str | None = None) -> str:
    """Record a raw 'this doesn't work right'. Returns the slug it landed under.
    Slug collisions are resolved with a numeric suffix so two similar misses don't
    clash (we never silently merge two distinct misses)."""
    base = _slugify(content)
    with conn.cursor() as cur:
        slug = base
        n = 1
        while True:
            cur.execute("SELECT 1 FROM remainder WHERE slug = %s", (slug,))
            if cur.fetchone() is None:
                break
            n += 1
            slug = f"{base}-{n}"
        cur.execute(
            """
            INSERT INTO remainder (slug, content, reported_by)
            VALUES (%s, %s, %s)
            """,
            (slug, content, reported_by),
        )
        conn.commit()
    return slug


def list_all(conn: psycopg.Connection, include_resolved: bool = False,
             surfaced_only: bool = False) -> list[dict]:
    """The remainders, with their backlog tier.
    - default: every OPEN remainder (on-board + younger + elder).
    - surfaced_only: only the ones you should SEE now (on-board + younger; the
      elder/'New Jersey' ones are hidden until a tick kicks them back).
    - include_resolved: also the rested ones, showing what divided into each.

    Every OPEN remainder also carries `confirmed_by`: the slug of the most recent hit
    whose `confirms` names it — READ LIVE, never stored (rem-panel-newcomer-hallie-
    substance-process-2). An open remainder with a confirming hit reads as
    "confirmed by a hit — ready to rest", NOT resolved. A hit reading-as-having-rested
    a miss is a prehension-fact; ACTUALLY resting it (writing resolved_into) is a human
    declaration of what the miss became. So the loop is surfaced for Hallie, not auto-
    closed: the machine never rests her grief for her. The hit lives in its own table —
    the FK separation (resolved_into → proposition; a hit is not a proposition) is honest,
    not a wall to breach: a miss and the landing that confirms it are different events."""
    confirmed_by_sql = (
        "(SELECT h.slug FROM hit h WHERE h.confirms = remainder.slug "
        "ORDER BY h.perceived_at DESC LIMIT 1) AS confirmed_by"
    )
    with conn.cursor() as cur:
        if include_resolved:
            cur.execute(
                f"""
                SELECT slug, content, short_name, reported_by, reported_at,
                       resolved_into, resolved_at, backlog, surface_at,
                       {confirmed_by_sql}
                  FROM remainder
                 ORDER BY (resolved_into IS NOT NULL), reported_at
                """
            )
        elif surfaced_only:
            cur.execute(
                f"""
                SELECT slug, content, short_name, reported_by, reported_at,
                       NULL AS resolved_into, NULL AS resolved_at, backlog, surface_at,
                       {confirmed_by_sql}
                  FROM remainder
                 WHERE resolved_into IS NULL AND (backlog IS NULL OR backlog = 'younger')
                 ORDER BY reported_at
                """
            )
        else:
            cur.execute(
                f"""
                SELECT slug, content, short_name, reported_by, reported_at,
                       NULL AS resolved_into, NULL AS resolved_at, backlog, surface_at,
                       {confirmed_by_sql}
                  FROM remainder
                 WHERE resolved_into IS NULL
                 -- confirmed-but-unrested float to the top: they are the actionable ones
                 -- (a landing already confirms them; they wait only on a human to rest).
                 ORDER BY (NOT EXISTS (SELECT 1 FROM hit h WHERE h.confirms = remainder.slug)),
                          (backlog = 'elder'), reported_at
                """
            )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]


def resolve(conn: psycopg.Connection, slug: str, into_slug: str) -> bool:
    """A story or bugfix has divided into this remainder — rest it, recording what
    it became. Returns False if there was no OPEN remainder by that slug (so the
    caller can 404). Idempotent on already-resolved remainders only via the open
    guard — re-resolving a rested remainder is a no-op that returns False, loud."""
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE remainder
               SET resolved_into = %s, resolved_at = now()
             WHERE slug = %s AND resolved_into IS NULL
            """,
            (into_slug, slug),
        )
        affected = cur.rowcount
        conn.commit()
    return affected == 1


def promote(conn: psycopg.Connection, slug: str, *, kind: str = "bugfix",
            title: str | None = None, reported_by: str | None = None) -> str | None:
    """Promote a raw remainder into a tracked user-story — the §5.2 'divides into'
    path, one click. `kind`:
      - 'bugfix': a tidy fix-story (the miss was a defect).
      - 'story':  a genuinely NEW user-story — a clarity that wasn't available
        before the miss surfaced (Hallie's 11:09 remainder: promoting must capture
        new understanding, not just collapse to a bug).
    Either way: creates the user-story, records `story --prehends--> remainder`
    (the story gathers the miss as its ORIGIN — the directional chain
    remainder ← story ← feature-as-evidence), and rests the remainder into it.
    Returns the new story slug, or None if no open remainder by that slug."""
    prefix = "story" if kind == "story" else "bugfix"
    with conn.cursor() as cur:
        cur.execute(
            "SELECT content FROM remainder WHERE slug = %s AND resolved_into IS NULL",
            (slug,),
        )
        row = cur.fetchone()
        if row is None:
            return None
        content = row[0]
        stem = slug[4:] if slug.startswith("rem-") else slug
        new_slug = f"{prefix}-{stem}"[:60]
        default_title = (f"Fix: {content}" if kind == "bugfix"
                         else f"Story (new clarity): {content}")
        cur.execute(
            """
            INSERT INTO proposition (slug, content, kind, phase, confidence)
            VALUES (%s, %s, 'user-story', 'volatile', 0.4)
            ON CONFLICT (slug) DO NOTHING
            """,
            (new_slug, title or default_title),
        )
        # the remainder must exist AS a proposition so the prehension is walkable
        # (a remainder held open IS a proposition, §5.2).
        cur.execute(
            """
            INSERT INTO proposition (slug, content, kind, phase, confidence)
            VALUES (%s, %s, 'remainder', 'volatile', 0.3)
            ON CONFLICT (slug) DO NOTHING
            """,
            (slug, content),
        )
        # story --prehends--> the remainder (the story gathers the miss as origin)
        cur.execute(
            "INSERT INTO prehension (subject, predicate, object) VALUES (%s,'prehends',%s) ON CONFLICT DO NOTHING",
            (new_slug, slug),
        )
        cur.execute(
            "UPDATE remainder SET resolved_into = %s, resolved_at = now() WHERE slug = %s",
            (new_slug, slug),
        )
        conn.commit()
    return new_slug


def defer(conn: psycopg.Connection, slug: str, *, tier: str, snooze_days: int = 14) -> bool:
    """Send an open remainder to a backlog tier without authoring a story.
    - tier='younger': the near/seen backlog (off the board, still in the list).
    - tier='elder':  'New Jersey' / the unseen future — hidden, with a surface_at
      `snooze_days` out. A tick() past that date kicks it back to 'younger'.
    Returns False if there was no open remainder by that slug."""
    if tier not in ("younger", "elder"):
        raise ValueError(f"tier must be younger|elder, got {tier!r}")
    with conn.cursor() as cur:
        if tier == "elder":
            cur.execute(
                """
                UPDATE remainder
                   SET backlog = 'elder', surface_at = now() + (%s || ' days')::interval
                 WHERE slug = %s AND resolved_into IS NULL
                """,
                (snooze_days, slug),
            )
        else:
            cur.execute(
                """
                UPDATE remainder SET backlog = 'younger', surface_at = NULL
                 WHERE slug = %s AND resolved_into IS NULL
                """,
                (slug,),
            )
        affected = cur.rowcount
        conn.commit()
    return affected == 1


def tick(conn: psycopg.Connection) -> list[str]:
    """The clock advances: any elder ('New Jersey') remainder whose surface_at has
    passed is KICKED BACK to the younger backlog so it resurfaces for another look.
    (The time mechanism behind 'snoozed long enough'. Meant to be called on a pulse
    tick.) Returns the slugs that just kicked back."""
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE remainder
               SET backlog = 'younger', surface_at = NULL
             WHERE backlog = 'elder' AND resolved_into IS NULL AND surface_at <= now()
            RETURNING slug
            """
        )
        kicked = [r[0] for r in cur.fetchall()]
        conn.commit()
    return kicked
