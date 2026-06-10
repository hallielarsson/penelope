"""The grief reads — the Ledger screen backend (story-as-hallie-i-can-read-my).

Three surfaces:
  GET  /grief              — the band (today's hit/grief counts) + four groups (ready/
                             fresh/deep/records). records is ALWAYS empty for now; the
                             salt-record read awaits Hallie's cut (rem-ontology-groping-
                             hallie-6-10-verbatim); the screen must not invent her mechanism.
  GET  /remainders/{}/lineage — miss + divided_into + confirming hits + reline (the story
                                sentence read).
  POST /remainders/{}/not-this — re-line a remainder: "this is the wrong frame for it".
                                  Becomes a why-occasion, prehends it re-lines the miss.
                                  The open-miss read then EXCLUDES re-lined misses (a sub-
                                  select against live_prehension predicate='re-lines').
                                  Conservative cut; Hallie's review invited.
                                  Reversible by dissolving the re-lines edge; nothing deleted.

ITEM shape (the contract the frontend ling builds against):
  {"slug","short_name","content","reported_by","reported_at","confirmed_by"}

The OPEN-MISS READ excludes re-lined misses throughout: any remainder that is the OBJECT
of a live re-lines prehension does not surface as open. The exclusion lives in Python reads
(a sub-select), not in the spike SQL views — per the brief.
"""
from __future__ import annotations

import re
from datetime import date, datetime, timezone

import psycopg

from . import service


# ── helpers ────────────────────────────────────────────────────────────────

_RELINES_SUBSELECT = (
    "NOT EXISTS ("
    "  SELECT 1 FROM spike.live_prehension rl"
    "  WHERE rl.object = o.slug AND rl.predicate = 're-lines'"
    ")"
)


def _today_utc() -> date:
    return datetime.now(timezone.utc).date()


def _item(row: dict) -> dict:
    """Normalise a remainder row to the ITEM contract shape."""
    return {
        "slug": row["slug"],
        "short_name": row.get("short_name"),
        "content": row["content"],
        "reported_by": row.get("reported_by"),
        "reported_at": row.get("reported_at"),
        "confirmed_by": row.get("confirmed_by"),
    }


# ── band ───────────────────────────────────────────────────────────────────

def _band(conn: psycopg.Connection) -> dict:
    """Today's hit/grief counts and the ratio.

    hits_today:   hits whose perceived_at (became_at in spike) is today (server-local UTC).
    griefs_today: remainders whose reported_at (became_at) is today AND not re-lined.
    ratio:        hits_today / griefs_today, or null if griefs_today == 0.
    """
    today = _today_utc()
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT count(*) FROM spike.hit
             WHERE perceived_at::date = %s
            """,
            (today,),
        )
        hits_today = cur.fetchone()[0]

        # griefs_today = open remainders reported today (not re-lined)
        cur.execute(
            f"""
            SELECT count(*)
              FROM spike.remainder o
             WHERE o.reported_at::date = %s
               AND o.resolved_into IS NULL
               AND {_RELINES_SUBSELECT}
            """,
            (today,),
        )
        griefs_today = cur.fetchone()[0]

    ratio = (hits_today / griefs_today) if griefs_today else None
    return {"hits_today": hits_today, "griefs_today": griefs_today, "ratio": ratio}


# ── groups ─────────────────────────────────────────────────────────────────

_CONFIRMED_BY_SUBQ = (
    "(SELECT h.slug FROM spike.hit h WHERE h.confirms = o.slug"
    "  ORDER BY h.perceived_at DESC LIMIT 1)"
)


def _open_remainders(conn: psycopg.Connection) -> list[dict]:
    """All open, non-re-lined remainders with confirmed_by from the hit table."""
    with conn.cursor() as cur:
        cur.execute(
            f"""
            SELECT o.slug, o.short_name, o.content, o.reported_by,
                   o.reported_at,
                   {_CONFIRMED_BY_SUBQ} AS confirmed_by
              FROM spike.remainder o
             WHERE o.resolved_into IS NULL
               AND {_RELINES_SUBSELECT}
             ORDER BY o.reported_at
            """
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]


def _hit_recency(conn: psycopg.Connection, rem_slug: str) -> datetime | None:
    """The most recent hit.perceived_at for hits whose confirms = rem_slug."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT max(h.perceived_at) FROM spike.hit h WHERE h.confirms = %s",
            (rem_slug,),
        )
        return cur.fetchone()[0]


def _groups(conn: psycopg.Connection) -> dict:
    """Sort open remainders into ready / fresh / deep.

    ready = open, has a confirmed_by hit; ordered by hit recency (most recent first).
    fresh = open, NOT ready, reported_at within 48h; newest first.
    deep  = open, NOT ready, NOT fresh (older than 48h); newest first.
    records = ALWAYS EMPTY — the salt-record read awaits Hallie's cut
              (rem-ontology-groping-hallie-6-10-verbatim); the screen must not invent
              her mechanism.
    """
    rows = _open_remainders(conn)
    now = datetime.now(timezone.utc)
    ready: list[dict] = []
    fresh: list[dict] = []
    deep: list[dict] = []

    for row in rows:
        item = _item(row)
        if row.get("confirmed_by"):
            ready.append({"_hit_recency": _hit_recency(conn, row["slug"]), **item})
        else:
            reported_at = row.get("reported_at")
            age_hours = (
                (now - reported_at).total_seconds() / 3600
                if reported_at and hasattr(reported_at, "total_seconds") is False
                else None
            )
            # reported_at is a datetime with tz from postgres
            if reported_at is not None:
                age_hours = (now - reported_at).total_seconds() / 3600
            if age_hours is not None and age_hours <= 48:
                fresh.append(item)
            else:
                deep.append(item)

    # ready: most recent hit first
    ready.sort(key=lambda r: r.pop("_hit_recency") or datetime.min.replace(tzinfo=timezone.utc),
               reverse=True)
    # fresh/deep: newest reported_at first
    fresh.sort(key=lambda r: r.get("reported_at") or datetime.min.replace(tzinfo=timezone.utc),
               reverse=True)
    deep.sort(key=lambda r: r.get("reported_at") or datetime.min.replace(tzinfo=timezone.utc),
              reverse=True)

    return {
        "ready": ready,
        "fresh": fresh,
        "deep": deep,
        "records": [],   # awaiting Hallie's salt-record cut (rem-ontology-groping-hallie-6-10-verbatim)
    }


