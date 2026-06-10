-- Penelope schema. The data model IS the ontology (see PHILOSOPHY.md).
-- There are only PROPOSITIONS, held with inertia, alive while prehended, mortal.
-- No `is`. No substance. The only fixity is a horizon (the Sublime) and salt.
-- (Formerly "Ithaca" — renamed to Penelope, who weaves and unweaves the shroud
-- each night: the plan that re-racks itself. We never erase the prior name.)

-- ─────────────────────────────────────────────────────────────────────────
-- app_user (r10, "People Are Real"): a real identity entity. People were ad-hoc
-- `user-frame` propositions (frame-hallie, frame-claude, even a case-mismatched
-- frame-Claude); reported_by / assignment / locked_by / sign-off all secretly
-- leaned on a person that didn't exist. NOT a contradiction of "no substance":
-- a user is an ACTOR (who perceives, holds, signs), not a planning-proposition.
-- The user-FRAME (the seat one reads/speaks FROM) stays a proposition; the USER
-- (the actor occupying it) is real and identified. handle is case-folded UNIQUE
-- so 'Claude' and 'claude' are one person.
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS app_user (
    id           BIGSERIAL PRIMARY KEY,
    handle       TEXT NOT NULL,                  -- display handle, e.g. 'hallie'
    handle_key   TEXT GENERATED ALWAYS AS (lower(handle)) STORED,  -- case-folded identity
    kind         TEXT NOT NULL DEFAULT 'human' CHECK (kind IN ('human','agent')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (handle_key)                          -- 'Claude' and 'claude' are one user
);

-- ─────────────────────────────────────────────────────────────────────────
-- propositions: every node is a proposition. NOT a thing-with-properties.
-- A proposition's "phase" is NOT stored as truth — it is a band derived from
-- inertia at read time (see the inertia view / engine). We store the raw
-- material (confidence, timestamps, who-holds-it); phase is computed.
-- The one exception is `locked`: a human declaration, inertia = ∞ by fiat.
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS proposition (
    id           BIGSERIAL PRIMARY KEY,
    slug         TEXT UNIQUE NOT NULL,           -- stable handle, e.g. 'story-ithaca-builds-ithaca'
    content      TEXT NOT NULL,                  -- the proposition held (full text, never truncated)
    kind         TEXT NOT NULL DEFAULT 'proposition'
                   CHECK (kind IN ('sublime','projection','user-frame','user-story',
                                   'version','artifact','proposition',
                                   'remainder',
                                   -- the Event Horizon: the bound of the knowable.
                                   -- It does not only LURE (cast toward a green-light
                                   -- sublime); it also DREADS — prehends a FEARED future
                                   -- and pulls AWAY from it. A `dread` is the photographic
                                   -- negative of a `sublime`: same future-tense origin,
                                   -- opposite sign. (Hallie: "our FEARED futures can also
                                   -- be prehended by the Event Horizon.") A negative
                                   -- prehension at cosmic scale: the future held precisely
                                   -- in the mode of steering-from.
                                   'event-horizon','dread',
                                   -- a SPRINT is a society of the PROCESS (a time-window
                                   -- of work); a VERSION is a society of the PRODUCT (a
                                   -- cut of the built thing). They intersect — a sprint
                                   -- --produces--> a version — but are distinct lineages.
                                   -- (Hallie: "Versions — societies of the product;
                                   -- Sprints — societies of the process.")
                                   'sprint',
                                   -- legacy: prior drafts named the aimed cut a
                                   -- 'prefigurement'; kept readable so old rows
                                   -- (and the shame of being renamed) don't vanish.
                                   'prefigurement')),
    -- phase: the one continuous inertia scale, materialized only where DECLARED.
    -- volatile|fluid|salt are COMPUTED bands (a read of inertia); we still allow
    -- storing a hint, but `locked` is the only phase a human sets by fiat.
    phase        TEXT NOT NULL DEFAULT 'volatile'
                   CHECK (phase IN ('volatile','fluid','salt','locked')),
    confidence   REAL NOT NULL DEFAULT 0.7,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- locked is human-only; record who/when/why so it is visible, dated, reasoned.
    locked_by    TEXT,
    locked_at    TIMESTAMPTZ,
    locked_why   TEXT,
    -- the ACTIVE sprint (a version we're aiming at NOW). Human declaration, like a
    -- lure we currently stand under. At most one is current at a time (enforced by
    -- a partial unique index below). NULL for everything that isn't the live sprint.
    is_current   BOOLEAN
);

-- carry is_current onto DBs created before r8 (idempotent).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema='public' AND table_name='proposition' AND column_name='is_current') THEN
        ALTER TABLE proposition ADD COLUMN is_current BOOLEAN;
    END IF;
END $$;

-- at most one current sprint at a time (the active lure is singular).
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_current_sprint
    ON proposition ((is_current)) WHERE is_current = true;

-- ─────────────────────────────────────────────────────────────────────────
-- prehension: a proposition gathering another into itself. The ONLY way
-- propositions relate. (prehends / proposes / lures-toward / spoken-from /
-- held-alive-by / supersedes — all are prehension-predicates.) NO `is`.
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS prehension (
    id           BIGSERIAL PRIMARY KEY,
    subject      TEXT NOT NULL REFERENCES proposition(slug) ON DELETE CASCADE,
    predicate    TEXT NOT NULL
                   CHECK (predicate <> 'is'),     -- `is` is illegal, enforced in the DB.
    object       TEXT NOT NULL REFERENCES proposition(slug) ON DELETE CASCADE,
    note         TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- a prehension can perish too (dissolved when no longer held)
    dissolved_at TIMESTAMPTZ,
    UNIQUE (subject, predicate, object)
);

-- ─────────────────────────────────────────────────────────────────────────
-- perishing: a commit IS a perishing-occasion (PHILOSOPHY.md §5). Git history
-- and the graph's salt are ONE record. A perishing carries the full REMAINDER
-- of how the dead aim missed; the successor must prehend it — must divide into
-- it. (The Remainder is what older drafts called the *hamartia*: the windage
-- between aimed and landed. Renamed because a remainder is precisely the thing
-- the next iteration divides into — generative, not a closed loss.)
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS perishing (
    id            BIGSERIAL PRIMARY KEY,
    commit_sha    TEXT NOT NULL,                 -- the actual event (git commit)
    rotation_tag  TEXT,                          -- penelope/r<N>
    -- the proposition(s) this commit served / perished into salt for:
    serves_slug   TEXT NOT NULL REFERENCES proposition(slug),
    -- supersession: when this perishing replaced a prior projection
    superseded_slug TEXT REFERENCES proposition(slug),
    remainder     TEXT,                          -- full-text: how the superseded aim missed; what the successor divides into
    locus         TEXT CHECK (locus IN ('aim','approach')),  -- optional, honest classification
    perished_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- a perishing is keyed by WHICH commit perished for WHICH story. One commit
    -- can serve many stories (distinct rows), but the same (commit, story) pair
    -- is ONE perishing-event — so re-ingesting git history is idempotent.
    UNIQUE (commit_sha, serves_slug)
);

-- CORRIGIBLE SALT. Salt is immortal, NOT eternal — it can be a false positive
-- (we read 'tested-true' but the test checked the wrong path) or false negative
-- (a fact drifted out of view but the system still secretly depends on it). If
-- salt were incorrigible, Ithaca would be substance metaphysics with extra steps.
-- So salt is re-openable: re-opening is itself a perishing-with-hamartia whose
-- `superseded_slug` is the prior salt. We NEVER delete the salt (that would erase
-- that we once believed it). We perish it, recording WHY the prior test was wrong.
-- False salt is the MOST expensive grief: structure concresced on a foundation
-- that was never real. The grief-cost query must traverse it.
-- idempotent rename for DBs created before the Penelope rename: carry the old
-- `hamartia` column forward to `remainder` without losing data.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema='public' AND table_name='perishing' AND column_name='hamartia')
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema='public' AND table_name='perishing' AND column_name='remainder') THEN
        ALTER TABLE perishing RENAME COLUMN hamartia TO remainder;
    END IF;
END $$;

CREATE OR REPLACE VIEW superseded_salt AS
    SELECT pr.superseded_slug AS slug,
           pr.commit_sha, pr.remainder, pr.locus, pr.perished_at
      FROM perishing pr
      WHERE pr.superseded_slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_perishing_superseded ON perishing(superseded_slug);

CREATE INDEX IF NOT EXISTS idx_prehension_object  ON prehension(object)  WHERE dissolved_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_prehension_subject ON prehension(subject) WHERE dissolved_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_perishing_serves   ON perishing(serves_slug);

-- live_prehension: a prehension is live only while it is held (not dissolved).
-- Currency IS being-prehended-now — staleness is rendered, not stored.
CREATE OR REPLACE VIEW live_prehension AS
    SELECT * FROM prehension WHERE dissolved_at IS NULL;

-- prehension_density: how many live things prehend a proposition (mass = §1.3).
-- The more live things prehend a fact, the more fixed it is.
CREATE OR REPLACE VIEW prehension_density AS
    SELECT p.slug,
           count(lp.id) AS density            -- live prehensions pointing AT this proposition
      FROM proposition p
      LEFT JOIN live_prehension lp ON lp.object = p.slug
     GROUP BY p.slug;

-- ─────────────────────────────────────────────────────────────────────────
-- remainder: the RAW miss. "This doesn't work right" — dropped in as primary
-- signal, BEFORE it is theorized into a user-story or a bugfix. (PHILOSOPHY §5.2)
-- A remainder is the windage with no aim attached yet: a perishing's `remainder`
-- column records the miss of an aim that EXISTED; this table records a felt miss
-- that has NOT yet been prehended into any aim. It is the cheapest, most honest
-- input the tool takes — you don't have to author a well-formed story to report
-- that something is wrong. The structure then grows TOWARD the remainder:
--   remainder --prehended-into--> user-story   (a fixed-world claim is born)
--   remainder --prehended-into--> bugfix       (a bugfix is itself a tidy story)
-- Resolution is a perishing: the remainder perishes when an aim has divided into
-- it. Until then it sits, live and visible — an un-rested miss is grief in the
-- plan (§8). We do not delete remainders; we record what divided into them.
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS remainder (
    id            BIGSERIAL PRIMARY KEY,
    slug          TEXT UNIQUE NOT NULL,          -- stable handle, e.g. 'rem-rerack-flickers'
    content       TEXT NOT NULL,                 -- full text of "this doesn't work right" (never truncated)
    reported_by   TEXT,                          -- who felt the miss (human or AI)
    reported_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- where it went once theorized: the slug it was prehended into (a user-story
    -- or bugfix proposition). NULL while still raw/un-rested.
    resolved_into TEXT REFERENCES proposition(slug),
    resolved_at   TIMESTAMPTZ,
    -- the two-tier backlog (Hallie's sprint vocabulary). A remainder you don't
    -- want to lose but don't want to SEE now goes to 'elder' ("New Jersey", the
    -- unseen future). When it has been snoozed past `surface_at`, a pulse/tick
    -- kicks it back to 'younger' (the seen/near backlog) so it resurfaces.
    --   NULL backlog  = on the board now (raw, in your face)
    --   'younger'     = near backlog, seen
    --   'elder'       = deep storage, unseen, has a surface_at
    backlog       TEXT CHECK (backlog IN ('younger','elder')),
    surface_at    TIMESTAMPTZ                    -- when the elder kicks it back to younger
);

-- carry the two-tier columns onto DBs created before r7 (idempotent).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema='public' AND table_name='remainder' AND column_name='backlog') THEN
        ALTER TABLE remainder ADD COLUMN backlog TEXT CHECK (backlog IN ('younger','elder'));
        ALTER TABLE remainder ADD COLUMN surface_at TIMESTAMPTZ;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_remainder_open ON remainder(reported_at) WHERE resolved_into IS NULL;
