-- ─────────────────────────────────────────────────────────────────────────
-- THE MIGRATION (story 5a of sprint-the-merge-concrescence): project the LIVE
-- public plan into the spike's one-table prehension grammar — ADDITIVELY. Public
-- is untouched and stays the served truth; this fills spike.occasion / spike.prehension
-- from public so we can PROVE the live plan reads correctly through the new grammar
-- BEFORE any cutover (the substance-thinker's 5a/5b split; the after-panel's
-- SUPERSEDES-not-DELETE — grow the new beside the old, no dark period).
--
-- THE STRANGLER MOVE (not a 1:1 port — the fig grows toward the LIGHT):
--   • proposition, remainder, AND hit ALL become ONE occasion. The FK wall that
--     split them in public is GONE — that is the whole point. A miss and a landing
--     are occasions, same as a story.
--   • the modal columns (proposition.kind, proposition.phase, remainder.resolved_into-
--     as-state) are NOT carried as columns. They are READ at the prehension now. We
--     drop them on the way in — reproducing what the new ontology MEANS, not what the
--     old schema stored (rem-strangler-fig-trap-hallie-6).
--   • public.prehension edges carry over as spike.prehension (subject/predicate/object).
--   • remainder→hit confirmation (hit.confirms) becomes a 'lands-on' prehension — the
--     Hit-on-a-miss the old grammar could not say, now sayable as an edge.
--   • remainder.resolved_into becomes a 'divides-into' prehension (the miss divided into
--     its successor) — read, not a stored column.
--
-- Idempotent: ON CONFLICT (slug) DO NOTHING for occasions; edges are de-duped by a
-- NOT EXISTS guard. Re-runnable. Public is never written.
-- ─────────────────────────────────────────────────────────────────────────
SET search_path TO spike;

-- ── 1. every proposition becomes an occasion (kind/phase DROPPED — read, not stored) ──
INSERT INTO spike.occasion (slug, content)
SELECT p.slug, p.content FROM public.proposition p
ON CONFLICT (slug) DO NOTHING;

-- ── 2. every remainder becomes an occasion — the FK wall is gone, a miss is an occasion ──
INSERT INTO spike.occasion (slug, content)
SELECT r.slug, r.content FROM public.remainder r
ON CONFLICT (slug) DO NOTHING;

-- ── 3. every hit becomes an occasion — a landing is an actual occasion too ──
INSERT INTO spike.occasion (slug, content)
SELECT h.slug, h.content FROM public.hit h
ON CONFLICT (slug) DO NOTHING;

-- ── 4. every public prehension carries over (subject --predicate--> object) ──
-- Only where BOTH ends now exist as occasions (they should, after 1-3), so no dangling.
INSERT INTO spike.prehension (subject, predicate, object, line, prehended_at, dissolved_at)
SELECT pr.subject, pr.predicate, pr.object, NULL, COALESCE(pr.created_at, now()), pr.dissolved_at
  FROM public.prehension pr
 WHERE EXISTS (SELECT 1 FROM spike.occasion o WHERE o.slug = pr.subject)
   AND EXISTS (SELECT 1 FROM spike.occasion o WHERE o.slug = pr.object)
   AND NOT EXISTS (
       SELECT 1 FROM spike.prehension sp
        WHERE sp.subject = pr.subject AND sp.predicate = pr.predicate AND sp.object = pr.object
   );

-- ── 5. hit.confirms becomes a 'lands-on' prehension (Hit-on-a-miss, now sayable) ──
-- The hit lands on whatever it confirmed — INCLUDING a remainder. In public this was
-- impossible (hit.confirms FK -> proposition only). Here it is just an edge.
INSERT INTO spike.prehension (subject, predicate, object, line, prehended_at)
SELECT h.slug, 'lands-on', h.confirms, h.perceived_by, COALESCE(h.perceived_at, now())
  FROM public.hit h
 WHERE h.confirms IS NOT NULL
   AND EXISTS (SELECT 1 FROM spike.occasion o WHERE o.slug = h.slug)
   AND EXISTS (SELECT 1 FROM spike.occasion o WHERE o.slug = h.confirms)
   AND NOT EXISTS (
       SELECT 1 FROM spike.prehension sp
        WHERE sp.subject = h.slug AND sp.predicate = 'lands-on' AND sp.object = h.confirms
   );

-- ── 6. remainder.resolved_into becomes a 'divides-into' prehension (read, not column) ──
-- The rested miss divided into its successor. In public this was a stored FK column;
-- here it is the edge that, read live, makes the miss read as rested.
INSERT INTO spike.prehension (subject, predicate, object, line, prehended_at)
SELECT r.resolved_into, 'divides-into', r.slug, r.reported_by, COALESCE(r.resolved_at, now())
  FROM public.remainder r
 WHERE r.resolved_into IS NOT NULL
   AND EXISTS (SELECT 1 FROM spike.occasion o WHERE o.slug = r.resolved_into)
   AND EXISTS (SELECT 1 FROM spike.occasion o WHERE o.slug = r.slug)
   AND NOT EXISTS (
       SELECT 1 FROM spike.prehension sp
        WHERE sp.subject = r.resolved_into AND sp.predicate = 'divides-into' AND sp.object = r.slug
   );

-- ── report what migrated (read-only counts) ──
DO $$
DECLARE n_occ BIGINT; n_pre BIGINT;
BEGIN
  SELECT count(*) INTO n_occ FROM spike.occasion;
  SELECT count(*) INTO n_pre FROM spike.prehension WHERE dissolved_at IS NULL;
  RAISE NOTICE 'MIGRATION 5a: spike now holds % occasions, % live prehensions (public untouched).', n_occ, n_pre;
END $$;
