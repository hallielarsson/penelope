-- Ithaca schema. The data model IS the ontology (see PHILOSOPHY.md).
-- There are only PROPOSITIONS, held with inertia, alive while prehended, mortal.
-- No `is`. No substance. The only fixity is a horizon (the Sublime) and salt.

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
                   CHECK (kind IN ('sublime','prefigurement','user-frame','user-story',
                                   'version','artifact','proposition')),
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
    locked_why   TEXT
);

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
-- and the graph's salt are ONE record. A perishing carries the full hamartia
-- of how the dead aim missed; the successor must prehend it.
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS perishing (
    id            BIGSERIAL PRIMARY KEY,
    commit_sha    TEXT NOT NULL,                 -- the actual event (git commit)
    rotation_tag  TEXT,                          -- ithaca/r<N>
    -- the proposition(s) this commit served / perished into salt for:
    serves_slug   TEXT NOT NULL REFERENCES proposition(slug),
    -- supersession: when this perishing replaced a prior prefigurement
    superseded_slug TEXT REFERENCES proposition(slug),
    hamartia      TEXT,                          -- full-text: how the superseded aim missed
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
CREATE OR REPLACE VIEW superseded_salt AS
    SELECT pr.superseded_slug AS slug,
           pr.commit_sha, pr.hamartia, pr.locus, pr.perished_at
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
