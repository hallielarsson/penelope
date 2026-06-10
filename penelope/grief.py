"""The grief reads — the Ledger screen backend (story-as-hallie-i-can-read-my).

Four surfaces:
  GET  /grief              — the band (today's hit/grief counts) + four groups (ready/
                             fresh/deep/records). records = open remainders that ARE the
                             object of a live prehends edge whose subject is story-/bugfix-/
                             sprint-prefixed. Grief is where its lure-data is unconsumed.
  GET  /remainders/{}/lineage — miss + divided_into + confirming hits + reline (the story
                                sentence read).
  GET  /remainders/{}/rest-candidates — up to 6 ranked candidate story/bugfix occasions
                                        that might gather this remainder (RECOGNITION OVER
                                        RECALL — the graph remembers for her).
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
import string
from datetime import date, datetime, timezone

import psycopg

from . import service


# ── stopwords for token-overlap scoring ───────────────────────────────────────

_STOPWORDS = frozenset({
    "the", "and", "for", "that", "this", "with", "from", "have", "will",
    "into", "been", "which", "they", "them", "their", "what", "when",
    "where", "here", "there", "then", "than", "also", "just", "does",
    "only", "such", "both", "each", "some", "more", "very", "was", "are",
    "not", "but", "its", "had", "has", "all", "out", "one", "can",
})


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


def _record_slugs(conn: psycopg.Connection) -> frozenset[str]:
    """Open remainders that ARE the object of a live prehends edge whose subject is
    story-/bugfix-/sprint-prefixed — their lure-data is consumed as ground.
    Grief is where its lure-data is unconsumed."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT DISTINCT r.slug
              FROM spike.remainder r
             WHERE r.resolved_into IS NULL
               AND EXISTS (
                     SELECT 1 FROM spike.live_prehension lp
                      WHERE lp.object = r.slug
                        AND lp.predicate = 'prehends'
                        AND (   lp.subject LIKE 'story-%'
                             OR lp.subject LIKE 'bugfix-%'
                             OR lp.subject LIKE 'sprint-%')
                   )
            """
        )
        return frozenset(r[0] for r in cur.fetchall())


def _records_group(conn: psycopg.Connection, record_slugs: frozenset[str]) -> list[dict]:
    """The records shelf: open remainders consumed as ground by a story/bugfix/sprint.
    Newest first."""
    if not record_slugs:
        return []
    with conn.cursor() as cur:
        cur.execute(
            f"""
            SELECT o.slug, o.short_name, o.content, o.reported_by,
                   o.reported_at,
                   {_CONFIRMED_BY_SUBQ} AS confirmed_by
              FROM spike.remainder o
             WHERE o.slug = ANY(%s)
             ORDER BY o.reported_at DESC
            """,
            (list(record_slugs),),
        )
        cols = [c.name for c in cur.description]
        return [_item(dict(zip(cols, row))) for row in cur.fetchall()]


def _groups(conn: psycopg.Connection) -> dict:
    """Sort open remainders into ready / fresh / deep / records.

    records = open remainders that ARE the object of a live prehends edge whose subject
              is story-/bugfix-/sprint-prefixed (their lure-data is consumed as ground).
              Grief is where its lure-data is unconsumed. Removed from fresh/deep (groups
              stay disjoint). Newest first.
    ready   = open, NOT a record, has a confirmed_by hit; most recent hit first.
    fresh   = open, NOT a record, NOT ready, reported_at within 48h; newest first.
    deep    = open, NOT a record, NOT ready, NOT fresh (older than 48h); newest first.
    """
    record_slugs = _record_slugs(conn)
    rows = _open_remainders(conn)
    now = datetime.now(timezone.utc)
    ready: list[dict] = []
    fresh: list[dict] = []
    deep: list[dict] = []

    for row in rows:
        # records are disjoint from ready/fresh/deep
        if row["slug"] in record_slugs:
            continue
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
        "records": _records_group(conn, record_slugs),
    }


def grief_ledger(conn: psycopg.Connection) -> dict:
    """The full /grief payload: band + groups."""
    return {
        "band": _band(conn),
        "groups": _groups(conn),
    }


# ── rest-candidates ────────────────────────────────────────────────────────


def _tokenize(text: str) -> set[str]:
    """Lowercase tokens >3 chars, stripping punctuation, ignoring stopwords."""
    clean = text.lower().translate(str.maketrans(string.punctuation, " " * len(string.punctuation)))
    return {t for t in clean.split() if len(t) > 3 and t not in _STOPWORDS}


def rest_candidates(conn: psycopg.Connection, slug: str) -> list[dict] | None:
    """Ranked rest-candidates for one remainder (RECOGNITION OVER RECALL — the graph
    remembers for her). Returns None if the slug is unknown.

    Scoring in priority order (dedupe by slug, keep the strongest reason):
      a. score 100 — subjects of live prehends edges TO this remainder where subject
                     is story-/bugfix-/sprint-prefixed ("already gathers this miss").
      b. score 80  — if the remainder has a confirming hit, and that hit also lands-on
                     a story, offer that story ("the vouching hit points here").
      c. score 60  — stories planned (plans edges) by any sprint that prehends this rem
                     ("in the cut that gathers it").
      d. score 40  — story-/bugfix- occasions with became_at same date as this rem,
                     newest first, max 2 ("born the same day").
      e. score 20  — token overlap between rem short_name+content and candidate short_names;
                     max 2 candidates, top 2 shared words named in why ("shares: w1, w2").

    Max 6 candidates, ranked by score desc. content_clip = first 80 chars of content.
    """
    with conn.cursor() as cur:
        # guard: the remainder must exist
        cur.execute(
            "SELECT o.slug, o.content, o.short_name, o.reported_at "
            "  FROM spike.remainder o WHERE o.slug = %s",
            (slug,),
        )
        row = cur.fetchone()
        if row is None:
            return None
        rem_slug, rem_content, rem_short_name, rem_reported_at = row
        rem_date = rem_reported_at.date() if rem_reported_at else None

    candidates: dict[str, dict] = {}   # slug -> {slug, short_name, content_clip, why, score}

    def _add(cand_slug: str, score: int, why: str, short_name: str, content: str) -> None:
        if cand_slug in candidates:
            if candidates[cand_slug]["score"] >= score:
                return   # keep the stronger reason
        candidates[cand_slug] = {
            "slug": cand_slug,
            "short_name": short_name,
            "content_clip": (content or "")[:80],
            "why": why,
            "score": score,
        }

    def _occasion_fields(cur: psycopg.Cursor, slugs: list[str]) -> dict[str, tuple[str, str]]:
        """Return {slug: (short_name, content)} for the given slugs."""
        if not slugs:
            return {}
        cur.execute(
            "SELECT o.slug, o.short_name, o.content FROM spike.occasion o WHERE o.slug = ANY(%s)",
            (slugs,),
        )
        return {r[0]: (r[1] or "", r[2] or "") for r in cur.fetchall()}

    with conn.cursor() as cur:
        # a. score 100: subjects of live prehends edges TO this rem, story/bugfix/sprint prefix
        cur.execute(
            """
            SELECT lp.subject
              FROM spike.live_prehension lp
             WHERE lp.object = %s AND lp.predicate = 'prehends'
               AND (lp.subject LIKE 'story-%%' OR lp.subject LIKE 'bugfix-%%'
                    OR lp.subject LIKE 'sprint-%%')
            """,
            (slug,),
        )
        a_slugs = [r[0] for r in cur.fetchall()]
        if a_slugs:
            fields = _occasion_fields(cur, a_slugs)
            for s in a_slugs:
                sn, ct = fields.get(s, ("", ""))
                _add(s, 100, "already gathers this miss", sn, ct)

        # b. score 80: vouching hit points here — hit confirms rem AND lands-on a story
        cur.execute(
            """
            SELECT DISTINCT lp2.object
              FROM spike.hit h
              JOIN spike.live_prehension lp2
                ON lp2.subject = h.slug AND lp2.predicate = 'lands-on'
             WHERE h.confirms = %s
               AND (lp2.object LIKE 'story-%%' OR lp2.object LIKE 'bugfix-%%')
            """,
            (slug,),
        )
        b_slugs = [r[0] for r in cur.fetchall()]
        if b_slugs:
            fields = _occasion_fields(cur, b_slugs)
            for s in b_slugs:
                sn, ct = fields.get(s, ("", ""))
                _add(s, 80, "the vouching hit points here", sn, ct)

        # c. score 60: stories planned by any sprint that prehends this rem
        cur.execute(
            """
            SELECT DISTINCT lp_plans.object
              FROM spike.live_prehension lp_sprint
              JOIN spike.live_prehension lp_plans
                ON lp_plans.subject = lp_sprint.subject
               AND lp_plans.predicate = 'plans'
             WHERE lp_sprint.object = %s
               AND lp_sprint.subject LIKE 'sprint-%%'
               AND (lp_plans.object LIKE 'story-%%' OR lp_plans.object LIKE 'bugfix-%%')
            """,
            (slug,),
        )
        c_slugs = [r[0] for r in cur.fetchall()]
        if c_slugs:
            fields = _occasion_fields(cur, c_slugs)
            for s in c_slugs:
                sn, ct = fields.get(s, ("", ""))
                _add(s, 60, "in the cut that gathers it", sn, ct)

        # d. score 40: story-/bugfix- occasions born on the same date, max 2
        if rem_date is not None:
            cur.execute(
                """
                SELECT o.slug, o.short_name, o.content, o.became_at
                  FROM spike.occasion o
                 WHERE o.became_at::date = %s
                   AND (o.slug LIKE 'story-%%' OR o.slug LIKE 'bugfix-%%')
                   AND o.slug != %s
                 ORDER BY o.became_at DESC
                 LIMIT 2
                """,
                (rem_date, slug),
            )
            for r in cur.fetchall():
                _add(r[0], 40, "born the same day", r[1] or "", r[2] or "")

        # e. score 20: token overlap — max 2 candidates, top 2 shared words in why
        rem_tokens = _tokenize((rem_short_name or "") + " " + (rem_content or ""))
        if rem_tokens:
            cur.execute(
                """
                SELECT o.slug, o.short_name, o.content
                  FROM spike.occasion o
                 WHERE (o.slug LIKE 'story-%%' OR o.slug LIKE 'bugfix-%%')
                   AND o.slug != %s
                 LIMIT 500
                """,
                (slug,),
            )
            scored_overlap: list[tuple[int, list[str], str, str, str]] = []
            for r in cur.fetchall():
                cand_tokens = _tokenize((r[1] or "") + " " + (r[2] or ""))
                shared = rem_tokens & cand_tokens
                if shared:
                    scored_overlap.append((len(shared), sorted(shared), r[0], r[1] or "", r[2] or ""))
            scored_overlap.sort(key=lambda x: -x[0])
            for _, shared_words, cand_slug, sn, ct in scored_overlap[:2]:
                top2 = shared_words[-2:]   # highest alphabetically as proxy; already sorted
                why = "shares: " + ", ".join(top2)
                _add(cand_slug, 20, why, sn, ct)

    # sort by score desc, take top 6
    result = sorted(candidates.values(), key=lambda x: -x["score"])[:6]
    return result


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
