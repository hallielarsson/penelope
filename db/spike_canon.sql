-- ─────────────────────────────────────────────────────────────────────────
-- SPIKE BECOMES CANON — the keystone (Hallie, 2026-06-09: "make the spike the main;
-- leaving two schemas dupes work and accrues hamartia DRAG"; "There Is No Public Yet").
--
-- The whole cutover in ONE move, not 18 endpoint rewrites. The engines (focus/sprints/
-- inertia/rerack/remainders/hits) query UNQUALIFIED names (FROM proposition, FROM
-- live_prehension, ...). So we present those names as COMPUTED VIEWS over the one-table
-- occasion grammar, then flip the connection's search_path to `spike, public`. Every
-- engine query resolves against spike's computed projection of the grammar — kind/phase/
-- density/role read AT THE PREHENSION, never stored (§7). public is no longer canon; it is
-- the superseded predecessor (kept, backed up, not dropped — supersedes-not-delete §5).
--
-- This is NOT death-mask: the views COMPUTE the legacy shape from the grammar every read
-- (read-at-prehension), they don't freeze stored columns. The legacy `kind`/`phase`/
-- `confidence` columns are GONE — derived here from slug-shape + edge-structure, the same
-- move service._derive_kind and spike.phase_at make.
--
-- Idempotent (CREATE OR REPLACE). Run as owner hlarsson. public is never written.
-- ─────────────────────────────────────────────────────────────────────────
SET search_path TO spike;

-- ── live_prehension: the un-dissolved edges (same name the engines walk) ──
CREATE OR REPLACE VIEW spike.live_prehension AS
    SELECT id, subject, predicate, object, note, line,
           prehended_at AS created_at, dissolved_at
      FROM spike.prehension
     WHERE dissolved_at IS NULL;

-- ── proposition: every occasion, with the legacy modal columns COMPUTED ──
-- kind: slug-shape + role (service._derive_kind, transcribed in SQL).
-- phase: spike.phase_at (density → volatile/fluid/salt, locked if a locks-edge points at it).
-- confidence: not a stored opinion any more — read as a monotone of density (more leaned-on
--   = higher held-strength), bounded [0.5,0.99]; the engines only use it as an inertia term.
-- locked_*: read from a 'locks' prehension (fixity by fiat, §8) if present.
-- is_current: the current-sprint slot is public-only machinery not yet grown in-grammar;
--   read NULL here (the sprint engine's current() reads it from public via the bridge).
CREATE OR REPLACE VIEW spike.proposition AS
    SELECT
        o.id,
        o.slug,
        o.content,
        -- the authored SHORT name (the glance), beside content (the LONG body). NULL →
        -- the reader derives a clip; an authored value is the occasion's own face.
        o.short_name,
        CASE
            WHEN o.slug = 'event-horizon' THEN 'event-horizon'
            WHEN o.slug LIKE 'sublime%' THEN 'sublime'
            WHEN o.slug LIKE 'story%' THEN 'user-story'
            WHEN o.slug LIKE 'sprint%' THEN 'sprint'
            WHEN o.slug LIKE 'version%' OR o.slug LIKE 'projection%' OR o.slug LIKE 'proj%' THEN 'version'
            WHEN o.slug LIKE 'art%' THEN 'artifact'
            WHEN o.slug LIKE 'bugfix%' THEN 'bugfix'
            WHEN o.slug LIKE 'frame%' THEN 'user-frame'
            WHEN o.slug LIKE 'dread%' THEN 'dread'
            WHEN o.slug LIKE 'rem%' OR o.slug LIKE 'nv%' OR o.slug LIKE 'ct%' OR o.slug LIKE 'obs%' THEN 'remainder'
            WHEN o.slug LIKE 'hit%' THEN 'hit'
            ELSE 'proposition'
        END AS kind,
        spike.phase_at(o.slug) AS phase,
        LEAST(0.99, 0.5 + 0.05 * (SELECT count(*) FROM spike.live_prehension lp WHERE lp.object = o.slug))::real AS confidence,
        o.became_at AS created_at,
        o.became_at AS updated_at,
        (SELECT lk.subject FROM spike.live_prehension lk WHERE lk.object = o.slug AND lk.predicate = 'locks' LIMIT 1) AS locked_by,
        (SELECT lk.created_at FROM spike.live_prehension lk WHERE lk.object = o.slug AND lk.predicate = 'locks' LIMIT 1) AS locked_at,
        (SELECT lk.note FROM spike.live_prehension lk WHERE lk.object = o.slug AND lk.predicate = 'locks' LIMIT 1) AS locked_why,
        NULL::boolean AS is_current
      FROM spike.occasion o;

-- ── prehension_density: how many live prehensions point AT each occasion (the mass) ──
CREATE OR REPLACE VIEW spike.prehension_density AS
    SELECT p.slug, count(lp.id) AS density
      FROM spike.proposition p
      LEFT JOIN spike.live_prehension lp ON lp.object = p.slug
     GROUP BY p.slug;

-- ── remainder: misses, read native. An occasion reads as a remainder if a frame felt-miss
-- it (reads_as_open_miss); resolved_into = the divides-into target if any (read, not stored).
-- backlog/surface_at = public-only New-Jersey machinery, NULL here (bridge reads public). ──
CREATE OR REPLACE VIEW spike.remainder AS
    SELECT
        o.id,
        o.slug,
        o.content,
        o.short_name,
        o.became_by AS reported_by,
        o.became_at AS reported_at,
        -- the miss is the OBJECT of a divides-into edge (story --divides-into--> rem);
        -- resolved_into = the subject (the successor that gathered it). rests it, read live.
        (SELECT di.subject FROM spike.live_prehension di WHERE di.object = o.slug AND di.predicate = 'divides-into' LIMIT 1) AS resolved_into,
        (SELECT di.created_at FROM spike.live_prehension di WHERE di.object = o.slug AND di.predicate = 'divides-into' LIMIT 1) AS resolved_at,
        NULL::text AS backlog,
        NULL::timestamptz AS surface_at
      FROM spike.occasion o
     WHERE o.slug LIKE 'rem%' OR o.slug LIKE 'nv%' OR o.slug LIKE 'ct%' OR o.slug LIKE 'obs%';

-- ── hit: a landing occasion, with what it lands-on as `confirms` (read from the edge) ──
CREATE OR REPLACE VIEW spike.hit AS
    SELECT
        o.id,
        o.slug,
        o.content,
        o.short_name,
        o.became_by AS perceived_by,
        o.became_at AS perceived_at,
        (SELECT lo.object FROM spike.live_prehension lo WHERE lo.subject = o.slug AND lo.predicate = 'lands-on' LIMIT 1) AS confirms
      FROM spike.occasion o
     WHERE o.slug LIKE 'hit%';

-- ── perishing: the supersession record. In the grammar, P' --supersedes--> P is an edge,
-- and the hamartia rides the transition. Read the legacy shape from supersedes-edges;
-- commit_sha/rotation_tag are git-linkage not yet grown in-grammar (NULL via bridge). ──
CREATE OR REPLACE VIEW spike.perishing AS
    SELECT
        lp.id,
        NULL::text AS commit_sha,
        NULL::text AS rotation_tag,
        lp.subject AS serves_slug,
        lp.object  AS superseded_slug,
        lp.note    AS remainder,
        NULL::text AS locus,
        lp.created_at AS perished_at
      FROM spike.live_prehension lp
     WHERE lp.predicate = 'supersedes';

-- ── open_remainders / surfaced_remainders: the grief inbox, native ──
CREATE OR REPLACE VIEW spike.open_remainders AS
    SELECT slug, content, reported_by, reported_at
      FROM spike.remainder
     WHERE resolved_into IS NULL
     ORDER BY reported_at;

CREATE OR REPLACE VIEW spike.surfaced_remainders AS
    SELECT slug, content, reported_by, reported_at, backlog
      FROM spike.remainder
     WHERE resolved_into IS NULL AND (backlog IS NULL OR backlog = 'younger')
     ORDER BY reported_at;

CREATE OR REPLACE VIEW spike.superseded_salt AS
    SELECT superseded_slug AS slug, commit_sha, remainder, locus, perished_at
      FROM spike.perishing
     WHERE superseded_slug IS NOT NULL;

-- let the app role read them all (read as penelope; spike writes go through SECURITY DEFINER)
GRANT USAGE ON SCHEMA spike TO penelope;
GRANT SELECT ON ALL TABLES IN SCHEMA spike TO penelope;
