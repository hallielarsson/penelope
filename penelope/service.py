"""The service layer — the one door between the app and the storage grammar.

Hallie's keystone (rem-architecture-hallie-the-keystone): the cutover to the spike
one-table grammar does NOT happen by rewriting inline SQL across ~18 endpoints (that
re-scatters the grammar — the duplicated-logic bug class, one level up). It happens by
putting THIS layer between the endpoints and the storage. Endpoints call
`service.board(observer)`; the service speaks occasion-grammar; the schema becomes ONE
swappable thing behind ONE interface.

Why this is the debt-free native path (rem-cutover-path-decided-hallie-native):
  - endpoints go thin — no SQL in a call-site means the death-mask debt can't live there;
  - the grammar gets ONE home (phase_at, reads_as_open_miss, the occasion reads), not 18
    copies that drift;
  - the cutover is ONE swap (`SCHEMA` below), reversible + atomic + no split-brain;
  - it ENFORCES modality-read-not-stored: every read goes through the spike resolvers, so
    nothing can read a stale stored column — there is one door, and the door reads live.

The spike SQL functions ARE the service interface, in the DB: board_card / phase_at /
reads_as_open_miss / yield_at / landings_on / prehend / dissolve. This module is the thin
typed Python wrapper over them. We grow it one method at a time (the native cutover is
incremental); each method is verified before the next. `public` stays intact as the
recoverable safety net throughout — supersedes-not-delete, no Year-Zero.
"""
from __future__ import annotations

import re

import psycopg

from . import db


def slugify(content: str, *, prefix: str = "", maxlen: int = 60) -> str:
    """Content → a slug stem (the legacy _slugify shape: first ~5 lowercase word-tokens,
    hyphenated), optionally prefixed. The caller de-dupes against existing occasions."""
    words = re.findall(r"[a-z0-9]+", content.lower())[:6]
    stem = "-".join(words) or "occasion"
    return (f"{prefix}-{stem}" if prefix else stem)[:maxlen]


def unique_slug(conn: psycopg.Connection, base: str) -> str:
    """`base`, or base-2/base-3/… — the first not already an occasion."""
    with conn.cursor() as cur:
        slug, n = base, 1
        while True:
            cur.execute(f"SELECT 1 FROM {SCHEMA}.occasion WHERE slug = %s", (slug,))
            if cur.fetchone() is None:
                return slug
            n += 1
            slug = f"{base}-{n}"

# THE SWAP POINT. Today the live app still reads `public` via the legacy engines; this
# service reads the one-table grammar from `SCHEMA`. When every endpoint has moved onto
# the service, flipping the whole app's grammar is changing this one string (and the
# write path) — not touching call-sites. `public` is never dropped; it remains the
# fallback and the audit trail.
SCHEMA = "spike"


def board(conn: psycopg.Connection, observer: str | None = None) -> list[dict]:
    """The board, read in the one-table grammar from `observer`'s frame. Every modal
    quality — phase, role, yield, contested, open-miss-ness — is COMPUTED at the
    prehension by spike.board_card(), never read off a stored column. The same occasion
    reads a different phase to a different observer, because phase is a fact about the
    prehension, not the node (§7, the anti-lie guarantee, made structural).

    This is the pattern exemplar for the whole service layer: the endpoint hands us only
    the observer; we return rendered rows; no SQL and no grammar leaks into the call-site.
    """
    with conn.cursor() as cur:
        cur.execute(f"SELECT * FROM {SCHEMA}.board_card(%s)", (observer,))
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]


def _center_and_radius(cur, schema: str, slug: str, max_hops: int = 8) -> dict:
    """DEFINE the center, don't receive it. An occasion isn't its own center — a polygon
    vertex isn't a circle. The center is the SUBLIME it is ultimately lured toward (walk UP
    the lure-chain — where `slug` is the OBJECT — to the first green-light); the radius is
    the hop-distance to it. Two numbers specify the whole orientation: you don't enumerate
    the neighborhood, you name what it's pulled toward and how far it is. (Hallie: a circle
    is center + radius, not infinitely many sides.) Returns {center, radius, via} or center
    None if nothing lures it yet — an occasion not-yet-aimed has no circle, honestly."""
    frontier = [slug]
    seen = {slug}
    via: list[str] = []
    for hop in range(1, max_hops + 1):
        cur.execute(
            f"SELECT subject, object FROM {schema}.live_prehension WHERE object = ANY(%s)",
            (frontier,),
        )
        rows = cur.fetchall()
        if not rows:
            break
        nxt = []
        for subj, _obj in rows:
            if subj in seen:
                continue
            seen.add(subj)
            nxt.append(subj)
        # has any reached node a kind that reads as a sublime/green-light? content marks it.
        if nxt:
            cur.execute(
                f"SELECT slug, content FROM {schema}.occasion WHERE slug = ANY(%s)",
                (nxt,),
            )
            for cslug, content in cur.fetchall():
                if cslug.startswith("sublime") or cslug == "event-horizon":
                    return {"center": cslug, "radius": hop, "via": via, "content": content}
        via.append(nxt[0] if nxt else "")
        frontier = nxt
    return {"center": None, "radius": None, "via": via}


def focus(conn: psycopg.Connection, slug: str, observer: str | None = None) -> dict:
    """One occasion read in the one-table grammar, with its CENTER DEFINED — not received.

    `here` is the occasion you're standing on (modality read at the prehension by board_card,
    the same live resolver as the board). `circle` is its definition: the SUBLIME it is
    ultimately lured toward (center) and the hop-distance to it (radius) — read UP the
    lure-chain, the two numbers that orient the whole neighborhood without enumerating it.

    The neighborhood walks both directions of the standing spatial grammar: `lures` float up
    (occasions that prehend `slug` — it is their OBJECT, reaching toward it), `grounds` sink
    down (what it prehends — it is the SUBJECT reaching back). Honest-empty `here: None` if
    the slug isn't an occasion; `circle.center: None` if nothing lures it yet (not-yet-aimed).
    No grammar leaks to the call-site.
    """
    s = SCHEMA
    with conn.cursor() as cur:
        # here — the occasion you stand on, modality read live (same resolver as the board)
        cur.execute(f"SELECT * FROM {s}.board_card(%s) WHERE slug = %s", (observer, slug))
        row = cur.fetchone()
        if row is None:
            return {"slug": slug, "here": None, "circle": {"center": None, "radius": None},
                    "lures": [], "grounds": []}
        here = dict(zip([c.name for c in cur.description], row))

        # DEFINE the center + radius: walk up the lure-chain to the sublime that pulls it
        circle = _center_and_radius(cur, s, slug)

        # what LURES it — live prehensions where `slug` is the OBJECT (UP)
        cur.execute(
            f"""SELECT lp.subject AS slug, lp.predicate, o.content
                  FROM {s}.live_prehension lp JOIN {s}.occasion o ON o.slug = lp.subject
                 WHERE lp.object = %s ORDER BY lp.subject""",
            (slug,),
        )
        cols = [c.name for c in cur.description]
        lures = [dict(zip(cols, r)) for r in cur.fetchall()]

        # what it PREHENDS — live prehensions where `slug` is the SUBJECT (DOWN)
        cur.execute(
            f"""SELECT lp.object AS slug, lp.predicate, o.content
                  FROM {s}.live_prehension lp JOIN {s}.occasion o ON o.slug = lp.object
                 WHERE lp.subject = %s ORDER BY lp.object""",
            (slug,),
        )
        grounds = [dict(zip(cols, r)) for r in cur.fetchall()]

    return {"slug": slug, "here": here, "circle": circle, "lures": lures, "grounds": grounds}


# The legacy field view (penelope.js renderField) reads a `kind` to decide lures
# (event-horizon/sublime = ∞-mass), sprint-drop, sizing, and the past-salt filter set.
# `kind` is the substance residue the spike SHEDS — but it is not GONE, it is COMPUTABLE:
# the same slug-shape read the spike already uses (service._center_and_radius checks
# `slug.startswith("sublime")`). So we DERIVE it live at the read, never store it — a
# computed projection of slug+role, not a column. This is a STRANGLER SEAM, not a death-
# mask: the value is recomputed every read (it cannot go stale), and it RETIRES the moment
# the TS field view reads `role` natively and stops asking for `kind`. (rem-scope-miss-
# claude-6-9: the TS layer strangled traversal/cards/filter but NOT the field; until it
# does, the monolith field renders correctly off this derived read.)
_KIND_BY_PREFIX = {
    "story": "user-story", "sprint": "sprint", "version": "version",
    "projection": "version", "proj": "version", "art": "artifact",
    "bugfix": "bugfix", "obs": "remainder", "dread": "dread", "frame": "user-frame",
}


