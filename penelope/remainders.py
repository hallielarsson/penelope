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


def list_all(conn: psycopg.Connection, include_resolved: bool = False) -> list[dict]:
    """The remainders. Open ones first (the grief still un-rested); resolved ones
    only when asked, showing what divided into each."""
    with conn.cursor() as cur:
        if include_resolved:
            cur.execute(
                """
                SELECT slug, content, reported_by, reported_at,
                       resolved_into, resolved_at
                  FROM remainder
                 ORDER BY (resolved_into IS NOT NULL), reported_at
                """
            )
        else:
            cur.execute(
                """
                SELECT slug, content, reported_by, reported_at,
                       NULL AS resolved_into, NULL AS resolved_at
                  FROM remainder
                 WHERE resolved_into IS NULL
                 ORDER BY reported_at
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
