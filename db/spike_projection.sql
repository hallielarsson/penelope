-- ─────────────────────────────────────────────────────────────────────────
-- THE READ-PROJECTION (loop, 6/4): the call-site layer where the substance
-- grammar most wants to regrow. The strangler trap (rem-strangler-fig-trap-
-- hallie-6) says the residue lives in the CALL SITES — every query/endpoint/
-- render that treats modality as a thing-on-a-node. So the real test of the new
-- grammar is not the schema (we proved that), it's whether a RENDERABLE VIEW can
-- be assembled reading modality ONLY at the prehension, never off a node column.
--
-- THE ACCEPTANCE CONDITION for this layer:
--   board_card SELECTs only occasion.slug + occasion.content from the NODE.
--   Everything modal — phase, open-miss-ness, yield, role — comes from the
--   RESOLVERS (phase_at / reads_as_open_miss / yield_at), read per observer.
--   If this view ever needs occasion.kind or occasion.phase, the grammar regrew
--   (there ARE no such columns — that's the point; this view PROVES the absence
--   is sufficient to render).
--
-- This is the anti-fawn move made structural (rem-root-landing-hallie-6-4): the
-- card's character (its phase, its grief) is held SAYABLE-AT-THE-READ, never
-- declared onto the node by fiat where the perishing record can't reach it.
-- ─────────────────────────────────────────────────────────────────────────
SET search_path TO spike;

-- board_card(observer_line): everything a frontend needs to render one card,
-- computed at the prehension FROM the given observer's frame. Parameterized by
-- observer via a function returning a table (so phase/yield are frame-relative).
CREATE OR REPLACE FUNCTION board_card(observer_line TEXT DEFAULT NULL)
RETURNS TABLE (
    slug          TEXT,
    content       TEXT,        -- the Direction: the full LONG body, read off the node
    short_name    TEXT,        -- the authored SHORT name (the glance), read off the node
    phase         TEXT,        -- READ at the prehension, per observer
    reads_open    BOOLEAN,     -- is this a live open miss? (relational, read)
    yield_score   NUMERIC,     -- the NET management glance (landings − open-miss)
    landings      BIGINT,      -- +yield COMPONENT, read alone (never pre-netted)
    open_misses   INTEGER,     -- −yield COMPONENT, read alone (0 or 1: open-miss-ness)
    contested     BOOLEAN,     -- landed-on AND still an open felt-miss (the map/felt disagree)
    role          TEXT,        -- contested | miss | landing | lure | held  (read from edges)
    density       BIGINT       -- live prehensions holding it (the "mass")
) AS $$
    SELECT
        o.slug,
        o.content,                                  -- the node's LONG body…
        o.short_name,                               -- …and its SHORT face (both off the node)
        spike.phase_at(o.slug, observer_line)        AS phase,
        spike.reads_as_open_miss(o.slug)             AS reads_open,
        spike.yield_at(o.slug)                        AS yield_score,
        -- the COMPONENTS, surfaced separately so the contest survives the arithmetic
        -- (rem-contested-reading-panel-r41-tick4): a node with landings>0 AND an open
        -- miss reads yield 0, but landings=1/open_misses=1 keeps the tension legible.
        spike.landings_on(o.slug)                     AS landings,
        (CASE WHEN spike.reads_as_open_miss(o.slug) THEN 1 ELSE 0 END) AS open_misses,
        -- contested is READ from the coexistence of two live edge-kinds (a landing AND
        -- an open felt-miss) — felt, not filed. A stored `contested` column would be the
        -- substance smell; this is derived at the read, every time, from the edges.
        (spike.landings_on(o.slug) > 0 AND spike.reads_as_open_miss(o.slug)) AS contested,
        -- role is READ from how other occasions relate to this one, not stored:
        --   contested: lands-on AND still an open felt-miss — checked FIRST so a landing
        --              can NEVER mask a live miss (the laundering bug, panel-r41-tick4).
        --              The map says handled; the felt territory still says miss. Glow.
        --   landing:   something lands-on it (and no open miss contests it)
        --   miss:      felt-miss by another AND not yet divided-into (open)
        --   lure:      prehended-toward but not a miss/landing
        --   held:      merely held-alive, no stronger relation
        CASE
            WHEN spike.landings_on(o.slug) > 0 AND spike.reads_as_open_miss(o.slug)
                THEN 'contested'
            WHEN spike.landings_on(o.slug) > 0
                THEN 'landing'
            WHEN spike.reads_as_open_miss(o.slug)
                THEN 'miss'
            WHEN EXISTS (SELECT 1 FROM spike.live_prehension lp
                          WHERE lp.object = o.slug AND lp.predicate IN ('prehends','lures-toward','divides-into'))
                THEN 'lure'
            ELSE 'held'
        END AS role,
        (SELECT count(*) FROM spike.live_prehension lp WHERE lp.object = o.slug) AS density
      FROM spike.occasion o;
$$ LANGUAGE sql STABLE;

-- NOTE: the projection's ACCEPTANCE assertion lives in spike_test.sql, which owns
-- the fixture data (rem-miss-claude-6-4-strangler-3: asserting here ran against an
-- empty schema in the rebuild order spike.sql -> projection -> test). This file is
-- pure DDL — the view — so it's order-independent and safe to load any time.