def _derive_kind(slug: str, role: str | None) -> str:
    """Read a legacy `kind` from slug-shape + role — COMPUTED, never stored (the spike has
    no kind column). event-horizon and sublime are the load-bearing lures; the rest fall
    out of the slug prefix, defaulting to 'proposition'. A miss-shaped slug reads 'remainder'."""
    if slug == "event-horizon":
        return "event-horizon"
    if slug.startswith("sublime"):
        return "sublime"
    for prefix, kind in _KIND_BY_PREFIX.items():
        if slug.startswith(prefix):
            return kind
    if slug.startswith(("rem", "nv", "ct")):
        return "remainder"
    if slug.startswith("hit"):
        return "hit"
    return "proposition"


def propositions(conn: psycopg.Connection, observer: str | None = None) -> list[dict]:
    """The legacy `/propositions` read, native. The old call-site asked the substance
    schema for every node WITH its stored kind/phase/confidence — exactly the residue
    the spike sheds. Here there is no proposition TABLE: there are occasions, and every
    modal quality is read at the prehension by board_card(). So "list the propositions"
    becomes "read every occasion's card from `observer`'s frame", densest first — the
    mass that curves the planning space (§1), computed live, never a stored status (§7).

    Same shape as board() because in the one-table grammar a board card IS the projection
    of an occasion; we differ only in ordering (density-first, the legacy contract) so the
    endpoint can move onto the service without the caller noticing the grammar changed
    underneath it. That invisibility is the strangler working — the fig grew, the leaf
    looks the same.

    Two DERIVED legacy aliases ride along (computed per read, never stored — see
    _derive_kind): `kind` (slug+role → the field view's lure/sprint/sizing reads) and
    `prehension_density` (the legacy name for `density`). They let the monolith field
    render correctly off the native grammar, and retire when the TS field view reads
    role/density natively."""
    rows = board(conn, observer)
    rows.sort(key=lambda r: (-(r.get("density") or 0), r.get("slug") or ""))
    # the dated door (story-dated-door-for-becomings): occasions serve their
    # became_by/became_at so pages can stop apologizing for snapshots.
    with conn.cursor() as cur:
        cur.execute(f"SELECT slug, became_by, became_at FROM {SCHEMA}.occasion")
        born = {s: (by, at) for s, by, at in cur.fetchall()}
    for r in rows:
        r["kind"] = _derive_kind(r["slug"], r.get("role"))
        r["prehension_density"] = r.get("density", 0)
        by_at = born.get(r["slug"])
        if by_at:
            r["became_by"] = by_at[0]
            r["became_at"] = by_at[1].isoformat() if by_at[1] else None
    return rows


def prehensions(conn: psycopg.Connection) -> list[dict]:
    """The live prehensions — the edges, the only way occasions relate (no `is`, §1).
    Reads `live_prehension` (the view that already hides dissolved edges: currency IS
    being-prehended-now, §7), so a dissolved prehension simply isn't here. The board
    draws these as the association lines between cards."""
    with conn.cursor() as cur:
        cur.execute(
            # ORDER BY id second: stable for the eye — same edges, same order, every
            # read (the ledger shuffled underfoot after each write, rem 6/12).
            # note/line/created_at ride along so the mail's thread can render each
            # edge as a letter (who spoke, when, what they said).
            f"SELECT id, subject, predicate, object, note, line, created_at"
            f"  FROM {SCHEMA}.live_prehension ORDER BY subject, id"
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]


def remainders(conn: psycopg.Connection, observer: str | None = None) -> list[dict]:
    """The misses, read native. In the old schema a remainder was a side-table row with a
    `resolved_into` flag; open-vs-rested was a stored fact. Here "open miss" is READ at the
    prehension by reads_as_open_miss() — an occasion felt-miss by someone AND not yet
    divided-into. So this is the grief inbox computed live: the occasions that read as a
    still-open miss (or a contested landing — a landing that has NOT laundered away a live
    miss; board_card checks contested FIRST so the map can't say handled while the territory
    says miss). Densest first — the heaviest grief leans on the most."""
    return [
        r for r in propositions(conn, observer)
        if r.get("reads_open") or r.get("role") in ("miss", "contested")
    ]


def hits(conn: psycopg.Connection) -> list[dict]:
    """The landings, read native. A Hit was a side-table row; here it is a `lands-on`
    prehension — a perceived landing pointing at the occasion it landed on (including,
    now, a landing on a raw remainder: the symmetric Miss the old FK wall forbade). We
    read the edges, not a table: subject (the hit-occasion), object (what it landed on),
    and the hit-occasion's own content via the join, so the call-site gets the landing
    AND what it says without a second query."""
    with conn.cursor() as cur:
        cur.execute(
            f"""SELECT lp.subject AS slug, o.content, lp.object AS lands_on
                  FROM {SCHEMA}.live_prehension lp
                  JOIN {SCHEMA}.occasion o ON o.slug = lp.subject
                 WHERE lp.predicate = 'lands-on'
                 ORDER BY lp.subject""",
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]


def standup(conn: psycopg.Connection, cut: str | None = None) -> dict:
    """The STAND UP VIEW (story-standup-*): the Trello-legible board worked BACKWARD from a
    stand-up. Four columns, each a COMPUTED READING of prehension (never a stored status — the
    beat frequency: Scrum surface, prehension-true depth). Runs on THE CUT (a sprint, default
    the current one); a card is a story the cut plans:

      done    — a sign-off Hit has landed on it (lands-on). 'finished since last stand-up.'
      blocked — a live depends-on whose ground is NOT done, OR an owed sign-off not yet signed.
                (the first thing the room should see — surfaced over doing.)
      doing   — assigned + not blocked + not done. 'what I'm on now.'
      next    — not assigned / not started, not blocked, not done. 'what I pick up next.'

    Precedence done > blocked > doing > next (a card shows in exactly one). Grouped flat here;
    the UI groups by person (story-standup-grouped-by-person). `cut` defaults to the current
    sprint — the sprint the stand-up is ABOUT (story-standup-runs-on-the-cut)."""
    from . import sprints as sprint_engine
    from . import assignment as assign_engine
    s = SCHEMA
    fallback = False
    if cut is None:
        cut = sprint_engine.current(conn)
    if cut is None:
        # is_current is the live gap (story-is-current-is-read-not-stored) — nothing reads
        # current yet. Until that's aimed, fall back to the sprint that plans the MOST stories
        # (the most-aimed cut = the one a stand-up would most plausibly be about), so the view
        # is reviewable now. Flagged so the UI can say "showing X (no current set)".
        with conn.cursor() as cur:
            cur.execute(
                f"""SELECT lp.subject, count(*) AS n
                      FROM {s}.live_prehension lp
                      JOIN {s}.occasion o ON o.slug = lp.subject AND o.slug LIKE 'sprint%'
                     WHERE lp.predicate='plans'
                     GROUP BY lp.subject ORDER BY n DESC LIMIT 1"""
            )
            row = cur.fetchone()
            if row:
                cut, fallback = row[0], True
    out: dict = {"cut": cut, "fallback": fallback,
                 "columns": {"done": [], "blocked": [], "doing": [], "next": []}}
    if not cut:
        return out
    with conn.cursor() as cur:
        # stories the cut plans
        cur.execute(
            f"""SELECT lp.object AS story, o.content
                  FROM {s}.live_prehension lp JOIN {s}.occasion o ON o.slug = lp.object
                 WHERE lp.subject = %s AND lp.predicate = 'plans' ORDER BY lp.object""",
            (cut,),
        )
        planned = cur.fetchall()
        if not planned:
            return out
        slugs = [r[0] for r in planned]
        # which planned stories have a sign-off Hit landed (done)
        cur.execute(
            f"SELECT DISTINCT object FROM {s}.live_prehension WHERE predicate='lands-on' AND object = ANY(%s)",
            (slugs,),
        )
        done = {r[0] for r in cur.fetchall()}
        # which have a live depends-on whose GROUND is not itself done (blocked-by-dep)
        cur.execute(
            f"""SELECT lp.subject AS dependent, lp.object AS ground
                  FROM {s}.live_prehension lp
                 WHERE lp.predicate='depends-on' AND lp.subject = ANY(%s)""",
            (slugs,),
        )
        dep_block = set()
        for dependent, ground in cur.fetchall():
            if ground not in done:           # ground unfinished → dependent is blocked
                dep_block.add(dependent)
        # which OWE a sign-off that hasn't landed (blocked-by-signoff)
        cur.execute(
            f"""SELECT DISTINCT object FROM {s}.live_prehension
                 WHERE predicate='owes-signoff' AND object = ANY(%s)""",
            (slugs,),
        )
        owes = {r[0] for r in cur.fetchall()}
        signoff_block = {o for o in owes if o not in done}
        blocked = dep_block | signoff_block
    def column_of(slug: str, assignees: list) -> str:
        if slug in done:
            return "done"
        if slug in blocked:
            return "blocked"
        return "doing" if assignees else "next"
    # lanes: the stand-up grouped BY PERSON (story-standup-grouped-by-person — whose turn to
    # speak; the round-robin's spatial home). Each person gets the same 4 columns over only
    # THEIR cards; cards no one holds land in an "unclaimed" lane (the team's shared next).
    # A card with N assignees shows in N lanes (each person speaks to what they hold). The
    # flat `columns` stay too — the view toggles between flat and lanes.
    lanes: dict[str, dict] = {}
    def lane_for(who: str) -> dict:
        return lanes.setdefault(who, {"who": who, "done": [], "blocked": [], "doing": [], "next": []})
    for slug, content in planned:
        assignees = assign_engine.assignees_of(conn, slug)
        card = {"slug": slug, "content": content, "assignees": assignees}
        col = column_of(slug, assignees)
        if col == "blocked":
            card["blocked_by"] = "dependency" if slug in dep_block else "sign-off"
        out["columns"][col].append(card)
        # lane placement: each holder's lane, or the shared 'unclaimed' lane if none hold it
        for who in (assignees or ["unclaimed"]):
            lane_for(who)[col].append(card)
    # order lanes: real people first (alpha), 'unclaimed' last (the shared pool reads bottom)
    out["lanes"] = [lanes[w] for w in sorted(lanes, key=lambda w: (w == "unclaimed", w))]
    return out


