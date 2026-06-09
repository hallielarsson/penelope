# Loop: finish the experiment, plan + DO the cutover, become Hallie's real planner

*Set 2026-06-09 by Hallie (gone to vote) + claude-opus-4-8. The live-demo-stays-green
constraint is LIFTED — the demo never happened, isn't happening. Unparks the cutover.
Read this AND the graph each tick; the graph is the plan, this is the standing aim.*

## The arc (an ordered lure — do them in order, each backed up + tagged + pushed)

**1. Finish the grief-cost experiment (the ceiling test).** Already underway:
`art-schema` ("Postgres schema enforces the ontology") grief-cost = 5.15, 15 deps —
and it's the *shaky* salt the r40 postmortem questioned. Run 2-3 more shaky salts for
contrast (and the sprint-heavy ones, to show the difference between a process-container
and a real assumption). Judge the real question: **would the number have helped BEFORE
paying the postmortem?** Write the verdict honestly — if the ceiling pays out, say so;
if it's asserted-not-demonstrated, say that. Record as a Penelope hit + a ROTATIONS entry.

**2. Plan the cutover IN the tool (dogfood).** The sprints already exist:
`sprint-thin-the-endpoints` then `sprint-the-swap`. Promote the work into stories through
the API (record→promote→plan), so the plan that records the cutover is a member of the
cutover. Read it back from `/board` and `/spike/board`; don't trust your head.

**3. Back up EVERYTHING before mutating.** `pg_dump` public AND spike to `db/backups/`,
separate verified steps, never behind `>/dev/null`. Verify row counts match live. The
backup is the permission.

**4. Re-migrate spike FRESH from public (critical — the drift step).** Public is the
source of truth: it has every dogfood write since the spike's 600-occasion snapshot. The
spike is STALE. Before flipping endpoints, re-run the migration (db/spike_migrate.sql,
adapted) so the cutover lands on CURRENT data, not the old snapshot. Verify the fig still
lives after re-migration (the 3 acceptance conditions). SUPERSEDES-not-delete — the old
spike data perishes into the fresh migration, it isn't erased.

**5. DO the cutover.** Point the ~18 endpoints at `service.py`, one at a time, each
verified (numeric/DOM assertions — headless-OK now, no live-demo to protect). Then flip
`SCHEMA` so the whole app reads the one-table grammar. `public` becomes read-only legacy —
NOT dropped (supersedes-not-delete, the recoverable audit trail). Confirm
`story-retire-public-reads-confirm-no`: public fully retired from call-sites, the fig lives.

**6. Ready it to be the REAL planner (the new telos, past the cutover).** Set up to import
Hallie's live Trello sprints into the occasion-grammar (a Trello card = an occasion; a list
= a sprint-lure; plan-edges for membership). Get it ready for her to plan/track group work
and show the team live data. Sketch the import; don't invent her board's shape — leave the
actual import for when she's back with the Trello data, but make the SHAPE ready.

## The discipline (unchanged, non-negotiable)

- **Backup before every graph mutation**, verified, separate step.
- **Commit AND push every change** to `penelope-r40-autonomous-build` (recoverable remote),
  honest messages, Co-Authored-By trailer. **Tag each rotation** `penelope/rNN` and push it.
- **Record build moves as hits, errors/findings as remainders** (`reported_by: claude`) —
  the miss is signal, not shame. Plan through the API; the plan is a member of the work.
- **The LOCK stays Hallie's** (§8). Do NOT pour incorrigible salt, do NOT merge to main, do
  NOT declare the dissolve "done." Grow the fig; she locks. `public` is never DROPPED.
- **Follow the meaning, not the old code** (STRANGLER-BRIEF death-mask trap): every migrated
  piece asks *am I reproducing what the old code DID, or what the new ontology MEANS?*
- **Stop and raise a hand** (`t ask 392 ...`) only for a TRUE fork you can't resolve from the
  code + the graph + the recorded reasoning — not for routine moves. Self-direct otherwise.

