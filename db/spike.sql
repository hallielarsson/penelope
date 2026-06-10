-- ─────────────────────────────────────────────────────────────────────────
-- SPIKE: the living strangler-fig. Isolated in schema `spike` (live `public`
-- untouched; DROP SCHEMA spike CASCADE cleans it). NOT a faithful 1:1 port of
-- public — it grows toward the LIGHT (read-at-prehension), using public as
-- SCAFFOLD, not BLUEPRINT (rem-strangler-fig-trap-hallie-6).
--
-- THE ACCEPTANCE TEST (rem-the-fig-must-live-hallie): this schema PASSES only if
-- it can SAY three sentences the old tree structurally COULD NOT:
--   (1) a prehension points AT a remainder   (the FK wall, gone)
--   (2) a Hit LANDS ON that remainder         (Hit-on-a-miss, impossible before)
--   (3) phase is read AT the prehension        (computed per observer, not stored)
--
-- THE DIAGNOSIS the old grammar confesses (db/schema.sql):
--   * public has THREE node tables — proposition, remainder, hit — that cannot
--     cross-reference. prehension.subject/object REFERENCES proposition(slug),
--     so a remainder can NEVER be a prehension object; it can only be CONSUMED
--     (remainder.resolved_into -> proposition). A story cannot prehend a miss.
--   * hit.confirms REFERENCES proposition(slug) — a hit cannot land on a remainder.
--   * `kind` is a stored CHECK enum and `phase` is a stored column ("we still
--     allow storing a hint") — modality lives ON the node = substance residue.
--
-- THE NEW GRAMMAR: there is ONE kind of node — an OCCASION: a perished actuality,
-- a Direction. What WAS a proposition, a remainder, or a hit is now just an
-- occasion with a different RELATIONAL signature (what prehends it, how). The
-- distinction between miss / aim / landing is READ from the prehension graph at
-- read time, never stored as a node-type. Prehension points at ANY occasion ->
-- ANY occasion. The FK wall is gone because there is only one table to reference.
-- ─────────────────────────────────────────────────────────────────────────

DROP SCHEMA IF EXISTS spike CASCADE;
CREATE SCHEMA spike;
SET search_path TO spike;

-- ─────────────────────────────────────────────────────────────────────────
-- occasion: an actual occasion that has PERISHED into datum. The node holds
-- ONLY the perished actuality — the Direction (immutable, full-text, dated, by
-- whom). It holds NO modality: no `kind`, no `phase`, no `resolved`, no
-- `confirms`. Whether this occasion is a miss, an aim, a landing, salt, or a
-- lure is NOT a property of the occasion — it is read from how the live
-- prehension graph relates it to the prehending occasion (see the resolvers).
--
-- This is the four-faces principle made physical: the node is just the Direction;
-- phase / inertness / yield / frame are all read AT the prehension.
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE occasion (
    id          BIGSERIAL PRIMARY KEY,
    slug        TEXT UNIQUE NOT NULL,           -- stable handle
    content     TEXT NOT NULL,                  -- the Direction: full LONG text, never truncated
    short_name  TEXT,                           -- the authored SHORT name (the glance: card face,
                                                -- field, standup column). NULL → derive from content.
                                                -- A name is constitutive of how the occasion presents,
                                                -- not a status read relationally — so it lives on the
                                                -- node, not an edge (Hallie's call 6/9).
    became_by   TEXT,                           -- the actor in whose line this occasion concresced
    became_at   TIMESTAMPTZ NOT NULL DEFAULT now()  -- when it perished into datum
    -- NO kind. NO phase. NO confidence-as-truth. NO resolved/confirms.
    -- Everything modal is read, not stored. (short_name is the occasion's own
    -- face, the way content is its own body — not modal, not relational.)
);

-- ─────────────────────────────────────────────────────────────────────────
-- prehension: one occasion gathering another into itself. The ONLY relation.
-- subject and object BOTH reference occasion(slug) — so ANY occasion can prehend
-- ANY occasion. A story can prehend a miss; a landing can prehend a miss; salt
-- can prehend the remainder it divided into. The wall that made remainders
-- second-class is structurally impossible here: there is one node table.
--
-- `is` stays illegal (the substance move). The predicate names the MODE of the
-- prehension — and the mode is what the resolvers read to compute modality.
--   prehends, proposes, lures-toward, dreads-away, spoken-from, held-alive-by,
--   supersedes, divides-into (an aim dividing into a miss),
--   lands-on (a hit landing on whatever it confirms — INCLUDING a miss).
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE prehension (
    id           BIGSERIAL PRIMARY KEY,
    subject      TEXT NOT NULL REFERENCES occasion(slug) ON DELETE CASCADE,
    predicate    TEXT NOT NULL CHECK (predicate <> 'is'),
    object       TEXT NOT NULL REFERENCES occasion(slug) ON DELETE CASCADE,
    -- NO self-stamps for modality-bearing predicates. A `felt-miss` (the
    -- birthmark that makes an occasion read as a miss) MUST come from ANOTHER
    -- occasion (a reporter). A self-loop here would just be `kind='remainder'`
    -- relocated onto the node — the death mask we caught (rem-miss-claude-6-4-
    -- partial). Forbid it at the schema level so the grammar CAN'T regrow it.
    CONSTRAINT no_self_felt_miss CHECK (NOT (predicate = 'felt-miss' AND subject = object)),
    -- NO grasping the sublime (Hallie 6/9). A sublime/mysterium is the receding center
    -- everything is LURED TOWARD — ungraspable by definition. So a sublime may be the OBJECT
    -- of a LIVE edge only when the SUBJECT is itself a sublime (or the event-horizon): only a
    -- mysterium reaches toward a mysterium — the gradient of receding centers luring each
    -- other. Anything below — a story, hit, observation, demo — pointing AT a sublime is the
    -- category error (grasping the ungraspable), the substance move at its deepest. Forbid it
    -- at the schema level so the grammar CAN'T regrow it. (Perished violations are history,
    -- exempt — currency is being-prehended-now, §7.) Caught the day claude inverted a lure.
    --
    -- EXCEPTION — a FRAME may relate to a sublime (Hallie 6/9, the hide-sublime story). A
    -- frame is not work-in-the-graph that could grasp the sublime; it is a PERSPECTIVE ON the
    -- graph (an IAP / a user — users ARE frames). A frame standing in a relationship to a
    -- sublime — hiding it from its field, looking away from it, later: pinning/defaulting it —
    -- is the observer's STANCE, not grasping. The same way the observer READS a sublime without
    -- grasping it, a frame may hide one. So `frame%` subjects are permitted: per-frame prefs are
    -- frame-scoped prehensions toward sublimes, and that is exactly right, not the category error.
    CONSTRAINT no_grasping_the_sublime CHECK (
        dissolved_at IS NOT NULL
        OR object NOT LIKE 'sublime%'
        OR subject LIKE 'sublime%'
        OR subject = 'event-horizon'
        OR subject LIKE 'frame%'        -- a perspective may relate to a sublime (not grasp it)
    ),
    note         TEXT,
    -- the LINE: whose thread this prehension belongs to. Pastness is line-relative
    -- (rem-ontology-landing-hallie-6-4-2): which line the observer calls itself
    -- determines what is past. The frame is constructible from this + the edges.
    line         TEXT,
    prehended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    dissolved_at TIMESTAMPTZ,                    -- a prehension perishes when no longer held
    UNIQUE (subject, predicate, object)
);

CREATE INDEX idx_spike_preh_object  ON prehension(object)  WHERE dissolved_at IS NULL;
CREATE INDEX idx_spike_preh_subject ON prehension(subject) WHERE dissolved_at IS NULL;

CREATE VIEW live_prehension AS
    SELECT * FROM prehension WHERE dissolved_at IS NULL;

-- ═════════════════════════════════════════════════════════════════════════
-- THE RESOLVERS: modality READ AT THE PREHENSION, never stored.
-- These are the LIGHT the fig grows toward. Each answers a modal question by
-- reading the live prehension graph from a given observer's frame — NOT by
-- reading a column on the node.
-- ═════════════════════════════════════════════════════════════════════════

-- reads_as_open_miss(occasion): an occasion reads AS an open miss when
--   (a) SOME OTHER occasion holds a live `felt-miss` edge TO it — a reporter
--       (a user-frame) felt it as a miss; this is a REAL relational edge from
--       the reporter, NOT a self-stamp on the node, AND
--   (b) NO live aim has `divides-into` it yet.
-- "Miss-ness" is therefore read entirely from how OTHER occasions relate to this
-- one: felt-by-someone AND not-yet-rested-by-an-aim. No `kind` column, and
-- crucially NO self-edge stamp (the partial-death-mask we caught,
-- rem-miss-claude-6-4-partial): a self-loop carries no relational content and is
-- just `kind='remainder'` relocated. The birthmark MUST be an edge from the
-- reporter. The CHECK below forbids the degenerate self-edge for this predicate.
CREATE FUNCTION reads_as_open_miss(occ TEXT) RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM spike.live_prehension
         WHERE object = occ AND predicate = 'felt-miss' AND subject <> occ
    ) AND NOT EXISTS (
        SELECT 1 FROM spike.live_prehension
         WHERE object = occ AND predicate = 'divides-into'
    );
