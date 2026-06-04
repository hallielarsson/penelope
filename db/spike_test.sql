-- ─────────────────────────────────────────────────────────────────────────
-- THE FIG-MUST-LIVE ACCEPTANCE TEST (rem-the-fig-must-live-hallie).
-- Runs entirely in schema `spike`. Proves the new grammar can SAY three
-- sentences the old tree (db/schema.sql) structurally COULD NOT. Each assertion
-- RAISES EXCEPTION on failure, so a clean run = PASS.
--
-- The death-mask refutation is built in: for each forbidden sentence we also
-- state, in a comment, the exact public-schema constraint that would have
-- rejected it — so a passing run is proof of TRANSCENDENCE, not relocation.
-- ─────────────────────────────────────────────────────────────────────────
SET search_path TO spike;

-- Clean slate for the test (idempotent re-run).
TRUNCATE prehension, occasion RESTART IDENTITY CASCADE;

-- ── The cast. Occasions: a story, a raw miss, a landing, and the REPORTERS
-- (user-frames). In the OLD grammar the first three would live in THREE
-- DIFFERENT TABLES (proposition, remainder, hit) that cannot reference each
-- other; here they are all just occasions. The reporters are occasions too (a
-- user-frame is the seat one speaks FROM — itself a perished actuality).
INSERT INTO occasion (slug, content, became_by) VALUES
  ('story-rerack-feels-jittery',
   'The rerack animation should feel like settling, not snapping.', 'hallie'),
  ('rem-rerack-flickers',
   'The rerack flickers on load — cards jump before they settle. This doesn''t feel right.', 'hallie'),
  ('hit-rerack-settles',
   'Watched the rerack settle smoothly after the easing change. It lands. Joy.', 'claude'),
  ('frame-hallie', 'The seat Hallie reads and speaks from.', 'hallie'),
  ('frame-claude', 'The seat Claude reads and speaks from.', 'claude');

-- ═════════════════════════════════════════════════════════════════════════
-- SENTENCE 1: a prehension points AT a remainder.
-- OLD GRAMMAR FORBIDS IT: prehension.object REFERENCES proposition(slug), and a
-- remainder lives in table `remainder`, not `proposition`. The FK would reject
-- 'rem-rerack-flickers' as an object outright. A story could only CONSUME a
-- remainder via remainder.resolved_into — never PREHEND it as a live object.
-- HERE: the story prehends the miss directly. One node table, no wall.
INSERT INTO prehension (subject, predicate, object, line, note) VALUES
  ('story-rerack-feels-jittery', 'prehends', 'rem-rerack-flickers', 'hallie',
   'the aim gathers the felt miss into itself — the miss is a live object, not a consumed row');

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM spike.live_prehension
     WHERE subject='story-rerack-feels-jittery'
       AND predicate='prehends'
       AND object='rem-rerack-flickers'
  ) THEN RAISE EXCEPTION 'SENTENCE 1 FAILED: story cannot prehend the remainder'; END IF;
  RAISE NOTICE 'SENTENCE 1 PASS: a prehension points AT a remainder (FK wall gone).';
END $$;

-- ═════════════════════════════════════════════════════════════════════════
-- SENTENCE 2: a Hit LANDS ON that remainder (Hit-on-a-miss).
-- OLD GRAMMAR FORBIDS IT: hit.confirms REFERENCES proposition(slug). A hit could
-- only confirm a proposition — never land on a remainder. "We hit the thing we
-- were missing" was structurally unsayable. The symmetry (a perishing can carry
-- a hit OR a remainder) was broken at the FK level.
-- HERE: the hit lands-on the very miss it resolves. The aim ALSO divides-into the
-- miss — which is what flips the miss from open to rested (read, not stored).
INSERT INTO prehension (subject, predicate, object, line, note) VALUES
  ('hit-rerack-settles', 'lands-on', 'rem-rerack-flickers', 'claude',
   'the landing strikes exactly the miss — Hit-on-a-miss, impossible in public'),
  ('story-rerack-feels-jittery', 'divides-into', 'rem-rerack-flickers', 'claude',
   'the aim has now divided into the miss — so the miss reads as rested, not open');