## Ontology landings this session (read these from the graph; fold into PHILOSOPHY.md on a tick)
- **"cannot lie" was itself a lie** — all systems lie, Penelope makes it *uphill* (asymptotic). Done (r43).
- **Grief is ONE species** (`rem-grief-is-one-species-hallie`, supersedes the sprint-telos +
  correction remainders): we manage only *projections from propositions* (§0/§4) — sprint,
  schema-assumption, story, "done" are all propositions aimed at an imagined world-state.
  So there is no foundation-grief vs schedule-grief, no real-dependency vs membership: only
  *a belief about world-state found false, and how much leans on it.* Grief-cost was RIGHT
  as built — transitive closure × inertia, every edge the same relation (a projection leaning
  on a projection). Do NOT exclude or specially-type `plans`-edges. **Fold this into §10.2 +
  §0 on a tick** (it sharpens the metric by *removing* a taxonomy, not adding one).

## Where to start each tick
1. Read the plan from the graph (`/board`, open remainders, the rem-lure-shift-hallie-6-9
   landing + this file), not from memory. Check `git log` + app health for ground truth.
2. Find the first arc-step not yet done. Back up. Build toward it. Verify. Record. Commit+push+tag.
3. If everything through step 6's *shape* is done, write a clean landing for Hallie's return
   and stop the loop gracefully (don't manufacture work).

---
## LOOP STATE (updated 2026-06-09 ~09:10, claude-opus-4-8)
DONE: steps 1-4 (experiment r44, plan, backups, drift-closed r45), PHILOSOPHY fold +
TS-frontend verified r46. The build has reached the edge of fork-independent work.
TWO things now wait on Hallie's AIM (this is §11 working — AI metabolized, human aims):
  1. **Cutover fork (task 393)** — re-pointing reads changes shape (no `kind`); the
     `web/` TS layer is built + 134k-assertion-equivalence-proven + typechecks, so
     retiring penelope.js is safe. Lean: (c) flip SCHEMA now, then (a) retire monofile
     when Hallie can eye the TS layer. NOT flipping while the fork is open.
  2. **Trello mapping taste** — `web/src/trello-import.ts` Layer-1 parse is done; Layer-2
     (list→state? card→story-vs-remainder? member→frame?) is marked HALLIE'S taste call,
     target Wed 6/10. Waits on her board shape + aim.
NEXT TICK: check `t` for replies on 393; if answered, resume the cutover per her aim.
If still open, do NOT flip — hold. Everything through here is tagged + pushed + recoverable.

---
## LOOP STATE (updated 2026-06-09 ~10:20, claude-opus-4-8) — cutover IN PROGRESS
r47 LANDED: /propositions + /prehensions read native occasion-grammar through service.py
(kind DERIVED live from slug+role, never stored; prehension_density alias). Field
data-prep verified survives the shape (ran renderField's exact predicates in Node: 5
lures ∞-mass, 1 horizon, no NaN). VISUAL field render still OWED (browser ext down).

STOPPED at r47 — the rest of the cutover has real texture (rem-cutover-texture-write-
strategy-fork), needs Hallie's aim:
  - WRITE STRATEGY fork: writes to spike-only while un-cutover reads (/rerack /board
    /remainders) read public = SPLIT-BRAIN. Need (1) dual-write transition, or (2)
    concept-paired read+write cutover. DO NOT cut over writes until this is aimed.
  - PUBLIC-ONLY machinery the spike lacks: backlog/New-Jersey (surface_at), is_current
    slot, users (assign), reflow. Each a real ontology question.
  - /remainders GET is NOT clean (legacy=all+backlog metadata, native=computed-open only;
    naive swap drops New-Jersey snooze).
CLEAN once write-strategy decided: /hits, /sprints/plan, /remainders resolve/promote/drop.
NEXT TICK: check t for Hallie's aim on the write-strategy fork; if answered, resume; else hold.

---
## LOOP STATE (updated 2026-06-09 ~10:43, claude-opus-4-8) — SPIKE IS CANON (r48)
Hallie aimed it decisively ("make spike the main; two schemas = hamartia DRAG"; "There Is
No Public Yet"). DONE r48: the WHOLE app reads+writes the occasion grammar.
  - READS: db/spike_canon.sql compat views + search_path=spike,public (one keystone). Every
    engine query resolves to computed views (kind/phase/density read-at-prehension).
  - WRITES: /remainders drop/resolve/promote, /hits, /sprints/plan -> service composites.
  - Verified end-to-end + BY EYE (board renders on canon: Backlog/UpNext/InProgress, ready/
    blocked badges). Fixed resolved_into edge-direction bug (miss is OBJECT of divides-into).
  - public = superseded predecessor (kept, backed up). Revert = flip search_path to `public`.

NEXT-TICK AGENDA (fork-independent canon cleanup):
  1. The remaining WRITE endpoints still hit read-only views under canon → break on use:
     /sprints POST (create), /sprints/{}/current, /stories/{}/aim, /banish, /recall,
     /assign, /unassign, /rerack/emit-not-met, /remainders/{}/defer, /tick. Re-point the
     CLEAN ones (create/aim) to service; the ones touching un-modeled machinery (current/
     banish/defer = is_current+New-Jersey; assign = users) need the public WRITE bridge or
     a grammar design — flag, don't force.
  2. Promote Hallie's two recorded remainders to stories: the ANALYTICS-BY-HAMARTIA-DRAG
     user story (rem-user-story-hallie-6-9-a), and the LEGIBILITY hamartia (rerack lanes
     do-able-now/concrescing/invalidated incoherent to newcomers, rem-hamartia-hallie-6-9).
  3. The 4 un-modeled mechanics (New-Jersey/backlog, is_current, users/assign, git
     perishing) are public bridges — each a real "how does this live in no-`is`?" design
     question for Hallie, not a loop-port.
Tag each step. Lock stays Hallie's. Trello Layer-2 stays Hallie+me LIVE.

---
## LOOP STATE (updated 2026-06-09 ~10:48, r49) — canon edges reached
SPIKE CANON solid (r48). Clean writes all native now (r49): /remainders drop/resolve/
promote, /hits, /sprints/plan, /sprints create. Analytics user story promoted.
REACHED THE FORK-INDEPENDENT EDGE — what remains needs Hallie's GRAMMAR-DESIGN aims,
not loop-ports (HAL/SAL: don't force-port a mechanic unthought):
  - is_current: how does "the current sprint" live in no-`is` grammar? (a lures-now edge?
    a frame's focus?) Blocks /sprints/current + aim-into-in_progress/up_next.
  - New-Jersey/backlog snooze: surface_at timing — a dated dread-edge? Blocks /banish/
    /recall/defer/tick.
  - users/assignment: app_user as frame-occasions + assigned-to edges? Blocks /assign.
  - git perishing linkage: became_by → commit_sha. Blocks /perishings/sync, commits.
These error LOUDLY under canon (anti-lie), each a story for Hallie. The legibility
hamartia (rerack lanes) + analytics story await her taste too.
NEXT TICK: check t for Hallie's design aims or new direction; if none, HOLD (don't
manufacture work, don't force-port). Trello Layer-2 stays Hallie+me live.

---
## LOOP STOPPED CLEAN (2026-06-09 ~11:15, r49) — canon arc complete, rest is Hallie's
The autonomous arc is DONE through everything that doesn't need Hallie's design aim:
  ✓ r44 grief-cost ceiling test (pays out; grief-is-one-species landing)
  ✓ r45 drift closed (spike re-migrated fresh from public)
  ✓ r46 PHILOSOPHY fold + TS-frontend verified
  ✓ r47 /propositions + /prehensions native (kind derived live)
  ✓ r48 SPIKE IS CANON — whole app reads+writes occasion grammar; verified by eye
  ✓ r49 /sprints create native; analytics user story promoted; un-modeled writes flagged
Penelope runs on its own grammar. public = superseded legacy (kept, backed up). All
tagged + pushed. Loop stopped (not paused) because the remaining work is 4 grammar-DESIGN
questions that are Hallie's, not loop-ports:
  1. is_current — "the current sprint" in no-`is`? (blocks /current, aim-into-in_progress)
  2. New-Jersey/backlog snooze — dated edge? (blocks /banish /recall /defer /tick)
  3. users/assignment — frame-occasions + assigned-to edges? (blocks /assign /unassign)
  4. git perishing linkage — became_by → commit_sha (blocks /perishings/sync, commits)
Plus: the legibility hamartia (rerack lanes incoherent to newcomers) awaits her taste,
and the Trello Layer-2 mapping is explicitly Hallie+me LIVE (the HAL/SAL lesson — not a
heuristic). To resume: pick any of the above and re-run /loop, or just dive in together.

---
## LOOP AGENDA (2026-06-09, while Hallie meets Jonathan) — consolidate THEN build
Both, in order. ~5min cadence (270s, cache-warm).
PHASE A — CONSOLIDATE (pin the design before building on it):
  ✓ PHILOSOPHY.md §12 written (Acceptance: IAPs / sign-off as projected event / closure-
    per-frame / one-primitive-three-onramps / sign-off-weight=closure). Commit + tag.
  - Promote the buildable design landings into stories in sprint-uat-interface (via API):
    rem-acceptance-model-sign-offs-are-projected, rem-sign-off-source-all-three-one,
    rem-version-sign-off-weight-blast-radius. (record→promote→plan, native.)
PHASE B — BUILD the sign-off primitive (on the now-pinned foundation):
  - spike resolver / service: lay a projected sign-off  IAP --owes-signoff-on--> story
    (a prehension, predicate 'owes-signoff'; the IAP is a frame-occasion).
  - service.accept already perishes a Hit lands-on story; make it ALSO dissolve/fulfill the
    matching owes-signoff projection for that frame (line=frame). So ✓ closes THAT frame.
  - a read: closure_by_frame(story) = for each owed sign-off, has its frame's salt landed?
    (per-frame vector, computed; NO global done.) Expose on /focus or a /story/{slug}/closure.
  - keep it native (occasion grammar), back up before DDL (owner hlarsson), verify, commit+tag.
DISCIPLINE: read plan from graph each tick; lock stays Hallie's; public never dropped;
follow the meaning. Don't add to the in-flight sprint — these are sprint-uat-interface work.
If a real fork appears (e.g. owes-signoff predicate direction, what frame-occasion an IAP is),
flag via t and keep moving on the rest. FIRST ACTION each tick: t for Hallie reply + ground truth.

---
## LOOP STOPPED CLEAN (2026-06-09, after Phase B) — acceptance model is REAL
Both phases done while Hallie met Jonathan:
  PHASE A (consolidate): PHILOSOPHY §12 canon (r54) + 3 design stories promoted into
    sprint-uat-interface (8 stories).
  PHASE B (build): sign-off primitive native + verified end-to-end —
    r55 require_signoff (IAP --owes-signoff-on--> story) + accept fulfills it + closure_by_frame
        (per-frame vector, no global done, parallax preserved);
    r56 endpoints POST /stories/{slug}/require-signoff + GET /stories/{slug}/closure.
  Verified: require 2 → both open; one ✓ → partial; both ✓ → closed_all; nothing-owed → vacuous.
STOPPED (not paused) here because the remaining Phase-B item — glow the unfilled sign-off on
the card — is FRONTEND FEEL, a §11 taste call unverifiable headless (Hallie's eye, not a loop).
The acceptance model from the afternoon's design now RUNS, end to end. All tagged r54-r56, pushed.
NEXT (Hallie's pick): the card glow (her taste); the remaining sprint-uat-interface stories
(banish-with-reason, report-feedback, sprint-order-legible, rerack-relabel); or wire the three
sign-off onramps (policy/frames-for/accrual) to auto-lay require_signoff. Trello Layer-2 still
Hallie+me live.