$$ LANGUAGE sql STABLE;

-- phase(occasion, observer_line): the inertia band, READ from how many live
-- prehensions hold this occasion FROM the observer's frame. Higher live density
-- = more fixed. This is computed per (occasion, line) — two observers can read
-- two different phases for the SAME occasion, because phase is a fact about the
-- prehension, not the node. NO stored phase column anywhere.
--   volatile: held by 0-1 live prehensions
--   fluid:    held by 2-4
--   salt:     held by 5+         (earned fixity; corrigible — re-openable)
-- locked is NOT computed: it is a human declaration recorded as a `locks` edge
-- (a prehension whose subject is the locking user-frame), read separately.
CREATE FUNCTION phase_at(occ TEXT, observer_line TEXT DEFAULT NULL)
RETURNS TEXT AS $$
DECLARE
    d INTEGER;
    locked BOOLEAN;
BEGIN
    -- locked = a human declared it, recorded as an edge (fixity by fiat, §8).
    SELECT EXISTS (
        SELECT 1 FROM spike.live_prehension
         WHERE object = occ AND predicate = 'locks'
    ) INTO locked;
    IF locked THEN RETURN 'locked'; END IF;

    -- density read from the observer's frame: if a line is given, count only
    -- prehensions on that line (the observer's own thread) PLUS shared ones with
    -- no line; otherwise count all live prehensions. Pastness/frame is line-rel.
    SELECT count(*) INTO d
      FROM spike.live_prehension
     WHERE object = occ
       AND (observer_line IS NULL OR line IS NULL OR line = observer_line);

    RETURN CASE
        WHEN d >= 5 THEN 'salt'
        WHEN d >= 2 THEN 'fluid'
        ELSE 'volatile'
    END;
END;
$$ LANGUAGE plpgsql STABLE;

-- landings_on(occasion): how many live `lands-on` edges strike this occasion — the
-- +yield COMPONENT, read alone. Surfaced as its own resolver (rem-contested-reading-
-- panel-r41-tick4) so a reader can see the landing-count WITHOUT it being pre-netted
-- against the miss. The panel's load-bearing principle: never collapse landings and
-- misses into one scalar that can reach 0 two different ways (genuinely-neutral vs.
-- perfectly-contested). Keep the components legible; let any net be DERIVED, not stored.
CREATE FUNCTION landings_on(occ TEXT) RETURNS BIGINT AS $$
    SELECT count(*) FROM spike.live_prehension
     WHERE object = occ AND predicate = 'lands-on';
$$ LANGUAGE sql STABLE;

-- yield(occasion): "what moves the needle" (boss's Work/Yield bridge). COMPUTED,
-- never stored. A landing (something lands-on it) = +yield; an open miss = -yield;
-- grief-cost = false-yield blast radius (how much structure leaned on it). This is
-- a MANAGEMENT LENS read at request time, not a column. Returns a signed NET score.
--
-- ⚠ READ THE NET WITH ITS COMPONENTS. yield_at alone is lossy at exactly one point:
-- a node with 1 landing AND 1 open miss nets to 0 — INDISTINGUISHABLE from a quiet,
-- untouched node, though they are opposite conditions (a CONTEST vs. nothing-happening).
-- That arithmetic cancellation launders the hamartia out of legibility — the cardinal
-- sin (a laundered miss can no longer lure; the Pathetic Governor dies at the source).
-- So board_card carries landings_on + reads_as_open_miss as SEPARATE components and reads
-- a `contested` flag from their coexistence; the net here is a convenience glance, not the
-- authoritative read. The contest lives in the components, never in this sum.
CREATE FUNCTION yield_at(occ TEXT) RETURNS NUMERIC AS $$
    SELECT spike.landings_on(occ)::numeric
        -- - if it reads as an open miss (relationally: felt by another, not yet rested)
        - (CASE WHEN spike.reads_as_open_miss(occ) THEN 1 ELSE 0 END)::numeric;
$$ LANGUAGE sql STABLE;

-- frame(prehension_id): a prehension IS a frame — a society entailing
-- prehender + prehended. Reconstructs the society from the edge: who observed,
-- whom, along which line, when. (rem-ontology-landing-hallie-6-4-2: a measurement
-- always has an observer, so an observation already IS a frame.)
CREATE VIEW frame AS
    SELECT
        p.id            AS prehension_id,
        p.subject       AS prehender,        -- the observing occasion
        p.object        AS prehended,        -- the observed occasion
        p.predicate     AS mode,
        p.line          AS observer_line,    -- which line calls itself the present
        p.prehended_at  AS observed_at,
        (p.dissolved_at IS NULL) AS live
      FROM prehension p;

-- ── WRITE GRAMMAR (rem-miss-build-claude-r41-strangler): the read-projection could
-- READ dissolution perfectly (live_prehension filters dissolved_at), but the app role
-- `penelope` has SELECT only — so the supersede grammar had NO write path: nothing the
-- app could do as penelope could prehend a new edge or dissolve a resolved one. The
-- frontend would hit this the instant it tried to mark a miss resolved.
--
-- The stakeholder panel (unanimous) chose a write FUNCTION over a raw GRANT INSERT,UPDATE:
-- a prehension is an ACT, not a row-edit, and dissolution is *perishing* with
-- preconditions. The function IS the occasion of valid becoming — it names the act in its
-- own terms (prehend / dissolve) instead of burying it in a generic mutation, and it
-- enforces the grammar (no resurrecting an already-dissolved edge, no dissolving what was
-- never live). SECURITY DEFINER so it runs as the table owner; the table itself stays
-- SELECT-only to the app. EXECUTE is granted by the ALL FUNCTIONS grant in the block below.

-- prehend(subject, predicate, object, line, note): the app's only way to ADD an edge.
-- A prehension is one occasion taking account of another along a line. Idempotent on the
-- (subject,predicate,object) key: re-prehending a dissolved edge REVIVES it (clears
-- dissolved_at) rather than erroring — recurrence, not duplication. Returns the edge id.
CREATE FUNCTION prehend(
    p_subject   TEXT,
    p_predicate TEXT,
    p_object    TEXT,
    p_line      TEXT DEFAULT NULL,
    p_note      TEXT DEFAULT NULL
) RETURNS BIGINT AS $$
DECLARE
    eid BIGINT;
BEGIN
    INSERT INTO spike.prehension (subject, predicate, object, line, note)
    VALUES (p_subject, p_predicate, p_object, p_line, p_note)
    ON CONFLICT (subject, predicate, object) DO UPDATE
        SET dissolved_at = NULL,                          -- revive a perished edge
            note = COALESCE(EXCLUDED.note, spike.prehension.note),
            line = COALESCE(EXCLUDED.line, spike.prehension.line)
    RETURNING id INTO eid;
    RETURN eid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- dissolve(subject, predicate, object): supersede-not-delete. Marks a LIVE prehension as
-- perished (dissolved_at = now()) so the resolvers stop reading it, WITHOUT removing the
-- row — it passes into objective immortality, no longer coercing the present. This is the
-- grief grammar (metabolize, never bury): a miss RESOLVED, not erased. Raises if the edge
-- doesn't exist or is already dissolved (you cannot perish what is not present-and-live).
-- Returns the dissolved edge id.
CREATE FUNCTION dissolve(
    p_subject   TEXT,
    p_predicate TEXT,
    p_object    TEXT
) RETURNS BIGINT AS $$
DECLARE
    eid BIGINT;
BEGIN
    UPDATE spike.prehension
       SET dissolved_at = now()
     WHERE subject = p_subject
       AND predicate = p_predicate
       AND object = p_object
       AND dissolved_at IS NULL          -- only a LIVE prehension can perish
    RETURNING id INTO eid;

    IF eid IS NULL THEN
        RAISE EXCEPTION 'no live prehension %=%=> % to dissolve', p_subject, p_predicate, p_object
            USING HINT = 'it never existed, or has already perished (supersede is idempotent on intent, not on call)';
    END IF;
    RETURN eid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── SERVED-READ GRANTS (rem-miss-claude-6-4-strangler-2): the app connects as role
-- `penelope`, but `spike` is created by a superuser session — so the served
-- /spike/board endpoint hit 'permission denied for schema spike'. Re-grant on every
-- rebuild (DROP SCHEMA wipes grants) so the new grammar is reachable from the served
-- app, not just from superuser tests. Minimal privilege: USAGE + SELECT + EXECUTE,
-- read-only. (Not a public-schema change — spike is the isolated strangler workspace.)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'penelope') THEN
        GRANT USAGE ON SCHEMA spike TO penelope;
        GRANT SELECT ON ALL TABLES IN SCHEMA spike TO penelope;
        GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA spike TO penelope;
    END IF;
END $$;