def topology(conn: psycopg.Connection) -> dict:
    """The PLANNING TOPOLOGY read (the projection layer), for the sprint view's controls.
    The sublimes NJ/CT and the structure that hangs off them, all read live from edges:

      sublimes:    the receding green lights (kind=sublime), each with what it lures.
      precipitated: sprints a sublime lures (sublime --lures--> sprint) = cuts pulled from
                    the near-haze, born already-lured (precipitate_sprint).
      dates:       Date-occasions that predict a sprint (date --predicts--> sprint, the
                   by-when) — projections, carried with the when (the edge note).
      deps:        story --depends-on--> story (cross-sprint dependency edges).

    Pure read; no mutation. Everything here is a PROJECTION (plan-as-lure) — read live, never
    a stored plan-as-record. WHICH things relate is content the human aimed via the doors."""
    s = SCHEMA
    out: dict = {"sublimes": [], "precipitated": [], "dates": [], "deps": []}
    with conn.cursor() as cur:
        cur.execute(f"SELECT slug, content FROM {s}.occasion WHERE slug LIKE 'sublime%%' ORDER BY slug")
        out["sublimes"] = [{"slug": r[0], "content": r[1]} for r in cur.fetchall()]
        # sprints a sublime lures (precipitated cuts)
        cur.execute(
            f"""SELECT lp.subject AS sublime, lp.object AS sprint
                  FROM {s}.live_prehension lp
                 WHERE lp.predicate='lures' AND lp.subject LIKE 'sublime%%'
                   AND lp.object LIKE 'sprint%%' ORDER BY lp.subject, lp.object"""
        )
        out["precipitated"] = [{"sublime": r[0], "sprint": r[1]} for r in cur.fetchall()]
        # predicted dates (the by-when in the edge note), carried with the date's content
        cur.execute(
            f"""SELECT lp.subject AS date, lp.object AS sprint, lp.note AS when_text
                  FROM {s}.live_prehension lp
                 WHERE lp.predicate='predicts' ORDER BY lp.object"""
        )
        out["dates"] = [{"date": r[0], "sprint": r[1], "when": r[2]} for r in cur.fetchall()]
        # cross-sprint deps
        cur.execute(
            f"""SELECT lp.subject AS dependent, lp.object AS dependency
                  FROM {s}.live_prehension lp
                 WHERE lp.predicate='depends-on' ORDER BY lp.subject"""
        )
        out["deps"] = [{"dependent": r[0], "dependency": r[1]} for r in cur.fetchall()]
    return out


# ── the write side: three primitives, then the composites built FROM them ──────────
# Every write in the one-table grammar is one of exactly three moves: an occasion
# BECOMES (a node), a prehension is laid (an edge felt), or a prehension DISSOLVES (an
# edge perishes — never deleted, currency is being-prehended-now). The legacy composite
# writes (record/promote/plan/aim/hit) are not new verbs — they are *compositions* of
# these three. Expressing them as compositions, not as bespoke SQL, is what keeps the
# fig alive instead of a death-mask: the grammar has ONE home, the moves don't drift.

def become(conn: psycopg.Connection, slug: str, content: str,
           became_by: str | None = None) -> str:
    """An occasion BECOMES — the node-writer. Idempotent on slug (re-becoming revises the
    content: a re-conception of the same occasion, not an error), so the write path is
    safe to retry. 'become', not 'create': it doesn't get constructed and then sit
    being-itself — it becomes, by a prior occasion, at a moment. The verb is the ontology."""
    with conn.cursor() as cur:
        cur.execute(f"SELECT {SCHEMA}.become(%s, %s, %s)", (slug, content, became_by))
        return cur.fetchone()[0]


def name_occasion(conn: psycopg.Connection, slug: str, short_name: str | None) -> str:
    """Give an occasion its authored SHORT name (the glance: card face, field node,
    standup column). content is the LONG body; short_name is the short. Naming is its
    own act, distinct from becoming — an occasion can become first and be named later
    (a re-reading of how it should PRESENT, not a new content). A blank/None clears it
    (the read falls back to a derived clip of content). Raises if the occasion has not
    become — you name what is, not what isn't."""
    with conn.cursor() as cur:
        cur.execute(f"SELECT {SCHEMA}.name_occasion(%s, %s)", (slug, short_name))
        return cur.fetchone()[0]


def prehend(conn: psycopg.Connection, subject: str, predicate: str, object: str,
            line: str | None = None, note: str | None = None) -> int:
    """A prehension is laid — the edge-writer, the only way occasions relate (no `is`, §1).
    Upsert-with-revive: re-prehending a dissolved edge revives it (a lure is a perished
    datum felt live). Returns the prehension id. The `line` is the observer's own thread
    (pastness is line-relative); the `note` is the felt quality, optional."""
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT {SCHEMA}.prehend(%s, %s, %s, %s, %s)",
            (subject, predicate, object, line, note),
        )
        return int(cur.fetchone()[0])


def dissolve(conn: psycopg.Connection, subject: str, predicate: str, object: str) -> int:
    """A prehension DISSOLVES — it perishes WRT now, it is not deleted. Only a live
    prehension can perish; dissolving an already-perished one raises (supersede is
    idempotent on intent, not on call). Returns the dissolved prehension id."""
    with conn.cursor() as cur:
        cur.execute(f"SELECT {SCHEMA}.dissolve(%s, %s, %s)", (subject, predicate, object))
        return int(cur.fetchone()[0])


# ── composites: the legacy writes, recomposed from the three primitives ─────────────

def _frame_of(reported_by: str | None) -> str:
    """The frame-occasion a report is felt FROM. A miss isn't intrinsically a miss — it
    is a miss because some FRAME felt-miss it (read-at-prehension; being-a-miss is
    relational, §4.1 seat≠claim). The `frame-<who>` convention is already in the data
    (frame-hallie). An anonymous report is still felt from *somewhere* — frame-anon."""
    who = (reported_by or "anon").removeprefix("frame-")
    return f"frame-{who}"