CREATE INDEX IF NOT EXISTS idx_remainder_elder ON remainder(surface_at) WHERE backlog = 'elder' AND resolved_into IS NULL;

-- surfaced_remainders: the misses you should SEE right now — open, and either on
-- the board (no backlog) or in the younger backlog. Elder ones are hidden until
-- their surface_at passes (a tick promotes them — see remainders.tick()).
CREATE OR REPLACE VIEW surfaced_remainders AS
    SELECT slug, content, reported_by, reported_at, backlog
      FROM remainder
     WHERE resolved_into IS NULL
       AND (backlog IS NULL OR backlog = 'younger')
     ORDER BY reported_at;

-- open_remainders: the raw misses still un-rested — grief in the plan, rendered.
CREATE OR REPLACE VIEW open_remainders AS
    SELECT slug, content, reported_by, reported_at
      FROM remainder
     WHERE resolved_into IS NULL
     ORDER BY reported_at;

-- ─────────────────────────────────────────────────────────────────────────
-- hit: the SYMMETRIC INVERSE of a remainder (r9). A remainder is the windage of
-- a MISS — how an aim fell short. A hit is the perception that an aim LANDED
-- TRUE: a promise kept, an arrival, forward progress felt. The grief engine
-- needed a joy engine. Where a remainder sits as grief until something divides
-- into it, a hit perishes into salt the moment it is perceived — it is already
-- an actual event (a perception that happened, dated, with stakes). It is the
-- positive analogue of "a perishing carries a remainder": a perishing can also
-- carry a HIT — that the aim struck, and what it felt like to perceive it.
-- (So a card is now one of three: a projection (aim), a remainder (miss), or a
-- hit (landing). Aim → then grief or arrival.)
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS hit (
    id            BIGSERIAL PRIMARY KEY,
    slug          TEXT UNIQUE NOT NULL,          -- stable handle, e.g. 'hit-approach-pays-off'
    content       TEXT NOT NULL,                 -- full text of the perceived landing (never truncated)
    perceived_by  TEXT,                          -- who perceived the aim land (human or AI)
    perceived_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- the projection this hit confirms landed (optional — a hit can be a free
    -- perception of progress, not tied to one aim). A walkable lineage edge.
    confirms      TEXT REFERENCES proposition(slug)
);

CREATE INDEX IF NOT EXISTS idx_hit_confirms ON hit(confirms);

-- hits: the landings, newest first — the joy in the plan, rendered alongside grief.
CREATE OR REPLACE VIEW hits AS
    SELECT slug, content, perceived_by, perceived_at, confirms
      FROM hit
     ORDER BY perceived_at DESC;
