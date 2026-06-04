"""Focused graph around one card — "see this as graph" (r7).

A card centered, with:
  - UP, 2 hops: what it prehends, and what those prehend (its grounds — the
    things it leans on toward satisfaction).
  - DOWN, to the actual events: the commit-perishings that served this card
    (§5 — a commit IS an actual event/occasion; git history ⇄ graph are one
    record). These are drawn as event-nodes carrying their remainder text.

So the focus view unifies the prehension graph and the perishing record in one
picture: where a card came FROM (commits below) and what it leans ON (grounds
above). Click any neighbor to re-center — the graph is walkable.

Pure read. No `is`.
"""
from __future__ import annotations

import psycopg


def _up_grounds(conn: psycopg.Connection, slug: str, hops: int = 2) -> tuple[list[dict], list[dict]]:
    """Walk UP `hops` levels of what `slug` (transitively) prehends. Returns
    (nodes, edges) where edges are {source, predicate, target} prehensions.
    Live prehensions only; cycle-safe within the bounded hop count."""
    node_slugs: set[str] = set()
    edges: list[dict] = []
    frontier = {slug}
    with conn.cursor() as cur:
        for _ in range(hops):
            if not frontier:
                break
            cur.execute(
                "SELECT subject, predicate, object FROM live_prehension WHERE subject = ANY(%s)",
                (list(frontier),),
            )
            nxt: set[str] = set()
            for subj, pred, obj in cur.fetchall():
                edges.append({"source": subj, "predicate": pred, "target": obj})
                if obj not in node_slugs and obj != slug:
                    nxt.add(obj)
                node_slugs.add(obj)
            frontier = nxt
        # hydrate the ground nodes
        nodes: list[dict] = []
        if node_slugs:
            cur.execute(
                """
                SELECT p.slug, p.content, p.kind, p.phase,
                       COALESCE(d.density, 0) AS density
                  FROM proposition p
                  LEFT JOIN prehension_density d ON d.slug = p.slug
                 WHERE p.slug = ANY(%s)
                """,
                (list(node_slugs),),
            )
            cols = [c.name for c in cur.description]
            nodes = [dict(zip(cols, r)) for r in cur.fetchall()]
    return nodes, edges