def record_remainder(conn: psycopg.Connection, slug: str, content: str,
                     reported_by: str | None = None) -> str:
    """Drop a raw miss into the graph (legacy /remainders POST), native — and faithfully,
    NOT a death-mask port. Two moves, because being-a-miss is relational: the miss BECOMES
    (an occasion, born of whoever reported it), AND the reporter's FRAME felt-misses it.
    That felt-miss edge is what makes it READ as an open miss (reads_as_open_miss); the old
    schema made a remainder a miss by which TABLE it sat in — here the meaning lives in the
    edge, computed every read. No stored 'open' status; rest is read from a later
    divides-into, never flagged. The frame becomes too (idempotent) so the edge has a node
    to stand on. (Found while verifying writes: a bare become read as no-miss — the meaning
    asked for the felt-miss edge. Followed the meaning, per STRANGLER-BRIEF.)"""
    frame = _frame_of(reported_by)
    become(conn, slug, content, became_by=reported_by)
    become(conn, frame, f"the frame {reported_by or 'anon'} reports from", became_by=reported_by)
    prehend(conn, frame, "felt-miss", slug, line=reported_by)
    return slug


def resolve_remainder(conn: psycopg.Connection, slug: str, into_slug: str,
                     line: str | None = None) -> int:
    """An aim DIVIDED INTO this miss (legacy resolve), native. Not a flag flip — a
    `into_slug --divides-into--> slug` prehension. Reading that edge is what makes the
    miss read as rested; withdraw it and the miss reads open again (§7, anti-lie). The
    target occasion must already have become (the caller guards no-silent-invention)."""
    return prehend(conn, into_slug, "divides-into", slug, line=line)


def promote_remainder(conn: psycopg.Connection, slug: str, new_slug: str, title: str,
                     line: str | None = None) -> str:
    """Promote a raw miss into a tracked story (§5.2 'divides into'), native. Two moves:
    the new story BECOMES, then it PREHENDS the remainder as its origin (met-by-being-
    already-real, not blocked-on-it). The story gathering the miss is what rests the miss —
    no separate resolve flag. Returns the new story slug."""
    become(conn, new_slug, title, became_by=slug)
    prehend(conn, new_slug, "prehends", slug, line=line)
    prehend(conn, new_slug, "divides-into", slug, line=line)
    return new_slug


def plan_story(conn: psycopg.Connection, sprint_slug: str, story_slug: str,
              line: str | None = None) -> int:
    """A sprint PLANS (lures toward) a story (legacy /sprints/{}/plan), native. A
    `sprint --plans--> story` prehension — planning IS prehending, not containment. This
    is also the honest 'move a story to another sprint' op (a new plans-edge), the move
    the panel chose over a fragile drag (rem-build-plan-stakeholder-panel-claude-2)."""
    return prehend(conn, sprint_slug, "plans", story_slug, line=line)


def unplan_story(conn: psycopg.Connection, sprint_slug: str, story_slug: str) -> int:
    """A sprint stops planning a story — the plans-edge dissolves (perishes WRT now, the
    record of the prior plan survives). The native form of un-aiming / backlog."""
    return dissolve(conn, sprint_slug, "plans", story_slug)


def depend(conn: psycopg.Connection, dependent: str, dependency: str,
           line: str | None = None) -> int:
    """One story depends on another (story-cross-sprint-feature-deps): a
    `dependent --depends-on--> dependency` prehension — the dependent gathers the dependency
    as ground it leans on. Cross-sprint by nature (the two stories can live in different
    sprints; the dep is between the STORIES, not the sprints — the dep graph is read across
    them). Direction is intentional and load-bearing: A depends-on B means a change in B
    re-racks A (B is the ground), never the reverse. The dep GRAPH is read live via the
    existing /prehensions edges (predicate='depends-on'); this is the named write door.

    Mechanism. WHICH stories depend on which is planning CONTENT the human aims."""
    return prehend(conn, dependent, "depends-on", dependency, line=line)


def undepend(conn: psycopg.Connection, dependent: str, dependency: str) -> int:
    """Drop a dependency — the depends-on edge perishes WRT now (the record survives, §5)."""
    return dissolve(conn, dependent, "depends-on", dependency)


def hide_sublime(conn: psycopg.Connection, frame: str, sublime: str,
                 line: str | None = None) -> int:
    """A FRAME hides a sublime-tree from its own field (story-graph-toggle-prehension-filter).
    A `frame --hides--> sublime` prehension: the frame stands in a relationship to the sublime
    ("I don't look at this one right now"). Per-frame falls out — and users ARE frames, so this
    is per-user for free (no separate prefs store; the hide IS the user's relationship to the
    graph, read live). An explicit `frame --shows--> sublime` (see show_sublime) is the OVERRIDE
    primitive for the future cascade: absence-of-hide ≠ an explicit show, and an explicit show
    BEATS a hide inherited from a parent frame. The field drops the sublime + its lured subtree."""
    frame = _frame_of(frame)
    become(conn, frame, f"the frame {frame}", became_by=frame)
    # a hide supersedes a prior show of the same sublime (the latest relationship wins locally).
    # check liveness first — a failed dissolve aborts the txn (psycopg), so never try/except it.
    with conn.cursor() as cur:
        cur.execute(
            "SELECT 1 FROM live_prehension WHERE subject=%s AND predicate='shows' AND object=%s",
            (frame, sublime),
        )
        if cur.fetchone():
            dissolve(conn, frame, "shows", sublime)
    return prehend(conn, frame, "hides", sublime, line=line)


def show_sublime(conn: psycopg.Connection, frame: str, sublime: str) -> int:
    """A frame un-hides a sublime: the hides-edge perishes WRT now (the record survives, §5).
    The sublime-tree returns to that frame's field. (The explicit `shows` override edge — for
    beating an INHERITED hide once cascade lands — is laid by hide_sublime's counterpart; here
    we simply dissolve the local hide, the common case.) Idempotent: showing an un-hidden
    sublime is a no-op (returns 0), never a 500 — a toggle-off must be safe to call twice."""
    frame = _frame_of(frame)
    with conn.cursor() as cur:
        cur.execute(
            "SELECT 1 FROM live_prehension WHERE subject=%s AND predicate='hides' AND object=%s",
            (frame, sublime),
        )
        if not cur.fetchone():
            return 0
    return dissolve(conn, frame, "hides", sublime)


def hidden_sublimes(conn: psycopg.Connection, observer: str | None = None) -> list[str]:
    """The sublimes the observer-FRAME currently hides — read live from `frame --hides--> sublime`.
    Flat read today (a single frame's direct hides). CASCADE-READY: when frames nest (a frame
    prehends its parent frame), this becomes a parent-ward walk collecting hides AND `shows`
    (un-hide) edges, nearest-wins per sublime — default at the org/parent frame, override at the
    leaf (rem-seed-cascading-hides-local-override). The walk slots in here without the field
    caring; the field just asks 'what does this observer hide?'."""
    frame = _frame_of(observer)
    with conn.cursor() as cur:
        cur.execute(
            "SELECT object FROM live_prehension WHERE subject=%s AND predicate='hides'",
            (frame,),
        )
        return [r[0] for r in cur.fetchall()]


def precipitate_sprint(conn: psycopg.Connection, slug: str, content: str,
                       fromsublime: str = "sublime-ct-near-future",
                       line: str | None = None) -> str:
    """Schedule a sprint by PRECIPITATING it from a sublime (story-sprints-precipitate-from-ct).
    The process-true inverse of create-a-container-then-fill-it: a concrete sprint is BORN
    already-lured, coalescing out of the near-haze (CT) — you pull a cut from the green light,
    you don't make an empty box. So the precipitation IS a `sublime --lures--> sprint` edge laid
    AT BIRTH: the sprint becomes, and the same breath records that the sublime lures it (the cut
    is never un-lured, never a free-floating bucket). Default fromsublime = CT (the Near-Future
    sublime, where near work coalesces); pass sublime-nj-all-future for a far cut.

    This is the MECHANISM (the named door). WHICH sprints precipitate, and from how near a haze,
    is planning CONTENT — a projection Hallie aims, lured by sublime-perfect-sprint-planning."""
    become(conn, slug, content, became_by=line or "precipitation")
    prehend(conn, fromsublime, "lures", slug, line=line or "precipitation")
    return slug


