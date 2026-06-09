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

import psycopg

from . import db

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
    looks the same."""
    rows = board(conn, observer)
    rows.sort(key=lambda r: (-(r.get("density") or 0), r.get("slug") or ""))
    return rows


def prehensions(conn: psycopg.Connection) -> list[dict]:
    """The live prehensions — the edges, the only way occasions relate (no `is`, §1).
    Reads `live_prehension` (the view that already hides dissolved edges: currency IS
    being-prehended-now, §7), so a dissolved prehension simply isn't here. The board
    draws these as the association lines between cards."""
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT subject, predicate, object FROM {SCHEMA}.live_prehension ORDER BY subject"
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
