"""The retrospective interface (r14) — reading a sprint's accrued evidence.

Penelope is built to read its own perishing record; a retrospective is the natural
read. Maps onto Hallie's Sprint Retrospective Protocol:
  - "What went well"          → the HITS accrued (aims that landed, §r9)
  - "What could have gone better" → the open REMAINDERS (misses still un-rested, §8)
  - the work that perished     → the COMMITS that served the sprint's stories (§5)

A retro is a PURE READ over what already happened — Hits, Remainders, commits —
grouped by the sprint that accrued them. It does not judge or salt anything; it
assembles the evidence so a stakes-having entity can review (and, later, sign off).
The reckoning is always the author's (§8); this just lays the ledger out.

Frame-honest: a "not-met" remainder carries which frame judged it (§r12), so the
retro shows verdicts as situated, never as absolute truth.
"""
from __future__ import annotations

import psycopg

from . import sprints as sprint_engine
from . import perishing as perishing_engine


def for_sprint(conn: psycopg.Connection, sprint_slug: str) -> dict:
    """Assemble the retrospective ledger for one sprint: its planned stories, and
    for each — the Hits that confirm it (what went well), the open Remainders it
    prehends (what could have gone better), and the commits that perished toward it."""
    stories = sprint_engine.planned_stories(conn, sprint_slug)
    story_slugs = [s["slug"] for s in stories]

    went_well: list[dict] = []      # hits
    could_be_better: list[dict] = []  # open remainders
    perished: list[dict] = []       # commits

    with conn.cursor() as cur:
        if story_slugs:
            # HITS confirming any of the sprint's stories — "what went well"
            cur.execute(
                """
                SELECT slug, content, perceived_by, perceived_at, confirms
                  FROM hit WHERE confirms = ANY(%s)
                 ORDER BY perceived_at DESC
                """,
                (story_slugs,),
            )
            cols = [c.name for c in cur.description]
            went_well = [dict(zip(cols, r)) for r in cur.fetchall()]

            # open REMAINDERS prehended by the sprint's stories — "what could be better"
            cur.execute(
                """
                SELECT DISTINCT r.slug, r.content, r.reported_by, r.reported_at, lp.subject AS via_story
                  FROM live_prehension lp
                  JOIN remainder r ON r.slug = lp.object
                 WHERE lp.subject = ANY(%s) AND lp.predicate = 'prehends'
                   AND r.resolved_into IS NULL
                 ORDER BY r.reported_at
                """,
                (story_slugs,),
            )
            cols = [c.name for c in cur.description]
            could_be_better = [dict(zip(cols, r)) for r in cur.fetchall()]

    # commits that perished toward each story (the work that actually happened)
    seen_commits = set()
    for s in story_slugs:
        for c in perishing_engine.commits_for(conn, s):
            key = (c["commit_sha"], s)
            if key in seen_commits:
                continue
            seen_commits.add(key)
            perished.append({**c, "served": s})

    return {
        "sprint": sprint_slug,
        "stories": stories,
        "went_well": went_well,            # hits — what landed
        "could_be_better": could_be_better, # open remainders — what missed
        "perished": perished,              # commits — the work that happened
        "counts": {
            "stories": len(stories),
            "hits": len(went_well),
            "open_remainders": len(could_be_better),
            "commits": len(perished),
        },
    }


def overview(conn: psycopg.Connection) -> list[dict]:
    """A one-line retro summary per sprint (counts of stories / hits / open misses),
    newest first — the entry point to pick a sprint to review."""
    out = []
    for s in sprint_engine.list_sprints(conn):
        r = for_sprint(conn, s["slug"])
        out.append({
            "sprint": s["slug"], "title": s["content"], "is_current": s["is_current"],
            "grieving": s.get("grieving", 0), **r["counts"],
        })
    return out