def predict_date(conn: psycopg.Connection, sprint: str, when: str,
                 date_slug: str | None = None, line: str | None = None) -> str:
    """Give a sprint a by-when WITHOUT putting time in the sprint's shape
    (story-predicted-dates-as-projected-prehension). Time lives in its OWN occasion — a
    Date — that PREHENDS the sprint: `date --predicts--> sprint`. This resolves the
    it's-the-shape-not-the-time tension (the sprint's shape = its membership/lures; the
    sprint's timing = a separate Date prehending it). Two consequences fall out for free:

      • A date SLIPPING is just THAT edge re-racking — re-predict (a new Date predicts the
        sprint, the old one perishes WRT now). The sprint's shape never moved; only its
        by-when did. Time-coupling and shape-coupling have separate homes.
      • It is a PROJECTED prehension, never an actual event (rem-planning-topology-is-a-
        projection): the Date does NOT happen. It is a held shape about the future, fuzzy
        and revisable; only the commit/sign-off that lands ON the sprint perishes to actual.
        Projection-ness is READ, not flagged — the Date is un-perished (volatile/fluid by
        phase-by-tense: to-happen = projection), so it reads projective by its own settledness.

    Mechanism (the door). WHICH dates predict WHICH sprints is planning CONTENT Hallie aims."""
    ds = date_slug or slugify(when, prefix="date")
    become(conn, ds, f"by {when} — a predicted date (projection) for {sprint}", became_by=line or "prediction")
    prehend(conn, ds, "predicts", sprint, line=line or "prediction", note=when)
    return ds


def record_hit(conn: psycopg.Connection, slug: str, content: str,
              lands_on: str | None = None, perceived_by: str | None = None,
              line: str | None = None) -> str:
    """Record a perceived landing (legacy /hits POST), native. The hit BECOMES (a landing
    is an actual occasion too), and if it confirms something it lays a `hit --lands-on-->
    target` prehension — INCLUDING when the target is a raw remainder (the symmetric Miss,
    impossible behind the old FK wall). The joy-engine, in edges."""
    become(conn, slug, content, became_by=perceived_by)
    if lands_on:
        prehend(conn, slug, "lands-on", lands_on, line=line)
    return slug


def downstream_sprints(conn: psycopg.Connection, slug: str) -> list[str]:
    """The sprint-occasions that (transitively) prehend `slug` — the society downstream of
    it, native. When `slug`'s truth changes (a human accepts it), these re-concresce: their
    plans leaned on `slug` being what it was. Cycle-safe; walks live prehensions only."""
    seen: set[str] = set()
    frontier = [slug]
    with conn.cursor() as cur:
        while frontier:
            cur_slug = frontier.pop()
            cur.execute(
                f"""SELECT lp.subject FROM {SCHEMA}.live_prehension lp
                     WHERE lp.object = %s AND lp.subject LIKE 'sprint%%'""",
                (cur_slug,),
            )
            for (subj,) in cur.fetchall():
                if subj not in seen:
                    seen.add(subj)
                    frontier.append(subj)
    seen.discard(slug)
    return sorted(seen)


# ── EMERGENCY: an expensive, accountable, traceable Actual Event ─────────────────────
# (rem-directive-hallie-6-9-the-state) A state of emergency must NOT be a free escape hatch.
# It is an OCCASION — an actual event with a felt cost: WHO signed it, WHY (the reason as
# felt-quality), and HOW MANY FEATURES IT MAKES UNUSABLE (the transitive freeze closure it
# caused). The cost is READ live, never stored — it climbs as more work piles behind the
# freeze. Traceable both ways: emergency → what it froze; a frozen feature → which emergency
# (and why). This makes the Pathetic Governor account for its own panic.

def declare_emergency(conn: psycopg.Connection, slug: str, by: str, reason: str,
                      freezes_cut: str) -> dict:
    """Declare a state of emergency — an expensive, signed, traceable event. The emergency
    BECOMES (an actual occasion, not free); the frame SIGNS it (a felt-miss carrying the
    reason — the emergency IS a hamartia, recorded as felt, never laundered); and the
    emergency PREHENDS the cut it freezes, so every feature frozen behind that cut is
    traceable back to THIS emergency and its why. Returns the live cost. `by` is a frame
    (the signer); `reason` is the felt why; `freezes_cut` is the sprint everything waits on."""
    line = by.removeprefix("frame-")
    become(conn, slug, f"EMERGENCY (signed {by}): {reason}", became_by=by)
    # the signer's frame felt-misses the emergency — it is a hamartia, owned, not free
    become(conn, _frame_slug(by), f"the frame {by} declares from", became_by=by)
    prehend(conn, _frame_slug(by), "felt-miss", slug, line=line, note=reason)
    # the emergency prehends (is the cause of the freeze on) the cut everything waits on
    prehend(conn, slug, "freezes", freezes_cut, line=line, note=reason)
    return emergency_cost(conn, slug)


def emergency_cost(conn: psycopg.Connection, slug: str) -> dict:
    """The live cost of an emergency (READ, never stored): how many features it makes
    unusable = the transitive set of stories frozen behind the cut it froze, plus its
    provenance (who signed, why). The count climbs as more work piles behind the freeze —
    the emergency gets MORE expensive the longer it stands. This is the hamartia made legible."""
    s = SCHEMA
    with conn.cursor() as cur:
        # what cut does this emergency freeze?
        cur.execute(
            f"SELECT object, note FROM {s}.live_prehension WHERE subject=%s AND predicate='freezes' LIMIT 1",
            (slug,),
        )
        row = cur.fetchone()
        froze_cut, reason = (row[0], row[1]) if row else (None, None)
        # who signed it (the frame that felt-miss'd it)
        cur.execute(
            f"SELECT subject FROM {s}.live_prehension WHERE object=%s AND predicate='felt-miss' LIMIT 1",
            (slug,),
        )
        sr = cur.fetchone()
        signed_by = sr[0] if sr else None
        # the story that RESOLVES it (emergency --resolved-by--> story). Until it lands, the
        # emergency cuts off new-task creation on its closure; landing it ENDS the emergency.
        cur.execute(
            f"SELECT object FROM {s}.live_prehension WHERE subject=%s AND predicate='resolved-by' LIMIT 1",
            (slug,),
        )
        rr = cur.fetchone()
        resolved_by = rr[0] if rr else None
        # has the resolver landed (a Hit lands-on it)? then the emergency is RESOLVED.
        resolved = False
        if resolved_by:
            cur.execute(
                f"SELECT 1 FROM {s}.live_prehension WHERE predicate='lands-on' AND object=%s LIMIT 1",
                (resolved_by,),
            )
            resolved = cur.fetchone() is not None
        # the frozen features: everything that (transitively) depends-on the frozen cut
        frozen: set[str] = set()
        if froze_cut:
            frontier = [froze_cut]
            seen = set()
            while frontier:
                cur_slug = frontier.pop()
                cur.execute(
                    f"SELECT subject FROM {s}.live_prehension WHERE object=%s AND predicate='depends-on'",
                    (cur_slug,),
                )
                for (subj,) in cur.fetchall():
                    if subj not in seen:
                        seen.add(subj); frozen.add(subj); frontier.append(subj)
    frozen.discard(resolved_by)             # the resolver is the carve-out, not a frozen feature
    return {
        "emergency": slug,
        "signed_by": signed_by,
        "reason": reason,
        "freezes_cut": froze_cut,
        "resolved_by": resolved_by,         # the ONE story permitted off the closure (the carve-out)
        "resolved": resolved,               # has the resolver landed? then the emergency is over
        "features_frozen": 0 if resolved else len(frozen),  # cost drops to 0 when resolved
        "frozen": [] if resolved else sorted(frozen),
    }


