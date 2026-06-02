"""Rerack — the central move (PHILOSOPHY.md §4.2).

After any perishing (commit), the open stories must re-concresce against the new
salt. Rerack is a PURE READ: it never edits, it re-presents. That's the anti-lie
property — the board is always a live query, so it cannot show a stale snapshot;
there is no stored 'status' to go stale.

For each open story (a proposition still concrescing — not salt/locked):
  - which of its prehensions are now SATISFIED (target is salt/locked, OR a commit
    has perished for the target)
  - distance-to-satisfaction = count of still-UNMET prehensions
  - distance 0  → DO-ABLE NOW (glows)
  - a prehension whose target was DISSOLVED → the story is INVALIDATED (its ground
    was pulled; it must re-aim)
"""
from __future__ import annotations

from dataclasses import dataclass, field

import psycopg


@dataclass
class StoryState:
    slug: str
    content: str
    distance: int                       # still-unmet prehensions; 0 = do-able now
    met: list[str] = field(default_factory=list)        # satisfied prehension targets
    unmet: list[str] = field(default_factory=list)      # still-unmet targets
    invalidated_by: list[str] = field(default_factory=list)  # dissolved targets it leaned on


@dataclass
class Rerack:
    do_able_now: list[StoryState]       # distance 0, heaviest-first by caller
    concrescing: list[StoryState]       # distance > 0
    invalidated: list[StoryState]       # leaned on something dissolved


# A prehension target counts as MET when it is settled — already REAL, an object a
# story can lean on:
#   · phase salt/locked (precipitated / declared), OR
#   · a commit has perished for it (git history is salt — §5), OR
#   · it is an OBSERVATION (kind='remainder' — and hits): a measurement is an
#     object, salt-by-having-been-observed (you can't un-observe it). A story that
#     prehends a remainder leans on it as ORIGIN/evidence — already real, so MET,
#     never a thing it "waits on" (Hallie: remainders ARE salt / are Objects /
#     are measurements). object-pole = met; subject-pole (a still-concrescing
#     projection/feature) = the live aim a story actually waits on.
_MET_TARGET_SQL = """
    SELECT 1 FROM proposition tgt
     WHERE tgt.slug = %(target)s
       AND (tgt.phase IN ('salt','locked') OR tgt.kind = 'remainder')
    UNION
    SELECT 1 FROM perishing WHERE serves_slug = %(target)s
    LIMIT 1
"""


def _open_stories(conn: psycopg.Connection) -> list[tuple[str, str]]:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT slug, content FROM proposition
             WHERE kind = 'user-story' AND phase NOT IN ('salt','locked')
             ORDER BY slug
            """
        )
        return [(r[0], r[1]) for r in cur.fetchall()]


def _target_met(conn: psycopg.Connection, target: str) -> bool:
    with conn.cursor() as cur:
        cur.execute(_MET_TARGET_SQL, {"target": target})
        return cur.fetchone() is not None


def _target_dissolved(conn: psycopg.Connection, story: str, target: str) -> bool:
    """The story prehended `target` but every such prehension is now dissolved,
    and the target isn't met another way → the ground was pulled."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT count(*) FILTER (WHERE dissolved_at IS NULL) AS live,
                   count(*) AS total
              FROM prehension
             WHERE subject = %s AND object = %s
            """,
            (story, target),
        )
        live, total = cur.fetchone()
    return total > 0 and live == 0


def rerack(conn: psycopg.Connection) -> Rerack:
    """Re-concresce all open stories against current salt. Pure read."""
    do_able, concrescing, invalidated = [], [], []
    for slug, content in _open_stories(conn):
        with conn.cursor() as cur:
            # the story's live prehension targets. A remainder it prehends IS counted
            # (it's an object — a measurement, salt-by-being-observed — and _target_met
            # returns true for it, so it adds NO distance: met-by-being-already-real,
            # not a blocker). We only drop internal completion-event slugs (assignment
            # plumbing, not grounds at all).
            cur.execute(
                "SELECT DISTINCT object FROM live_prehension "
                "WHERE subject = %s AND object NOT LIKE 'complete-%%'",
                (slug,),
            )
            targets = [r[0] for r in cur.fetchall()]
            cur.execute(
                "SELECT DISTINCT object FROM prehension "
                "WHERE subject = %s AND object NOT LIKE 'complete-%%'",
                (slug,),
            )
            ever = [r[0] for r in cur.fetchall()]

        met, unmet = [], []
        for t in targets:
            (met if _target_met(conn, t) else unmet).append(t)
        dissolved = [t for t in ever if t not in targets and _target_dissolved(conn, slug, t)]

        st = StoryState(slug, content, distance=len(unmet),
                        met=sorted(met), unmet=sorted(unmet),
                        invalidated_by=sorted(dissolved))
        if dissolved:
            invalidated.append(st)
        elif st.distance == 0 and targets:   # met everything it prehends, and it prehends something
            do_able.append(st)
        else:
            concrescing.append(st)

    concrescing.sort(key=lambda s: s.distance)
    return Rerack(do_able_now=do_able, concrescing=concrescing, invalidated=invalidated)


def emit_not_met(conn: psycopg.Connection, *, judged_by: str = "rerack") -> list[str]:
    """A story found NOT MET (its ground dissolved → invalidated) auto-emits a
    Remainder — rendered grief, not silent regression (§8). Held LIGHTLY (volatile,
    never salted) and FRAME-ATTRIBUTED: the verdict is 'not met FROM THIS FRAME',
    never an absolute claim about an external truth (situated coherence, not
    correspondence — `progress-is-situated-not-correspondence`). Until a stakes-
    having entity SIGNS OFF (deferred — that's the human-only lock act), it stays a
    provisional, withdrawable perception. Idempotent: skips stories that already
    have an open not-met remainder from this frame. Returns slugs newly emitted."""
    from . import remainders as remainder_engine
    r = rerack(conn)
    newly: list[str] = []
    for st in r.invalidated:
        marker = f"not-met[{judged_by}]:{st.slug}"
        with conn.cursor() as cur:
            cur.execute(
                "SELECT 1 FROM remainder WHERE resolved_into IS NULL AND content LIKE %s",
                (marker + "%",),
            )
            if cur.fetchone() is not None:
                continue  # already grieving this story from this frame — don't pile on
        grounds = ", ".join(st.invalidated_by) or "a dissolved ground"
        content = (f"{marker} judged not-met from frame [{judged_by}]: leaned on "
                   f"{grounds}, which dissolved. Held lightly (provisional, never "
                   f"salted) until a stakes-having entity signs off. Re-aim or reconcile.")
        remainder_engine.drop(conn, content, reported_by=judged_by)
        newly.append(st.slug)
    return newly