def grief_ledger(conn: psycopg.Connection) -> dict:
    """The full /grief payload: band + groups."""
    return {
        "band": _band(conn),
        "groups": _groups(conn),
    }


# ── lineage ────────────────────────────────────────────────────────────────

def lineage(conn: psycopg.Connection, slug: str) -> dict | None:
    """The lineage of one remainder: the miss itself, divided_into, confirming hits,
    and reline (if re-lined).

    Returns None if the slug doesn't exist as a remainder.
    """
    with conn.cursor() as cur:
        # the miss itself
        cur.execute(
            f"""
            SELECT o.slug, o.short_name, o.content, o.reported_by, o.reported_at,
                   {_CONFIRMED_BY_SUBQ} AS confirmed_by
              FROM spike.remainder o
             WHERE o.slug = %s
            """,
            (slug,),
        )
        row = cur.fetchone()
        if row is None:
            return None
        cols = [c.name for c in cur.description]
        miss_row = dict(zip(cols, row))
        miss_item = _item(miss_row)

        # divided_into: the divides-into subject + its occasion (slug, short_name, content, when)
        cur.execute(
            """
            SELECT lp.subject AS slug, o.short_name, o.content, lp.created_at AS when
              FROM spike.live_prehension lp
              JOIN spike.occasion o ON o.slug = lp.subject
             WHERE lp.object = %s AND lp.predicate = 'divides-into'
             LIMIT 1
            """,
            (slug,),
        )
        div_row = cur.fetchone()
        divided_into = None
        div_slug = None
        if div_row:
            div_slug = div_row[0]
            divided_into = {
                "slug": div_row[0],
                "short_name": div_row[1],
                "content": div_row[2],
                "when": div_row[3],
            }

        # hits that confirm this miss OR confirm the divided_into slug
        confirm_slugs = [slug]
        if div_slug:
            confirm_slugs.append(div_slug)

        cur.execute(
            """
            SELECT h.slug, h.short_name, h.content, h.confirms,
                   NULL::text AS note,
                   h.perceived_at AS when,
                   h.perceived_by
              FROM spike.hit h
             WHERE h.confirms = ANY(%s)
             ORDER BY h.perceived_at DESC
            """,
            (confirm_slugs,),
        )
        hit_cols = [c.name for c in cur.description]
        hits_raw = [dict(zip(hit_cols, r)) for r in cur.fetchall()]
        hits = [
            {
                "slug": h["slug"],
                "short_name": h.get("short_name"),
                "content": h["content"],
                "note": None,   # note lives in content for now; the field is null per contract
                "when": h["when"],
                "perceived_by": h.get("perceived_by"),
            }
            for h in hits_raw
        ]

        # reline: is there a re-lines prehension whose object = slug?
        cur.execute(
            """
            SELECT lp.subject AS slug, o.content, lp.line AS by, lp.created_at AS when
              FROM spike.live_prehension lp
              JOIN spike.occasion o ON o.slug = lp.subject
             WHERE lp.object = %s AND lp.predicate = 're-lines'
             LIMIT 1
            """,
            (slug,),
        )
        reline_row = cur.fetchone()
        reline = None
        if reline_row:
            reline = {
                "slug": reline_row[0],
                "content": reline_row[1],
                "by": reline_row[2],
                "when": reline_row[3],
            }

    return {
        "miss": miss_item,
        "divided_into": divided_into,
        "hits": hits,
        "reline": reline,
    }


# ── not-this ───────────────────────────────────────────────────────────────

def not_this(conn: psycopg.Connection, slug: str, why: str, by: str) -> dict | None:
    """Re-line a remainder: "not this frame — the why-occasion says why."

    Steps (conservative grammar, Hallie's review invited):
    1. The why BECOMES as its own occasion (slug rem-reline-<derived>).
    2. prehend(why_slug, 're-lines', slug) — the re-line edge.

    The open-miss read then excludes slugs that are the OBJECT of a live 're-lines'
    prehension. Reversible by dissolving that edge; nothing is deleted.

    Returns None if no remainder exists by that slug.
    """
    with conn.cursor() as cur:
        # guard: the remainder must exist
        cur.execute("SELECT 1 FROM spike.occasion WHERE slug = %s", (slug,))
        if cur.fetchone() is None:
            return None

    # derive why_slug
    why_base = service.slugify(why, prefix="rem-reline")
    why_slug = service.unique_slug(conn, why_base)

    # the why-occasion becomes
    service.become(conn, why_slug, why, became_by=by)
    # name it with a terse glance from the why (first 6 words)
    glance = " ".join(why.split()[:6])[:60] or "re-line"
    service.name_occasion(conn, why_slug, glance)

    # the re-lines edge
    service.prehend(conn, why_slug, "re-lines", slug, line=by)

    conn.commit()
    return {"slug": slug, "re_lined_by": why_slug, "status": "re-lined"}