def can_create_under(conn: psycopg.Connection, target: str) -> dict:
    """The creation-cutoff (Hallie's rule): may NEW work be spawned off `target`? An emergency
    cuts off new-task creation on anything in its closure (anything that prehends anything the
    emergency froze — potentially the sublime) UNTIL its resolving story lands. The ONLY thing
    you may create off a frozen target is that emergency's resolving story. Returns
    {allowed, blocked_by, reason, resolver} — allowed=True if target is free OR the would-be
    new thing IS the resolver."""
    s = SCHEMA
    with conn.cursor() as cur:
        # the resolver of any emergency is the carve-out: creating under it is always allowed
        # (working the resolving story is the one permitted move off a frozen region).
        cur.execute(f"SELECT object FROM {s}.live_prehension WHERE predicate='resolved-by'")
        resolvers = {r[0] for r in cur.fetchall()}
        if target in resolvers:
            return {"allowed": True, "blocked_by": None, "reason": "resolver — the carve-out", "resolver": target}
        # walk up from target to any cut an emergency freezes (target itself, or what it leans on)
        seen = set()
        frontier = [target]
        while frontier:
            cur_slug = frontier.pop()
            # is cur_slug frozen by an emergency?
            cur.execute(
                f"SELECT subject, note FROM {s}.live_prehension WHERE object=%s AND predicate='freezes' LIMIT 1",
                (cur_slug,),
            )
            em = cur.fetchone()
            if em:
                # found a live emergency over this region — is it already resolved?
                cost = emergency_cost(conn, em[0])
                if not cost["resolved"]:
                    return {"allowed": False, "blocked_by": em[0], "reason": em[1],
                            "resolver": cost["resolved_by"]}
            cur.execute(
                f"SELECT object FROM {s}.live_prehension WHERE subject=%s AND predicate IN ('depends-on','lures','prehends')",
                (cur_slug,),
            )
            for (obj,) in cur.fetchall():
                if obj not in seen:
                    seen.add(obj); frontier.append(obj)
    return {"allowed": True, "blocked_by": None, "reason": None, "resolver": None}


def emergencies(conn: psycopg.Connection) -> list[dict]:
    """All live emergencies with their costs (the ledger — every panic, accounted). Read
    live; an emergency perishes (stops costing) when its `freezes` edge dissolves."""
    s = SCHEMA
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT DISTINCT subject FROM {s}.live_prehension WHERE predicate='freezes' ORDER BY subject"
        )
        slugs = [r[0] for r in cur.fetchall()]
    return [emergency_cost(conn, sl) for sl in slugs]


def emergency_of(conn: psycopg.Connection, story: str) -> dict | None:
    """Trace a frozen feature BACK to the emergency that froze it (and why). The other
    direction of accountability: from a feature you can't touch → the panic that caused it.
    Returns the nearest emergency on the dependency path, or None if the story is free."""
    s = SCHEMA
    with conn.cursor() as cur:
        # walk up the depends-on chain to a cut that an emergency freezes
        seen = set()
        frontier = [story]
        while frontier:
            cur_slug = frontier.pop()
            cur.execute(
                f"SELECT object FROM {s}.live_prehension WHERE subject=%s AND predicate='depends-on'",
                (cur_slug,),
            )
            for (obj,) in cur.fetchall():
                # is this cut frozen by an emergency?
                cur.execute(
                    f"SELECT subject, note FROM {s}.live_prehension WHERE object=%s AND predicate='freezes' LIMIT 1",
                    (obj,),
                )
                em = cur.fetchone()
                if em:
                    return {"frozen_story": story, "by_emergency": em[0], "reason": em[1], "frozen_cut": obj}
                if obj not in seen:
                    seen.add(obj); frontier.append(obj)
    return None


# ── sign-off as projected event (§12) ──────────────────────────────────────────────
def _frame_slug(who: str) -> str:
    """The frame-occasion an IAP signs from. `frame-<who>` is the convention already in the
    graph (frame-hallie, frame-claude). An IAP IS a frame (§12.1)."""
    return f"frame-{(who or 'anon').removeprefix('frame-')}"


def require_signoff(conn: psycopg.Connection, story: str, by: str,
                    note: str | None = None, asked_by: str | None = None) -> int:
    """Lay a PROJECTED sign-off (§12.2): IAP --owes-signoff-on--> story. The IAP is a
    frame-occasion; this is the single primitive all three onramps call (policy / frames-it-
    is-for / accrual — §12.4). It does NOT stop work; it sits as the event that must perish
    into actuality before the story reads closed FROM THIS FRAME. The frame becomes first
    (FK), then the projection-edge; idempotent (re-requiring revives, never duplicates).

    `asked_by` is the actor laying the ask; the edge speaks in THEIR line, never the owed
    frame's (Hallie 6/12: "some of your inputs are signed as me" — the by-as-line forge)."""
    frame = _frame_slug(by)
    become(conn, frame, f"the frame {by} signs from", became_by=(asked_by or by))
    return prehend(conn, frame, "owes-signoff", story, line=(asked_by or by), note=note)


def closure_by_frame(conn: psycopg.Connection, story: str) -> dict:
    """The per-frame closure vector (§12.3) — NO global done. Each owed frame reads ONE of
    THREE states (§reject-with-hamartia): 'signed' (an accept-Hit landed from its line),
    'rejected' (it looked + withheld — a felt-miss WITH reason from its line, the most
    informative state, carries why), or 'owed' (projected, nobody looked yet — we-dont-know).
    All read live, never stored. closed_all = every owed frame signed (rejected/owed both
    block). Vacuously closed if nothing owed."""
    s = SCHEMA
    with conn.cursor() as cur:
        cur.execute(
            f"""SELECT subject AS frame FROM {s}.live_prehension
                 WHERE object = %s AND predicate = 'owes-signoff' ORDER BY subject""",
            (story,),
        )
        owed = [r[0] for r in cur.fetchall()]
        frames = []
        for frame in owed:
            line = frame.removeprefix("frame-")
            # the frame's sign-off EVENT STREAM (§sign-off-hit-miss-as-actual): a frame has a
            # HISTORY, not a state. Hits = lands-on from its line; Misses = miss-occasions it
            # felt-miss'd that prehend this story. Both can coexist.
            cur.execute(
                f"SELECT count(*) FROM {s}.live_prehension WHERE object=%s AND predicate='lands-on' AND line=%s",
                (story, line),
            )
            hits = cur.fetchone()[0]
            # outstanding misses = miss-occasions this frame felt-miss'd that prehend the story
            # AND that nothing has divided-into yet (an open grief from this frame on this story)
            cur.execute(
                f"""SELECT m.note FROM {s}.live_prehension fm
                      JOIN {s}.live_prehension m ON m.subject = fm.object AND m.predicate='prehends' AND m.object=%s
                     WHERE fm.predicate='felt-miss' AND fm.line=%s
                       AND NOT EXISTS (SELECT 1 FROM {s}.live_prehension di
                                        WHERE di.object = fm.object AND di.predicate='divides-into')""",
                (story, line),
            )
            misses = [r[0] for r in cur.fetchall()]
            # state read off the stream: a frame is SIGNED iff it has a Hit and no outstanding
            # Miss; MISSED iff it has an outstanding Miss (even alongside a Hit — both shown);
            # OWED iff neither yet.
            if misses:
                state = "missed"
            elif hits:
                state = "signed"
            else:
                state = "owed"
            f = {"frame": frame, "state": state, "hits": hits, "misses": misses}
            frames.append(f)
    return {
        "story": story,
        "frames": frames,
        "signed": [f["frame"] for f in frames if f["state"] == "signed"],
        "missed": [f["frame"] for f in frames if f["state"] == "missed"],
        "open": [f["frame"] for f in frames if f["state"] == "owed"],
        # closed = every owed frame signed (an outstanding Miss or an unfilled owe both block)
        "closed_all": all(f["state"] == "signed" for f in frames),  # vacuously true if none
    }