def _down_events(conn: psycopg.Connection, slug: str) -> tuple[list[dict], list[dict]]:
    """The actual events below the card: commits that perished serving it (§5).
    Returns (event_nodes, edges) where each event-node is a commit and the edge
    is the card --perished-from--> commit lineage."""
    events: list[dict] = []
    edges: list[dict] = []
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT commit_sha, rotation_tag, remainder, locus, perished_at
              FROM perishing
             WHERE serves_slug = %s
             ORDER BY perished_at DESC
            """,
            (slug,),
        )
        for sha, tag, remainder, locus, perished_at in cur.fetchall():
            ev_id = f"commit:{sha[:8]}"
            events.append({
                "id": ev_id, "commit_sha": sha, "rotation_tag": tag,
                "remainder": remainder, "locus": locus,
                "perished_at": perished_at.isoformat() if perished_at else None,
            })
            edges.append({"source": slug, "predicate": "perished-from", "target": ev_id})
    return events, edges


def lures_of(conn: psycopg.Connection, slug: str, *, max_hops: int = 6) -> list[dict]:
    """The lures a story is under — READ by following prehensions UP toward what
    prehends it (its sprints, versions, other stories) until a Sublime is reached.

    A story's "why" is not stored on it; it is read off the chain. The lure-cascade
    is transitive — a story inherits the lure of the version/sprint that prehends it
    (sublime → version → story), so this walks where `slug` is the OBJECT (what
    reaches toward it) rather than the subject. Returns one entry per Sublime found,
    each with the path that reaches it and how it is felt at the final hop:

        [{ "sublime": <slug>, "content": <text>, "hops": <n>,
           "felt": <how the sublime prehends the path>, "via": [<intermediary slugs>],
           "direct": <bool> }]

    `direct` = the sublime prehends the story itself (hops==1) — a fine-grained aim
    beyond what the story inherits through its container. Pure read; cycle-safe via
    the visited set. (There are only prehensions; this is following them.)
    """
    # BFS up the prehension chain (story as object), recording the path to each node.
    paths: dict[str, list[str]] = {slug: []}
    felt_at: dict[str, str] = {}
    order: list[str] = [slug]
    visited: set[str] = {slug}
    found: list[dict] = []
    with conn.cursor() as cur:
        frontier = [slug]
        for _ in range(max_hops):
            if not frontier:
                break
            cur.execute(
                "SELECT subject, predicate, object FROM live_prehension WHERE object = ANY(%s)",
                (frontier,),
            )
            rows = cur.fetchall()
            nxt: list[str] = []
            for subj, pred, obj in rows:
                if subj in visited:
                    continue
                visited.add(subj)
                paths[subj] = paths[obj] + [subj]
                felt_at[subj] = pred
                order.append(subj)
                nxt.append(subj)
            frontier = nxt
        # which of the reached nodes are sublimes? hydrate + report the path.
        if len(visited) > 1:
            cur.execute(
                "SELECT slug, content, kind FROM proposition WHERE slug = ANY(%s)",
                (list(visited - {slug}),),
            )
            rows2 = cur.fetchall()
            kind_of = {r[0]: r[2] for r in rows2}
            content_of = {r[0]: r[1] for r in rows2}
            for node in order[1:]:
                if kind_of.get(node) in ("sublime", "event-horizon"):
                    path = paths[node]
                    found.append({
                        "sublime": node,
                        "content": content_of.get(node, ""),
                        "hops": len(path),
                        "felt": felt_at.get(node, "lures"),
                        "via": path[:-1],            # intermediaries (version/sprint/story) before the sublime
                        "direct": len(path) == 1,    # the sublime prehends the story itself
                    })
    found.sort(key=lambda f: (f["hops"], f["sublime"]))
    return found


def _up_lures(conn: psycopg.Connection, slug: str, hops: int = 2) -> tuple[list[dict], list[dict]]:
    """Walk UP toward what LURES `slug` — the occasions that prehend it (sublimes,
    versions, sprints, other stories reaching toward it). This is the direction the
    focus view PROMISED but never queried: `_up_grounds` walks `subject = slug` (what
    the node points AT — its origins), so the up-half of the view was always empty and
    everything collapsed (rem-garmonbozia-root-cause). Here we walk where `slug` is the
    OBJECT — who reaches toward it — the same direction lures_of() reads. Returns
    (nodes, edges); edges are {source, predicate, target} with the lure as source (it
    casts toward the node). Live only, cycle-safe within the hop bound."""
    node_slugs: set[str] = set()
    edges: list[dict] = []
    frontier = {slug}
    seen: set[str] = {slug}
    with conn.cursor() as cur:
        for _ in range(hops):
            if not frontier:
                break
            cur.execute(
                "SELECT subject, predicate, object FROM live_prehension WHERE object = ANY(%s)",
                (list(frontier),),
            )
            nxt: set[str] = set()
            for subj, pred, obj in cur.fetchall():
                # the lure casts toward the node: edge runs source(lure) → target(node)
                edges.append({"source": subj, "predicate": pred, "target": obj})
                if subj not in seen:
                    seen.add(subj)
                    node_slugs.add(subj)
                    nxt.add(subj)
            frontier = nxt
        nodes: list[dict] = []
        if node_slugs:
            cur.execute(
                """
                SELECT p.slug, p.content, p.kind, p.phase,
                       COALESCE(d.density, 0) AS density
                  FROM proposition p
                  LEFT JOIN prehension_density d ON d.slug = p.slug
                 WHERE p.slug = ANY(%s)
                """,
                (list(node_slugs),),
            )
            cols = [c.name for c in cur.description]
            nodes = [dict(zip(cols, r)) for r in cur.fetchall()]
    return nodes, edges


def focus(conn: psycopg.Connection, slug: str, *, up_hops: int = 2) -> dict:
    """The focused graph around `slug`: itself centered, the LURES that reach toward it
    above (what it's for — future), what it prehends + the actual commit-events below
    (where it came from — past). Raises KeyError if the slug isn't a proposition.

    Walks prehensions in BOTH directions (Hallie, 6/4): up via `object = slug` (who lures
    it) and down via `subject = slug` (what it gathers) + the perishing record. The view's
    standing spatial grammar — up=future/lure, down=origin/past — is now honest to its own
    query; before, only the down-walk ran and the up-half collapsed (rem-garmonbozia-*)."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT p.slug, p.content, p.kind, p.phase,
                   COALESCE(d.density, 0) AS density
              FROM proposition p
              LEFT JOIN prehension_density d ON d.slug = p.slug
             WHERE p.slug = %s
            """,
            (slug,),
        )
        row = cur.fetchone()
        if row is None:
            raise KeyError(f"no proposition: {slug}")
        cols = [c.name for c in cur.description]
        center = dict(zip(cols, row))

    grounds, ground_edges = _up_grounds(conn, slug, hops=up_hops)   # what it prehends (origins, DOWN)
    lures, lure_edges = _up_lures(conn, slug, hops=up_hops)         # what lures it (UP)
    events, down_edges = _down_events(conn, slug)                   # commit-events (DOWN)

    # a node could appear as both a ground and a lure across hops; the lure reading wins
    # for placement (it reaches toward the center). De-dup grounds against lures by slug.
    lure_slugs = {n["slug"] for n in lures}
    grounds = [g for g in grounds if g["slug"] not in lure_slugs]

    return {
        "center": center,
        "lures": lures,          # occasions that prehend the center — float UP (future/ideal)
        "grounds": grounds,      # what the center prehends — origins, sink DOWN (past)
        "events": events,        # commit-perishing event-nodes, DOWN
        "edges": lure_edges + ground_edges + down_edges,
    }
