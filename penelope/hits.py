"""Hits — the symmetric inverse of remainders (r9).

A remainder records a MISS (the windage of an aim that fell short). A hit records
a LANDING: the perception that an aim struck true — a promise kept, an arrival,
forward progress felt. The grief engine gets a joy engine.

Asymmetry worth noting: a remainder sits OPEN as grief until something divides
into it. A hit perishes into salt the moment it is perceived — it is already an
actual event (a perception that happened, dated, with stakes). You don't resolve
a hit; you just record that it landed.

No `is`. A hit is an occasion of arrival, immortal once perceived.
"""
from __future__ import annotations

import re

import psycopg


def _slugify(content: str) -> str:
    words = re.findall(r"[a-z0-9]+", content.lower())[:5]
    return f"hit-{'-'.join(words) or 'landing'}"[:60]


def record(conn: psycopg.Connection, content: str,
           *, perceived_by: str | None = None, confirms: str | None = None) -> str:
    """Record a perceived landing. Returns the slug. Slug collisions get a numeric
    suffix (two distinct perceptions never silently merge). `confirms` may name the
    projection this hit confirms landed (optional — a hit can be free-standing)."""
    base = _slugify(content)
    with conn.cursor() as cur:
        if confirms is not None:
            cur.execute("SELECT 1 FROM proposition WHERE slug = %s", (confirms,))
            if cur.fetchone() is None:
                confirms = None  # don't invent a proposition to confirm
        slug, n = base, 1
        while True:
            cur.execute("SELECT 1 FROM hit WHERE slug = %s", (slug,))
            if cur.fetchone() is None:
                break
            n += 1
            slug = f"{base}-{n}"
        cur.execute(
            "INSERT INTO hit (slug, content, perceived_by, confirms) VALUES (%s,%s,%s,%s)",
            (slug, content, perceived_by, confirms),
        )
        conn.commit()
    return slug


def list_all(conn: psycopg.Connection) -> list[dict]:
    """The landings, newest first — the joy in the plan rendered alongside grief."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT slug, content, short_name, perceived_by, perceived_at, confirms FROM hit ORDER BY perceived_at DESC"
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]