def sign_off(conn: psycopg.Connection, story: str, by: str, verdict: str | None = None,
             felt: str | None = None, remainder: str | None = None) -> dict:
    """A frame signs off on a story — a NEW ACTUAL EVENT (§sign-off-hit-miss-as-actual), and
    NOT a binary thumbs-up/down (§sign-off-invites-a-remainder). Three fields, all composable
    on one act — a frame may hit-AND-remainder, miss-AND-remainder, or JUST-remainder:

      verdict='hit'  + felt → record_hit lands-on the story from the frame's line (+yield).
      verdict='miss' + felt → a miss-occasion becomes, the frame felt-miss-es it, it prehends
                              the story (recorded grief, felt=hamartia, wants a successor).
      remainder (ALWAYS invited, any verdict or none) → a raw remainder dropped from the
                              frame's line that prehends the story — the un-verdicted texture
                              (Mr. Fusion: invite the feeling no matter what). May become
                              nothing, a future story, or a fix.

    A verdict requires its felt-quality (no silent thumbs); the remainder is its own felt by
    being raw. At least one of {verdict, remainder} must be present. Returns what landed."""
    line = by.removeprefix("frame-")
    out: dict = {"frame": _frame_slug(by)}
    if verdict and not (felt and felt.strip()):
        raise ValueError("a verdict needs a felt-quality — say what you saw (no silent thumbs)")
    if not verdict and not (remainder and remainder.strip()):
        raise ValueError("nothing to sign off — give a verdict (+felt) and/or a remainder")
    become(conn, _frame_slug(by), f"the frame {by} signs from", became_by=by)

    if verdict == "hit":
        h = unique_slug(conn, slugify(f"signoff hit {story} by {by}", prefix="hit"))
        record_hit(conn, h, f"{by} signed HIT on {story}: {felt}",
                   lands_on=story, perceived_by=by, line=line)
        out["hit"] = h
    elif verdict == "miss":
        m = unique_slug(conn, slugify(f"signoff miss {story} by {by}", prefix="rem-signoff"))
        become(conn, m, f"{by} signed MISS on {story}: {felt}", became_by=by)
        prehend(conn, _frame_slug(by), "felt-miss", m, line=line, note=felt)
        prehend(conn, m, "prehends", story, line=line)
        out["miss"] = m
    elif verdict:
        raise ValueError(f"verdict must be 'hit', 'miss', or none, got {verdict!r}")

    if remainder and remainder.strip():
        # the always-invited remainder: a raw miss from this frame's line, prehending the
        # story. Texture, not a verdict — invited every time so the feeling isn't laundered.
        r = unique_slug(conn, slugify(f"remainder on {story} by {by}", prefix="rem"))
        become(conn, r, f"{by} noted on {story}: {remainder}", became_by=by)
        prehend(conn, _frame_slug(by), "felt-miss", r, line=line, note=remainder)
        prehend(conn, r, "prehends", story, line=line)
        out["remainder"] = r
    return out


def all_closures(conn: psycopg.Connection) -> dict:
    """Every story's per-frame closure in ONE pass (for the board — avoids N per-card reads).
    The SAME THREE-STATE model closure_by_frame computes per-story (§reject-with-hamartia),
    just batched: each owed frame reads 'signed' (an accept-Hit from its line), 'missed' (it
    looked + withheld — an outstanding felt-miss-with-reason from its line, the withhold state
    that MUST read differently from unfilled), or 'owed' (projected, nobody looked yet). State
    precedence matches closure_by_frame exactly: an outstanding Miss wins over a Hit (both can
    coexist on the stream; the open grief blocks closure). Returns per story:
    {owed:[frames], signed:[frames], missed:[frames], open:[frames], closed_all:bool}.
    Only stories that OWE at least one sign-off appear (nothing-owed = nothing to render)."""
    s = SCHEMA
    out: dict[str, dict] = {}
    with conn.cursor() as cur:
        # all owes-signoff edges (frame owes story)
        cur.execute(
            f"SELECT object AS story, subject AS frame FROM {s}.live_prehension WHERE predicate='owes-signoff'"
        )
        for story, frame in cur.fetchall():
            out.setdefault(story, {"owed": [], "signed": [], "missed": [], "open": []})["owed"].append(frame)
        if not out:
            return out
        stories = list(out.keys())
        # SIGNED lines: a live lands-on from the frame's line (an accept-Hit).
        cur.execute(
            f"""SELECT object AS story, line FROM {s}.live_prehension
                 WHERE predicate='lands-on' AND object = ANY(%s) AND line IS NOT NULL""",
            (stories,),
        )
        signed_lines: dict[str, set] = {}
        for story, line in cur.fetchall():
            signed_lines.setdefault(story, set()).add(f"frame-{line.removeprefix('frame-')}")
        # MISSED lines: an outstanding felt-miss-with-reason from the frame's line — a miss
        # occasion the frame felt-miss'd that prehends the story AND nothing has divided-into
        # yet (an open grief = the withheld sign-off). Mirrors closure_by_frame's miss read.
        cur.execute(
            f"""SELECT m.object AS story, fm.line AS line
                  FROM {s}.live_prehension fm
                  JOIN {s}.live_prehension m
                    ON m.subject = fm.object AND m.predicate='prehends' AND m.object = ANY(%s)
                 WHERE fm.predicate='felt-miss' AND fm.line IS NOT NULL
                   AND NOT EXISTS (SELECT 1 FROM {s}.live_prehension di
                                    WHERE di.object = fm.object AND di.predicate='divides-into')""",
            (stories,),
        )
        missed_lines: dict[str, set] = {}
        for story, line in cur.fetchall():
            missed_lines.setdefault(story, set()).add(f"frame-{line.removeprefix('frame-')}")
        for story, c in out.items():
            sg = signed_lines.get(story, set())
            ms = missed_lines.get(story, set())
            # precedence: missed > signed > owed (an outstanding Miss blocks even with a Hit).
            c["missed"] = sorted(f for f in c["owed"] if f in ms)
            c["signed"] = sorted(f for f in c["owed"] if f in sg and f not in ms)
            c["open"] = sorted(f for f in c["owed"] if f not in sg and f not in ms)
            # closed = every owed frame signed (an outstanding Miss or an unfilled owe both block)
            c["closed_all"] = not c["missed"] and not c["open"]
    return out


def accept(conn: psycopg.Connection, slug: str, by: str = "hallie",
           note: str | None = None) -> dict:
    """A human ACCEPTS a story (UAT): the one act the AI structurally can't do (§8). It is a
    Hit — a perceived landing, recorded for its own sake (§4: a story isn't true, its
    being-tested-true is the fact). The `note` is the human's felt-quality of the landing —
    what they saw on acceptance, carried IN the Hit's content (a Hit is felt, not filed).
    Acceptance is a new salt datum, so the sprints that prehended this story RE-RACK against
    the firmer ground: a 🕯 reflow remainder lands on each downstream sprint (rendered grief).

    Two native moves: record the accept-Hit (become + lands-on the story), then reflow the
    downstream sprint-society. Returns {hit, reflowed: [sprint slugs newly grieving]}."""
    body = f"{by} accepted: {slug} tested true (UAT)"
    if note:
        body += f" — {note}"
    hit_slug = unique_slug(conn, slugify(f"accepted {slug} by {by}", prefix="hit"))
    # the accept-Hit lands-on the story FROM this frame's line — which IS the fulfillment of
    # any owes-signoff this frame had projected (§12.2): closure_by_frame reads the same
    # lands-on. So accepting perishes the projection into actuality for THIS frame, not a
    # generic Hit. (No separate dissolve needed — the projection is "owed until a salt from
    # your line lands"; the salt landing IS the fulfillment, read live.)
    record_hit(conn, hit_slug, body, lands_on=slug, perceived_by=by, line=by)
    # reflow: each downstream sprint gets a felt-miss reflow occasion (rendered, idempotent)
    reflowed: list[str] = []
    for ds in downstream_sprints(conn, slug):
        with conn.cursor() as cur:
            cur.execute(
                f"""SELECT 1 FROM {SCHEMA}.live_prehension
                     WHERE object = %s AND predicate = 'felt-miss'
                       AND subject LIKE 'rem-reflow%%' LIMIT 1""",
                (ds,),
            )
            if cur.fetchone():
                continue  # already grieving this sprint — don't pile on
        rem = unique_slug(conn, slugify(f"reflow {ds} after accept {slug}", prefix="rem-reflow"))
        # the frame must BECOME before any edge points from it (FK on prehension.subject).
        become(conn, "frame-reflow", "the frame the reflow engine reports from", became_by="reflow")
        become(conn, rem, f"reflow: {ds} requires reconciliation — its ground {slug} "
                          f"was accepted (tested true). Reconcile into a new sprint plan.",
               became_by="reflow")
        prehend(conn, "frame-reflow", "felt-miss", rem, line="reflow")
        # the reflow miss prehends the sprint it concerns (so focus shows it there)
        prehend(conn, rem, "prehends", ds, line="reflow")
        reflowed.append(ds)
    # the per-frame closure AFTER this accept — so the caller sees which frames still owe
    closure = closure_by_frame(conn, slug)
    return {"hit": hit_slug, "reflowed": reflowed,
            "closed_all": closure["closed_all"], "open_frames": closure["open"]}