-- The birthmark: a RELATIONAL felt-miss edge FROM the reporter (frame-hallie) TO
-- the occasion. NOT a self-loop (that was the death mask, rem-miss-claude-6-4-
-- partial — kind='remainder' relocated onto the node). Miss-ness is read from
-- this edge from ANOTHER occasion, never stamped on the node. The schema's
-- no_self_felt_miss CHECK forbids the degenerate self-version outright.
INSERT INTO prehension (subject, predicate, object, line, note) VALUES
  ('frame-hallie', 'felt-miss', 'rem-rerack-flickers', 'hallie',
   'hallie''s frame felt this as a miss — a real edge from the reporter, not a self-stamp');

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM spike.live_prehension
     WHERE subject='hit-rerack-settles' AND predicate='lands-on' AND object='rem-rerack-flickers'
  ) THEN RAISE EXCEPTION 'SENTENCE 2 FAILED: hit cannot land on the remainder'; END IF;
  RAISE NOTICE 'SENTENCE 2 PASS: a Hit LANDS ON a remainder (Hit-on-a-miss).';
END $$;

-- ═════════════════════════════════════════════════════════════════════════
-- SENTENCE 3: phase is READ AT THE PREHENSION (per observer), not stored.
-- OLD GRAMMAR: proposition.phase is a stored column ("we still allow storing a
-- hint"). Modality lives on the node. Two observers CANNOT read two phases for
-- one node, because the node carries one phase value.
-- HERE we prove it HONESTLY (fixing rem-miss-claude-6-4-hollow, where the old
-- test only contrasted a populated line against an EMPTY one — any garbage
-- string reproduced the floor). Now we give TWO GENUINELY POPULATED lines at
-- DIFFERENT live densities, both holding the SAME occasion, and show they fall
-- in DIFFERENT bands:
--   hallie's line holds it 5x  -> density 5 -> 'salt'
--   claude's line holds it 2x  -> density 2 -> 'fluid'
-- Same node, same instant, two real observers, two real phases. THAT is
-- frame-relativity, not an empty-line artifact.
INSERT INTO occasion (slug, content) VALUES
  ('h1','h1'),('h2','h2'),('h3','h3'),('h4','h4'),('h5','h5'),
  ('c1','c1'),('c2','c2');
INSERT INTO prehension (subject, predicate, object, line) VALUES
  -- five live holds on hallie's line
  ('h1','held-alive-by','rem-rerack-flickers','hallie'),
  ('h2','held-alive-by','rem-rerack-flickers','hallie'),
  ('h3','held-alive-by','rem-rerack-flickers','hallie'),
  ('h4','held-alive-by','rem-rerack-flickers','hallie'),
  ('h5','held-alive-by','rem-rerack-flickers','hallie'),
  -- two live holds on claude's line
  ('c1','held-alive-by','rem-rerack-flickers','claude'),
  ('c2','held-alive-by','rem-rerack-flickers','claude');

DO $$
DECLARE
  ph_hallie TEXT := spike.phase_at('rem-rerack-flickers', 'hallie');
  ph_claude TEXT := spike.phase_at('rem-rerack-flickers', 'claude');
BEGIN
  RAISE NOTICE 'phase_at(rem, hallie)=%   phase_at(rem, claude)=%  (two POPULATED lines)', ph_hallie, ph_claude;
  -- both lines are non-empty; they must still read DIFFERENT bands by density.
  IF ph_hallie = ph_claude THEN
    RAISE EXCEPTION 'SENTENCE 3 FAILED: two populated observer lines read the same phase (not frame-relative)';
  END IF;
  IF ph_hallie <> 'salt' OR ph_claude <> 'fluid' THEN
    RAISE EXCEPTION 'SENTENCE 3 FAILED: expected salt(hallie)/fluid(claude), got %/%', ph_hallie, ph_claude;
  END IF;
  RAISE NOTICE 'SENTENCE 3 PASS: SAME node reads salt to hallie, fluid to claude — phase is read per-frame, not stored.';
END $$;

-- ═════════════════════════════════════════════════════════════════════════
-- THE LIVING DEMONSTRATION: the same occasion's modality MOVES as the graph
-- moves, with NO write to the node. Before the aim divided in, the miss read as
-- OPEN; after, it reads as RESTED. The node row never changed.
DO $$
DECLARE open_now BOOLEAN;
BEGIN
  -- it should currently read as RESTED (divides-into edge is live)
  open_now := spike.reads_as_open_miss('rem-rerack-flickers');
  RAISE NOTICE 'reads_as_open_miss(rem) WITH the aim divided in = %  (expect false/rested)', open_now;
  IF open_now THEN RAISE EXCEPTION 'expected rested while aim divides-into is live'; END IF;

  -- dissolve the aim's division (the aim withdraws) -> the SAME node reads OPEN again
  UPDATE spike.prehension SET dissolved_at = now()
   WHERE subject='story-rerack-feels-jittery' AND predicate='divides-into' AND object='rem-rerack-flickers';
  open_now := spike.reads_as_open_miss('rem-rerack-flickers');
  RAISE NOTICE 'reads_as_open_miss(rem) AFTER the aim withdraws    = %  (expect true/open again)', open_now;
  IF NOT open_now THEN RAISE EXCEPTION 'expected open again after the aim withdrew'; END IF;

  RAISE NOTICE 'LIVING: miss flipped rested<->open with ZERO writes to the node. Modality is read.';
  -- restore for the yield read below
  UPDATE spike.prehension SET dissolved_at = NULL
   WHERE subject='story-rerack-feels-jittery' AND predicate='divides-into' AND object='rem-rerack-flickers';
END $$;

-- The yield LENS (management view), computed at read time:
SELECT 'yield(rem-rerack-flickers)' AS lens, spike.yield_at('rem-rerack-flickers') AS score;
-- The frame reconstructed from the edges (the society of each prehension):
SELECT prehender, mode, prehended, observer_line FROM spike.frame WHERE live ORDER BY prehension_id;

DO $$ BEGIN
  RAISE NOTICE '════════════════════════════════════════════════════════════';
  RAISE NOTICE 'THE FIG LIVES. All three forbidden sentences were spoken.';
  RAISE NOTICE 'Not a death mask: each was rejected by a named FK/column in public.';
  RAISE NOTICE '════════════════════════════════════════════════════════════';
END $$;

-- ── PROJECTION ACCEPTANCE (moved here from spike_projection.sql — this file owns
-- the fixtures; rem-miss-claude-6-4-strangler-3). Requires spike_projection.sql
-- loaded first (for spike.board_card). Asserts the read-projection composes from
-- the resolvers, is frame-relative, and computes yield — ZERO stored modality. ──
DO $$
DECLARE ph_h TEXT; ph_c TEXT; ph_n TEXT; y NUMERIC; r TEXT;
BEGIN
  SELECT phase, yield_score, role INTO ph_h, y, r FROM spike.board_card('hallie')   WHERE slug='rem-rerack-flickers';
  SELECT phase                    INTO ph_c        FROM spike.board_card('claude')   WHERE slug='rem-rerack-flickers';
  SELECT phase                    INTO ph_n        FROM spike.board_card('newcomer') WHERE slug='rem-rerack-flickers';
  RAISE NOTICE 'board_card phase: hallie=%  claude=%  newcomer=%  | yield=%  role=%', ph_h, ph_c, ph_n, y, r;
  IF ph_h IS NULL THEN RAISE EXCEPTION 'PROJECTION FAILED: no board_card row (load spike_projection.sql before this test)'; END IF;
  IF ph_h = ph_c OR ph_c = ph_n THEN RAISE EXCEPTION 'PROJECTION FAILED: phase did not vary by observer frame (stored, not read)'; END IF;
  IF y IS NULL OR y <> 1 THEN RAISE EXCEPTION 'PROJECTION FAILED: yield computed wrong (expected 1, got %)', y; END IF;
  IF r <> 'landing' THEN RAISE EXCEPTION 'PROJECTION FAILED: role read wrong (expected landing, got %)', r; END IF;
  RAISE NOTICE 'PROJECTION PASS: board_card composes from resolvers, frame-relative, ZERO stored modality.';
END $$;

-- ── NODE-VARIANCE ACCEPTANCE (rem-hit-claude-r41-strangler-tick-3): the prior
-- fixture was a single-hub STAR — observer-variance was proven on ONE node, but
-- node-variance (two nodes reading DIFFERENTLY in the SAME frame) was not. Build a
-- SECOND hub that is an OPEN, UNMETABOLIZED MISS (felt-miss lands on it, NO lands-on,
-- NO divides-into) and assert it reads OPPOSITE the landing hub on every modal axis,
-- read from edges alone. Uses spike.prehend() — the write-path — to lay the edges,
-- proving the grammar is reachable from the served role, not just superuser DDL. ──
DO $$
DECLARE r1 TEXT; o1 BOOLEAN; y1 NUMERIC; r2 TEXT; o2 BOOLEAN; y2 NUMERIC;
BEGIN
  -- the second hub + its three miss-feelers (occasions; the test owns its fixtures)
  INSERT INTO spike.occasion (slug, content) VALUES
    ('nv-open-miss', 'an open miss that has not been metabolized'),
    ('nv-feeler-a',  'one who feels the miss'),
    ('nv-feeler-b',  'another who feels it'),
    ('nv-feeler-c',  'a third')
  ON CONFLICT (slug) DO NOTHING;
  -- lay felt-miss edges via the WRITE-PATH (not raw INSERT) — open miss: no lands-on,
  -- no divides-into, so reads_as_open_miss must be TRUE and role must be 'miss'.
  PERFORM spike.prehend('nv-feeler-a','felt-miss','nv-open-miss','newcomer');
  PERFORM spike.prehend('nv-feeler-b','felt-miss','nv-open-miss','hallie');
  PERFORM spike.prehend('nv-feeler-c','felt-miss','nv-open-miss','claude');

  SELECT role, reads_open, yield_score INTO r1, o1, y1 FROM spike.board_card('claude') WHERE slug='rem-rerack-flickers';
  SELECT role, reads_open, yield_score INTO r2, o2, y2 FROM spike.board_card('claude') WHERE slug='nv-open-miss';
  RAISE NOTICE 'NODE-VARIANCE (frame=claude): landing-hub reads %/open=%/yield=%  |  miss-hub reads %/open=%/yield=%',
               r1, o1, y1, r2, o2, y2;

  IF r1 <> 'landing'      THEN RAISE EXCEPTION 'NODE-VARIANCE FAILED: hub 1 role expected landing, got %', r1; END IF;
  IF r2 <> 'miss'         THEN RAISE EXCEPTION 'NODE-VARIANCE FAILED: hub 2 role expected miss, got %', r2; END IF;
  IF o1 IS NOT FALSE      THEN RAISE EXCEPTION 'NODE-VARIANCE FAILED: hub 1 should read closed (divides-into present)'; END IF;
  IF o2 IS NOT TRUE       THEN RAISE EXCEPTION 'NODE-VARIANCE FAILED: hub 2 should read OPEN (unmetabolized miss)'; END IF;
  IF NOT (y1 > y2)        THEN RAISE EXCEPTION 'NODE-VARIANCE FAILED: landing yield (%) should exceed open-miss yield (%)', y1, y2; END IF;

  RAISE NOTICE 'NODE-VARIANCE PASS: two hubs read OPPOSITE in the SAME frame (landing/closed/+yield vs miss/OPEN/-yield) — read from edges, ZERO stored modality.';
END $$;

-- ── CONTESTED-READING ACCEPTANCE (rem-contested-reading-panel-r41-tick4): the bug a
-- four-stakeholder panel (newcomer / Hallie / substance / process) converged on. A node
-- that is BOTH the object of a live `lands-on` (a Hit landed) AND a live open `felt-miss`
-- (still felt as a miss, no `divides-into`) USED TO read role='landing' (the CASE checked
-- lands-on first, masking the miss) and yield=0 (the +1 landing and −1 open-miss cancelled).
-- The contest — where the MAP says handled but the FELT TERRITORY still says miss — was
-- laundered into serene-neutral. That is the cardinal sin: a laundered miss can no longer
-- lure, and the Pathetic Governor dies at the source.
--
-- THE FIX, as READS (never stored): role reads 'contested' (checked BEFORE landing, so a
-- landing can never mask a live miss); board_card surfaces landings + open_misses as
-- SEPARATE components so the tension survives the arithmetic even when the net yield is 0.
-- This asserts a contested node reads HONESTLY — and that the OLD masking is gone. ──
DO $$
DECLARE r TEXT; y NUMERIC; ld BIGINT; om INTEGER; con BOOLEAN; ro BOOLEAN;
BEGIN
  -- the contested hub + a landing-source + a miss-feeler (test owns its fixtures)
  INSERT INTO spike.occasion (slug, content) VALUES
    ('ct-contested', 'a fix landed here, but it is STILL felt as a miss'),
    ('ct-lander',    'the occasion whose hit lands on the contested node'),
    ('ct-feeler',    'the frame that still feels the contested node as a miss')
  ON CONFLICT (slug) DO NOTHING;
  -- lay BOTH edge-kinds via the write-path: a landing AND an open felt-miss, with NO
  -- divides-into — so the miss stays OPEN while the landing is also live. The contest.
  PERFORM spike.prehend('ct-lander', 'lands-on',  'ct-contested', 'claude');
  PERFORM spike.prehend('ct-feeler', 'felt-miss', 'ct-contested', 'hallie');

  SELECT role, yield_score, landings, open_misses, contested, reads_open
    INTO r, y, ld, om, con, ro
    FROM spike.board_card('claude') WHERE slug='ct-contested';
  RAISE NOTICE 'CONTESTED hub reads: role=%  yield(net)=%  landings=%  open_misses=%  contested=%  reads_open=%',
               r, y, ld, om, con, ro;

  -- 1. the role must name the contest — the landing must NOT mask the live miss.
  IF r = 'landing'   THEN RAISE EXCEPTION 'CONTESTED FAILED: landing MASKED the open miss (the laundering bug is back)'; END IF;
  IF r <> 'contested' THEN RAISE EXCEPTION 'CONTESTED FAILED: role expected contested, got %', r; END IF;
  -- 2. the components must survive the arithmetic — both are 1, NOT cancelled away.
  IF ld <> 1         THEN RAISE EXCEPTION 'CONTESTED FAILED: landings component expected 1, got %', ld; END IF;
  IF om <> 1         THEN RAISE EXCEPTION 'CONTESTED FAILED: open_misses component expected 1, got %', om; END IF;
  -- 3. the contested flag is read from the coexistence of the two edge-kinds.
  IF con IS NOT TRUE THEN RAISE EXCEPTION 'CONTESTED FAILED: contested flag should be TRUE'; END IF;
  -- 4. the miss is STILL legible AS a miss — reads_open stays true (a landing does not
  --    silence an unmetabolized felt-miss; only a divides-into rests it).
  IF ro IS NOT TRUE  THEN RAISE EXCEPTION 'CONTESTED FAILED: the felt-miss must remain legible (reads_open true)'; END IF;
  -- 5. the NET yield is 0 here (1−1) — and THAT is exactly why the net alone is a lie:
  --    a quiet untouched node ALSO nets 0. Prove the components, not the sum, carry truth.
  IF y <> 0          THEN RAISE EXCEPTION 'CONTESTED setup wrong: expected net yield 0 (1 landing − 1 open miss), got %', y; END IF;

  RAISE NOTICE 'CONTESTED PASS: a node landed-on AND still-felt-as-miss reads role=contested with landings=1/open_misses=1 — the miss is NOT laundered out by arithmetic or by CASE precedence. The map/felt disagreement stays legible.';
END $$;