# ── take-back: undo as re-prehension, not a countdown (Hallie 6/12) ─────────────────
# "countdown jarring and maybe unnecessary — we have a full event log, we can just put
# the old state back." Writes land at once; THIS is the door that puts the old state
# back. Dissolution is the grammar's undo: dissolved_at is set, the row stays —
# supersedes-not-delete. NB: spike.dissolve(subject, predicate, object) records no
# authorship of the dissolution itself, so the take-back's why rides in the edge's
# note (revised through the prehend door while the edge is still live — a note
# revision on a live edge, never a revive).

class TooOldToTakeBack(Exception):
    """The gesture is older than the take-back window. Deeper history corrections go
    through re-lining (re-prehending from a truer frame), not take-back."""


# Her ruling (6/12, "Can't undo later -- why need window for update?"): the event
# log means the old state can always come back — undo works later too. The window
# survives only as the one place a future ruling could tighten it.
TAKE_BACK_WINDOW = "10 years"


def take_back(conn: psycopg.Connection, by: str, *, hit: str | None = None,
              remainder: str | None = None, plan: dict | None = None,
              edge_id: int | None = None) -> dict:
    """Take back a fresh gesture — precise reversal, typed by what is being unsaid:

      hit       — the hit's lands-on edge(s) dissolve; a sign-off verdict is unsaid and
                  the story's closure reopens (closure reads lands-on live).
      remainder — a just-dropped scrap leaves every read: its felt-miss / prehends edges
                  dissolve, and the taker's frame divides-into it (GET /remainders reads
                  open = no live divides-into, so the rest happens THROUGH the grammar;
                  the occasion stays, rested and annotated — never deleted).
      plan      — the sprint --plans--> story edge dissolves (the native un-plan).
      edge_id   — escape hatch: one prehension by id, ONLY if it speaks in `by`'s line
                  (you can only take back your own gesture).

    Guardrail: refuses (TooOldToTakeBack) when the target is older than
    TAKE_BACK_WINDOW — take-back is for fresh gestures. Raises LookupError when the
    target doesn't exist or is already dissolved/rested; PermissionError when edge_id's
    line isn't `by`'s. All-or-nothing: any refusal rolls the whole gesture back
    (the caller commits)."""
    line = (by or "").removeprefix("frame-").strip()
    if not line:
        raise ValueError("'by' is required — a take-back is somebody's gesture")
    mark = f"taken back by {line}"
    s = SCHEMA
    _age = f"created_at < now() - interval '{TAKE_BACK_WINDOW}'"
    took: list[dict] = []

    def _take(eid: int, subj: str, pred: str, obj: str, note: str | None,
              too_old: bool) -> None:
        if too_old:
            raise TooOldToTakeBack(
                f"{subj} --{pred}--> {obj} is older than {TAKE_BACK_WINDOW}; take-back "
                "is for fresh gestures — correct deeper history by re-lining")
        # annotate-then-dissolve, one transaction: the edge is LIVE here, so the prehend
        # is purely a note revision (no revive); the dissolution then carries its why.
        prehend(conn, subj, pred, obj, note=(f"{note} — {mark}" if note else mark))
        dissolve(conn, subj, pred, obj)
        took.append({"id": eid, "subject": subj, "predicate": pred, "object": obj})

    with conn.cursor() as cur:
        if hit is not None:
            cur.execute(
                f"""SELECT id, subject, predicate, object, note, {_age}
                      FROM {s}.live_prehension
                     WHERE subject = %s AND predicate = 'lands-on'""",
                (hit,))
            rows = cur.fetchall()
            if not rows:
                raise LookupError(f"no live lands-on edge from {hit} — no such hit, "
                                  "or its verdict is already taken back")
            for r in rows:
                _take(*r)
            return {"by": line, "took_back": took, "hit": hit}

        if remainder is not None:
            cur.execute(
                f"SELECT became_at < now() - interval '{TAKE_BACK_WINDOW}' "
                f"  FROM {s}.occasion WHERE slug = %s", (remainder,))
            row = cur.fetchone()
            if row is None:
                raise LookupError(f"no occasion: {remainder}")
            cur.execute(
                f"""SELECT subject FROM {s}.live_prehension
                     WHERE object = %s AND predicate = 'divides-into' LIMIT 1""",
                (remainder,))
            di = cur.fetchone()
            if di:
                raise LookupError(f"{remainder} is already rested — {di[0]} divided "
                                  "into it; nothing to take back")
            if row[0]:
                raise TooOldToTakeBack(
                    f"{remainder} was dropped more than {TAKE_BACK_WINDOW} ago; take-back "
                    "is for fresh gestures — correct deeper history by re-lining")
            # the edges it stands on: every frame's felt-miss at it, and the ties it laid
            # on stories at sign-off (rem --prehends--> story). All dissolve — it leaves
            # the native open-miss reads (reads_as_open_miss, closure misses).
            cur.execute(
                f"""SELECT id, subject, predicate, object, note, {_age}
                      FROM {s}.live_prehension
                     WHERE (object = %s AND predicate = 'felt-miss')
                        OR (subject = %s AND predicate = 'prehends')""",
                (remainder, remainder))
            for r in cur.fetchall():
                _take(*r)
            # and it leaves GET /remainders THROUGH THE GRAMMAR: that read computes open
            # as "no live divides-into at it" (spike.remainder view), so the taker's own
            # frame divides into the miss — the gesture returns to its author. The
            # occasion stays, rested + annotated; un-take-back = dissolve this edge.
            frame = _frame_slug(line)
            become(conn, frame, f"the frame {line} takes back from", became_by=line)
            rid = prehend(conn, frame, "divides-into", remainder, line=line, note=mark)
            return {"by": line, "took_back": took, "remainder": remainder,
                    "rested_via": {"id": rid, "subject": frame,
                                   "predicate": "divides-into", "object": remainder}}

        if plan is not None:
            sprint, story = plan.get("sprint"), plan.get("story")
            if not sprint or not story:
                raise ValueError("plan takes {'sprint': <slug>, 'story': <slug>}")
            cur.execute(
                f"""SELECT id, subject, predicate, object, note, {_age}
                      FROM {s}.live_prehension
                     WHERE subject = %s AND predicate = 'plans' AND object = %s""",
                (sprint, story))
            row = cur.fetchone()
            if row is None:
                raise LookupError(f"no live plans edge {sprint} --plans--> {story} — "
                                  "never planned, or already taken back")
            _take(*row)
            return {"by": line, "took_back": took,
                    "plan": {"sprint": sprint, "story": story}}

        if edge_id is not None:
            # base table read (the app role has SELECT): a 'gone' edge must distinguish
            # never-existed from already-dissolved, which live_prehension can't say.
            cur.execute(
                f"""SELECT id, subject, predicate, object, note, line, dissolved_at,
                           prehended_at < now() - interval '{TAKE_BACK_WINDOW}'
                      FROM {s}.prehension WHERE id = %s""",
                (edge_id,))
            row = cur.fetchone()
            if row is None:
                raise LookupError(f"no prehension #{edge_id}")
            eid, subj, pred, obj, note, eline, dissolved_at, too_old = row
            if dissolved_at is not None:
                raise LookupError(f"prehension #{edge_id} is already dissolved — "
                                  "nothing live to take back")
            if (eline or "").removeprefix("frame-") != line:
                raise PermissionError(
                    f"prehension #{edge_id} speaks in line {eline!r}, not {line!r} — "
                    "you can only take back your own gesture")
            _take(eid, subj, pred, obj, note, too_old)
            return {"by": line, "took_back": took}

    raise ValueError("nothing to take back — give exactly one of "
                     "hit / remainder / plan / edge_id")


def occasion_count(conn: psycopg.Connection) -> int:
    """How many occasions the grammar holds — a tiny read that proves the service is
    pointed at a live, populated schema (used by the health/readiness check)."""
    with conn.cursor() as cur:
        cur.execute(f"SELECT count(*) FROM {SCHEMA}.occasion")
        return int(cur.fetchone()[0])


def reachable(conn: psycopg.Connection) -> bool:
    """Is the service's schema present AND reachable by this connection's role? Mirrors
    the honest-empty guard the /spike/board endpoint already uses, so the service degrades
    to 'not yet' rather than a 500 if the grammar isn't there for this role."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT has_schema_privilege(current_user, %s, 'USAGE') "
            "  FROM information_schema.schemata WHERE schema_name = %s",
            (SCHEMA, SCHEMA),
        )
        row = cur.fetchone()
        return bool(row and row[0])
