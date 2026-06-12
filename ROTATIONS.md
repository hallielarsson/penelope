# Ithaca — rotation log

*The perishing record, human-readable. Each rotation: do the heaviest do-able-now,
commit (= perish to salt), tag the commit with the graph refs it serves, rerack.
This file is the salt the next rotation prehends. Ithaca builds itself in its own
paradigm — `story-ithaca-builds-ithaca` is live, and this log is its evidence.*

**Commit convention** (commit-as-perishing-occasion, §5 of PHILOSOPHY.md):
- Commit message ends with `Ithaca-serves:` lines naming the story/prefigurement
  slugs (and `#<edge-hash>` where known) the commit contributes to.
- A rotation that supersedes a prefigurement records the **hamartia** (how the old
  aim missed) in the commit body and in the rotation entry below.
- Each rotation is tagged `ithaca/r<N>`; the tag message references the actual
  events (commits) that rotation perished.
- Aggregation — "what contributes to story X?": `git log --grep "Ithaca-serves:.*X"`
  ∪ the graph edges pointing at X. Git history and the graph are one record.

---

## r0 — seed (2026-06-01)

**Did:** seeded the repo with its own metaphysics (PHILOSOPHY.md, README), then
derived the full ontology in conversation and snapshotted the graph
(GRAPH.snapshot.txt): Sublime-as-horizon, propositions-only (no `is`), user-frames
as mortal meanings, eight user-stories spoken-from-frames, the keystone
`story-ithaca-builds-ithaca`, versioning-as-perishing, perishing-carries-hamartia,
commit-as-salt. Decided stack: Python + Postgres, shipped as a Docker repo.

**Commits:** `fb89bbc` (seed), + this rotation's doc commit.

**Serves:** `story-ithaca-builds-ithaca` (the loop begins), `commit-as-perishing-occasion`.

**Hamartia of r0:** none yet — nothing superseded. (The first real hamartia will
come when a prefigurement laid here gets tested and missed.)

**Heaviest do-able-now for r1** (by lineage, lowest unmet prehension):
the standalone skeleton — `docker-compose.yml` (Postgres-in-box) + a minimal
Python package + schema with `phase IN (volatile,fluid,salt,locked)`. This is the
floor every other story stands on, and it's the first artifact `story-ithaca-builds-
ithaca` needs to be even partially true (Ithaca can't track its own build until it
can store a graph).

---

## r1 — standalone skeleton + the generative cycle (2026-06-01)

**Did:** laid the standalone foundation AND expanded the ontology with the
generative cycle that emerged in conversation.
- `pyproject.toml` (FastAPI + psycopg, `ithaca` package), `ithaca/__init__.py`.
- `db/schema.sql`: propositions + prehensions + perishings. The metaphysics is
  ENFORCED: `predicate <> 'is'` is a DB check constraint (substance is refused at
  the storage layer); phases `volatile|fluid|salt|locked`; corrigible-salt via
  supersession+hamartia; `prehension_density` + `superseded_salt` views.
  Verified against real Postgres: applies clean, REJECTS 'is', ACCEPTS 'prehends'.
- PHILOSOPHY.md §10 (the generative cycle: salt-can-be-false → grief-cost → risk →
  plan-to-shrink-unknown → Hawking-radiate new knowns; the ceiling above the
  anti-lie floor) and §11 (honest limits: requires process-fluency, the centaur
  carries it; "no is" = escaping PIE substance-grammar).
- ~13 new user stories incl. the differentiating one (grief-cost-before-paying /
  sense-of-accommodating-bad-foundation) and the thesis trio
  (grief→risk→plan→radiate). GRAPH.snapshot.txt now 80 edges.

**Commits:** this rotation's commit.
**Serves:** story-ithaca-builds-ithaca, commit-as-perishing-occasion,
  artifact-inertia-engine, story-grief-cost-before-paying, corrigible-salt,
  story-shrinking-radiates-new-knowns.
**Hamartia of r1:** none superseded — pure foundation-laying. (First hamartia
  awaits the first thing we get wrong and have to re-aim.)

**Heaviest do-able-now for r2** (lowest unmet prehension, now that storage exists):
the `docker-compose.yml` (Postgres-in-box, zero manual setup) + a tiny FastAPI
app that loads schema.sql on boot and exposes ONE read endpoint
(`GET /propositions`) — proving `docker compose up` gives a stranger a running
Ithaca. This is what `story-ithaca-builds-ithaca` needs to be even partially true,
and the floor the web-view/MCP stories stand on.

## r2 — `docker compose up` skeleton (a stranger gets a running Ithaca) (2026-06-01)

**Did:** the standalone running surface.
- `ithaca/db.py` — Postgres connection + idempotent `apply_schema()` on boot.
- `ithaca/app.py` — FastAPI: `/health` (hits real Postgres, fails loud if down),
  `/propositions` (live list with prehension-density = mass §1.3; phase read live,
  no stored status §7).
- `Dockerfile` (slim python:3.12) + `docker-compose.yml` (postgres:16-in-box,
  healthcheck-gated, schema applied on app boot). `docker compose up` is the
  standalone guarantee — Postgres-in-box, zero manual setup.

**Verified (visible, no 2>&1):** booted the app against a REAL local Postgres
(the container's exact boot path): `apply_schema()` applied clean, `/health` →
`{status: alive, graph: reachable}`, `/propositions` → `[]` empty then, after
seeding, rendered `the-sublime density=1` / `story-x density=0` — mass computed
live, not stored.
**NOT verified (honest caveat):** `docker compose up` itself — no Docker on this
build machine. The app boot-and-serve path is proven; the container wrapper
(Dockerfile/compose) is unrun. r3 or a Docker-equipped run must confirm it.

**Commits:** this rotation's commit.
**Serves:** story-ithaca-builds-ithaca (now partially true — a running Ithaca
  exists), commit-as-perishing-occasion, best-possible-ithaca-version.
**Hamartia of r2:** none superseded.

**Heaviest do-able-now for r3:** EITHER (a) confirm `docker compose up` on a
Docker-equipped run (close the one unverified claim — cheap, high-honesty), OR
(b) the inertia/grief-cost engine module: `ithaca/inertia.py` computing
inertia = age×confidence×density and the transitive-prehension-closure grief-cost
query (the differentiating story-grief-cost-before-paying). (a) is the smaller,
more honest next step; (b) is the higher-value. Lead's call (Hallie holds the lure).

## r3 — the grief-cost engine (the differentiating feature) (2026-06-01)

**Did:** `ithaca/inertia.py` — the engine that makes Ithaca more than a tracker.
- `inertia_of()`: a live read, inertia = W_AGE·age + W_CONF·confidence +
  W_DENSITY·density (diminishing). Leans on conf+age over raw density so a quiet
  old axiom isn't wrongly marked cheap. `_band()` maps it to volatile|fluid|salt|
  locked (locked = ∞ by fiat, declared not computed).
- `prehension_closure()`: the transitive set of propositions that (in)directly
  prehend a slug — "where did we depend on it, where did it sneak in." Live
  prehensions only, cycle-safe.
- `grief_cost()`: the closure summed by inertia + the heaviest dependents. The
  number you read BEFORE you pay it. False salt is the most expensive grief.
- API: `GET /inertia/{slug}`, `GET /grief-cost/{slug}`.

**Verified (visible, real Postgres) — chose the hardest case:** fixture
axiom←{B,D}, B←C. Closure of axiom = {B,C,D} incl. the INDIRECT dependent C
(reaches axiom only via B) ✓. grief-cost(unrelated)=0 ✓. grief-cost(axiom)=0.78
= B(0.36)+D(0.24)+C(0.18), heaviest-first ✓. axiom (density 2, 0.47) heavier than
B (density 1, 0.36) — mass accumulates with being-prehended ✓.

**Commits:** this rotation's commit.
**Serves:** story-grief-cost-before-paying, story-sense-of-accommodating-bad-
  foundation, story-grief-cost-as-risk-measure, artifact-inertia-engine,
  story-ithaca-builds-ithaca.
**Hamartia of r3:** none superseded.

**Heaviest do-able-now for r4:** EITHER (a) the commit-as-perishing tagging tool —
a script/endpoint that records a git commit into the `perishing` table with its
serves-slugs + optional hamartia (closes the loop: git history ⇄ graph salt;
serves story-commits-rolled-to-prefigurement + the rollup stories), OR (b) the
rerack query (re-concresce open stories against new salt; serves
story-watch-rerack). (a) makes the commit↔graph tie REAL in the running app and
unlocks the three commit-aggregation stories — likely highest leverage.

## r4 — commit-as-perishing: the loop closes (git history ⇄ graph salt) (2026-06-01)

**Did:** `ithaca/perishing.py` — the keystone tie.
- `parse_commit()` / `read_history()`: read `Ithaca-serves:` (+ optional
  `Ithaca-supersedes/hamartia/locus`) trailers from git commits, with rotation tag.
- `record()`: sync history into the `perishing` table, idempotent, skipping
  serves-slugs that aren't real propositions (no silent invention).
- `commits_for()`: aggregate the commits contributing to a proposition, by lineage.
- API: `POST /perishings/sync`, `GET /propositions/{slug}/commits`.
- schema: added `UNIQUE (commit_sha, serves_slug)` to `perishing` — a perishing's
  natural key (this commit, this story); one commit serves many stories as rows.

**Verified (visible, real Postgres) — DOGFOODED on Ithaca's OWN commits:** parsed
this repo's 4 served commits, synced 8 perishing rows; `story-ithaca-builds-ithaca`
correctly rolls up r0+r1+r2, `story-grief-cost-before-paying` rolls up r3.

**Hamartia of r4 (logged, per the convention this rotation makes real):** first
attempt used `ON CONFLICT DO NOTHING` with NO unique constraint on `perishing` —
so a re-sync duplicated every row (2nd sync recorded 8, not 0). The miss: I wrote
the idempotent-insert before giving the table the key idempotency needs. --locus
approach (the draw missed; the design was sound — a perishing IS keyed by
(commit, story), I just hadn't declared it). Fixed: UNIQUE constraint + explicit
ON CONFLICT target; re-verified 2nd sync = 0.

**Commits:** this rotation's commit.
**Serves:** story-commits-rolled-to-prefigurement, story-rollup-progress-toward-goal,
  story-lead-assigns-prefigurements, commit-as-perishing-occasion, story-ithaca-builds-ithaca.

**Heaviest do-able-now for r5:** the `rerack` query (re-concresce open stories
against new salt — recompute distance-to-satisfaction, surface newly-do-able and
newly-invalidated; serves story-watch-rerack, story-cant-lie). With perishings now
recorded, rerack has real salt to read. Alternatively the force-directed web view
(#74) to make the gravity field visible — but rerack is the deeper mechanism and
the web view should render its output, so rerack first.

## r5 — the rerack query: the plan rearranges itself (2026-06-01)

**Did:** `ithaca/rerack.py` — the central move (§4.2), a PURE READ.
- For each open story (kind=user-story, phase not salt/locked): which prehensions
  are MET (target phase salt/locked OR a commit has perished for it — git history
  is salt, §5), distance-to-satisfaction = count of still-unmet, and whether its
  ground was DISSOLVED (invalidated).
- Three buckets: `do_able_now` (distance 0), `concrescing` (distance>0, nearest
  first), `invalidated` (leaned on something dissolved → must re-aim).
- API: `GET /rerack`. Stores nothing; re-presents — the board is always a live
  query, so it cannot show a stale snapshot (§7, the anti-lie property).

**Verified (visible, real Postgres) — all three buckets + the §5 tie:** scenario
art-A(salt)/art-B(fluid)/art-C(dissolved-ground). s-doable→do-able dist 0;
s-concrescing→dist 1 unmet [art-B]; s-invalid→invalidated by [art-C]. Then recorded
a PERISHING for art-B (commit, not phase) → s-concrescing SLID to do-able-now. Doing
the work (the commit) moves the plan automatically — no status flip, no dragged card.

**Commits:** this rotation's commit.
**Serves:** story-watch-rerack, story-cant-lie, artifact-rerack-query,
  best-possible-ithaca-version, story-ithaca-builds-ithaca.
**Hamartia of r5:** none superseded.

**Heaviest do-able-now for r6:** the force-directed web view (#74) — render the
rerack output as the gravity field: node mass = inertia (heavy facts sink), phase =
visual temperature, do-able-now glows, invalidated stories visibly detached, rerack
animates on commit. This is what the human SEES; every backend mechanism (inertia,
grief-cost, rerack, commits-rolled-up) now exists for it to render. Serves
story-watch-rerack, story-gravity-answers, story-nontechnical-user, the manager/CEO
rollup stories. It's the first rotation whose value is legibility, not mechanism —
and the point where a non-technical user could first SEE Ithaca.

---

## LOOP PAUSED at the r5→r6 boundary (2026-06-01) — Hallie's eye wanted

The self-build loop ran r0–r5 autonomously and stopped cleanly here, by /qigong
felt-sense (Pre-Commit movement) — not dry, not stuck. The whole backend thesis is
built, tagged, pushed, and VERIFIED against real Postgres:

- r0 metaphysics · r1 schema-enforces-the-ontology (no-`is` is a DB constraint) ·
  r2 running app (`docker compose up`, app-path verified; container wrapper unrun) ·
  r3 grief-cost engine (transitive closure × inertia) · r4 commit-as-perishing
  (git history ⇄ graph salt) · r5 rerack (the plan rearranges itself, pure read).

**Why it paused (not ended-dry):** r6 = the force-directed web view (#74). It's the
first rotation whose value is LEGIBILITY, not mechanism — what the human SEES. Its
correctness is visual/interactive and its FEEL (heavy facts sink as gravity, do-able
glows, rerack animates, invalidated stories detach) is lure-shaped — a taste call
that's Hallie's, and unverifiable on a headless/Docker-less/browser-less machine.
Building it autonomously would produce the surface of a rotation without its
substance. So: held for Hallie's eye + direction.

**Open questions for Hallie before r6:**
1. Web stack? (plain HTML + d3-force, kept dependency-light for the Docker repo?
   or a framework?) — affects the "stranger installs it" story.
2. Also unverified: `docker compose up` itself (r2's honest caveat — no Docker on
   the build machine). A Docker-equipped run should confirm it.
3. After the view: the human-only `lock`/`unlock` primitive, the MCP surface, the
   skill, and `pulse` on a tick — all still ahead.

To resume: `/loop` the same rotation prompt; r6's do-able-now is named above.

---

## r6 — Hallie aimed it: the web view + four reracks (Ithaca → Penelope) (2026-06-02)

Hallie's eye arrived and aimed the gap. She wanted the web interface (to build
*with*), and reracked four pieces of the ontology at once.

**Did:**
- **RENAME Ithaca → Penelope** (trademark-safe for higher-ed; truer metaphor —
  she weaves and unweaves the shroud each night = the plan that re-racks itself).
  Package `ithaca/` → `penelope/`, pyproject, Dockerfile, compose, README,
  schema/docstrings. Backward-compat kept everywhere: the commit-trailer parser
  reads BOTH `Penelope-*` and legacy `Ithaca-*`, both `penelope/r*` and `ithaca/r*`
  tags, both `remainder:` and `hamartia:` miss-names — §5: we never erase that we
  were once Ithaca. `PENELOPE_DATABASE_URL` falls back to `ITHACA_DATABASE_URL`.
- **`hamartia` → `remainder`** (Hallie's call: Loss/Miss/Remainder — I chose
  Remainder, because a remainder is precisely *what the next iteration divides into*
  — generative, not a closed loss). Schema column renamed with an idempotent
  in-place migration (DO-block rename, data preserved). The legacy `hamartia`
  etymology kept in PHILOSOPHY/docstrings.
- **NEW PRIMITIVE — the raw remainder** (PHILOSOPHY §5.2): drop "this doesn't work
  right" with no story attached. `remainder` table + `open_remainders` view +
  `penelope/remainders.py` (drop / list / resolve) + `POST/GET /remainders`,
  `POST /remainders/{slug}/resolve`. It sits as grief until a user-story or bugfix
  *divides into* it (resolve records what). Cheapest, most honest input the tool takes.
- **`prefigurement` → `projection`** (the aimed cut; `proposition` kept as the
  no-`is` substrate). New schema kind `projection`, legacy `prefigurement` still accepted.
- **r6 PROPER — the web view** (`penelope/static/`, vanilla + vendored d3.v7,
  no build step → keeps the `docker compose up` story). Two reads of one live graph:
  - **Lanes** (Trello visual language): the rerack buckets as lists. Do-able-now
    GLOWS green, invalidated cards DETACH (dashed, "leaned on ✕ …"), a composer to
    drop raw remainders. *Verified by eye (screenshot) — solid.*
  - **Gravity field**: nodes are Trello-card / UML boxes (stereotype bar = kind,
    phase chip, mass), prehensions are UML association lines (predicate = edge label),
    heavy facts sink, do-able glows, drag-to-pin. `GET /prehensions` added to feed it.

**Verified (visible, REAL Postgres):** schema applies clean (perishing.remainder,
remainder table, open_remainders view); the hamartia→remainder migration renames
in-place with NO data loss; the raw-remainder drop→open→resolve→rest cycle + loud
double-resolve=False; legacy `Ithaca-serves:` trailers from the 7 existing commits
STILL parse; the app boots and `/`, `/health`, `/rerack`, `/remainders`,
`/prehensions`, `/static/*` all serve 200; the Lanes view renders correctly with
all three buckets (screenshotted, no console errors).

**Remainder of r6 (logged, honestly):** the FIRST gravity-field cut shipped with
its layout wrong — nodes clustered in the top-left corner and labels overlapped
(the board literally diagnosed its own miss: a test remainder I dropped read "the
gravity field labels overlap when dense"). --locus approach (the physics draw
missed; the thesis — mass-sinks-as-gravity — was sound). Re-aimed twice: stronger
charge/centering, then Hallie's steer ("more like a Trello card / UML diagram") →
rewrote field nodes from bare circles to card/UML boxes with association lines.
**The card-box field view is NOT yet verified by eye** — the browser extension
dropped mid-session. The Lanes view IS verified; the new field view is code-complete
and backend-verified but its FEEL is still Hallie's to confirm at :8000.

**Serves:** story-watch-rerack, story-gravity-answers, story-nontechnical-user,
  story-ithaca-builds-ithaca (now: story-penelope-builds-penelope), the raw-remainder
  primitive, best-possible-penelope-version.

**Heaviest do-able-now for r7:** confirm the card/UML gravity-field view by eye
(cheap, high-honesty — just open :8000), then EITHER the human-only `lock`/`unlock`
primitive (Hallie holds the lure — the one act the AI can't do) OR wiring the raw
remainder → user-story/bugfix *prehension* edge so resolving a remainder shows up
in the graph, not just a column. Also still open: `docker compose up` unverified
(no Docker here), MCP surface, the skill, `pulse` on a tick.

## r7 — "see this as graph" + carry-forward + the arrow of causality (2026-06-02)

Hallie kept building WITH the tool — and dropped four reframes THROUGH it (raw
remainders in the UI: the tool caught its own spec). r7 is dense.

**Did:**
- **"See this as graph"** (`penelope/focus.py`, `GET /focus/{slug}`, modal in the
  web view): a focused graph around one card — itself centered, **grounds 2 hops
  UP** (what it prehends, transitively), and the **actual commit-events DOWN** (§5:
  a commit IS an actual event; drawn with their remainder text). Click a card to
  re-center — walkable. Git history ⇄ graph in one picture.
- **The arrow of CAUSALITY** (Hallie's distinction): the arc runs prehender→prehended
  (subject→object), but the **arrowhead points back at the SUBJECT** — the direction
  of *absorption* (the prehended datum flows INTO the occasion that gathers it,
  Whitehead). The `--<` shape. Also: lines now CLIP to each box edge so the
  arrowhead sits in open space beside the card, not hidden under it (Hallie:
  "arrowheads hidden by the cards").
- **Carry-forward for remainders** (remainder #2 — "too easy to forget; prehend it
  into a future sprint"): **Promote → bugfix** (`promote()`: creates a bugfix
  user-story, records `bugfix --prehends--> remainder`, rests the remainder — the
  §5.2 'divides into' path, one click) and **Defer → New Jersey** (`defer()` to a
  backlog tier).
- **Two-tier backlog** (Hallie's sprint vocabulary): **Connecticut** (younger/near,
  surfaced) and **New Jersey** (elder, the unseen future — deferred, hidden until
  snoozed long enough). `tick()` is the time mechanism — elder items past their
  `surface_at` kick back to Connecticut. Schema: `remainder.backlog`/`surface_at`
  (idempotent migration), `surfaced_remainders` view. `POST /tick`.
- **The Event Horizon** (remainder #4 — "the Sublime is in the middle, weird;
  rename it, ∞ mass, out of the way"): the sublime node renders as a glowing bar
  pinned at the TOP edge of the field, ∞ mass, out of the gravity center. Named
  **"Event Horizon"** (ties to the §10 Hawking-radiation metaphor — the boundary
  the new-knowns radiate off of). The `the-sublime` content/slug can be retitled
  later; the field already renders it as the horizon.
- **The composer button** "Drop remainder" → **"Record this miss"** (remainder #3 —
  "Drop" read like discard; it records).
- Static assets cache-busted (`?v=8`) — a real dev-loop fix; the browser had been
  serving stale JS/CSS.

**Verified BY EYE (browser, real Postgres, no console errors):** the gravity field
with the Event Horizon bar at top + UML card-boxes + `prehends` labels; the "See as
graph" focus modal (2-hops-up grounds → Sublime via held-alive-by, causal
arrowheads in open space); Promote→bugfix end-to-end ("Fix the promote test" story
appeared in Concrescing); the Connecticut/New Jersey tags; the renamed composer.
Backend cycles (promote/defer/tick/focus) verified against Postgres before the UI.

**Remainder of r7 (logged):** the focus-modal layout is functional but a touch
cramped (grounds cluster near the center); and a card with NO commit-events shows
an empty "below" half (correct, but a first-time viewer might expect events). Minor
— re-aim if it bothers the eye. Not blocking.

**Serves:** story-gravity-answers, story-nontechnical-user, story-watch-rerack,
  the raw-remainder primitive, best-possible-penelope-version, story-penelope-builds-penelope.

**Heaviest do-able-now for r8:** the human-only `lock`/`unlock` primitive (Hallie
holds the lure — the one act the AI can't do; the salt boundary). Then `pulse` on a
real tick (so New Jersey actually kicks back over wall-clock time, not just manual
`/tick`), the MCP surface, the skill. Still unverified: `docker compose up` (no
Docker here).

## r8 — sprint planning, assignment, view-by — all as LURES (2026-06-02)

Hallie asked for sprint planning + assignment + view-by, "as lures." The whole
rotation is the refusal to let any of it become substance — and two "auuughs" from
Hallie marked exactly where substance-thinking tried to sneak back in.

**Did (all in process-grammar, NO new substance):**
- **Sprint = a version-projection in a SOCIETY** (`penelope/sprints.py`). Not a box
  that holds stories — a projection that `plans` (lures-toward) them. Each sprint
  `prehends` its predecessor (Whitehead's society); `is_current` (a human
  declaration, ≤1 at a time, partial unique index) marks the active lure.
- **Reflow = closure + the remainder primitive, composed** (Hallie's refinement —
  reflow must NOT be silent): when a sprint changes, walk the prehension closure
  DOWN the society; drop a 🕯 *grieving · requires reflow* Remainder on each
  downstream sprint, reconciled into a new plan. `POST /sprints/{slug}/reflow`.
  No new engine — the same closure grief-cost walks.
- **Assignment = a projected completion-event** (`penelope/assignment.py`): assign
  projects `(person) completes (story)` (fluid) which the story `prehends`; unassign
  dissolves it; when real it perishes = the commit. Same mechanism as commit-as-
  perishing, future tense. **UI stays dead simple** (Hallie: "don't complicate it"):
  ◗ name chips + "＋ assign"; the event vocabulary never surfaces.
- **The two view-by LURES** Hallie named: `GET /view/sprint/{slug}` (a sprint's
  planned stories — "see what a sprint's requested stories are") and
  `GET /view/current-assigned` (current sprint ∩ assigned — "current sprint
  assigned work"). In the UI: a sprint bar with a lens switcher (All / per-sprint /
  My current-sprint work) that filters the lanes.

**Verified BY EYE (browser, real Postgres, no console errors):** sprint bar with
the society (W23◀W24◀W25), 🕯 grieving badges from a reflow, current ringed;
clicking a sprint filters the board to its planned stories; the ◗ hallie assignment
chip on a story; reflow marks downstream sprints grieving transitively + idempotent;
assign/unassign live. Backend (society/plan/current/reflow/assign/view) verified vs
Postgres first.

**Remainders of r8 (logged via `edge add`, not `edge true` — see below):**
- `#f4bb6a9c` grieving-overcount: list_sprints counts grieving by substring-matching
  the sprint slug in reflow-remainder text, so the CHANGED sprint over-counts (its
  own slug appears in downstream remainders). Cosmetic; proper fix is a structured
  remainder→sprint prehension. Deferred.
- `#3fc51f3e` (process remainder against MY practice): across r6–r8 I used
  `edge true` (frame-orientation only) to DEPOSIT design decisions, when `edge add`
  is the deposit verb. Hallie caught it. Re-deposited the decisions correctly; fix
  applied. (Recorded as a *Remainder* because this project renamed hamartia→Remainder.)

**Serves:** story-sprint-planning, story-assigned-work-view, story-view-by-sprint,
  best-possible-penelope-version, story-penelope-builds-penelope.

**Heaviest do-able-now for r9:** the human-only `lock`/`unlock` (still the deepest
unbuilt primitive — Hallie holds the lure). Then `pulse` on a real tick (New Jersey
kicks back over wall-clock), the structured grieving-target fix, MCP surface, skill.
Still unverified: `docker compose up` (no Docker here).

## r9 — the aim board, the Hit, and the purge of "done" (2026-06-02)

The session where the approach *paid off* — and Hallie recorded that payoff as an
ACTUAL EVENT (a commit = a perishing-occasion carrying a Hit, §5).

**Did:**
- **The aim board** (r9a): columns = **Backlog · Up Next · In Progress** (the
  Scrum-familiar *face*), but the columns are the AIM axis — dragging a card
  between them = re-planning (a real re-prehension via `POST /stories/{slug}/aim`),
  never a stored status. **Active/Blocked/Done are card APPEARANCE, computed from
  rerack, not columns you can drop a lie into.** New Jersey is a 🌙 banish ACTION
  (out of sight till a tick), not a column. Quiet tells + on-demand `?` that
  translate substance→process. This is `story-board-scaffolds-substance-to-process`
  made real — the ramp that answers the §11 grammar barrier.
- **The Hit** (the symmetric inverse of the Remainder): a remainder records a MISS;
  a hit records a LANDING — a perception that an aim struck true. `hit` table,
  `penelope/hits.py`, `GET/POST /hits`. A hit perishes into salt the moment it's
  perceived (already an actual event). **A passing test run is a Hit** (perceived_by
  a test runner, confirms the tested story); a failing run is a Remainder — the §4
  "a story isn't true, its being-tested is the fact," given two valences.
- **PURGE OF "DONE"** (Hallie's keystone): there is no done-or-not-done. A story
  ACCRUES Hit/Miss evidence; "done" is a live VERDICT read off that ledger
  (well-attested / contested / unattested), and revising a "done" thing is GRIEF —
  you grieve it into better shape (§5 perishing applied to completion), never a
  toggle. The anti-lie guarantee (§7) reaching its final target: even completion
  can't be a frozen snapshot. (`done-is-accrued-evidence-not-a-flag`.)
- **Penelope planned its own next ~5 rotations USING Penelope**: distilled the 19
  open remainders into a sprint SOCIETY — People Are Real (users table) ◀ Board
  Tells the Truth ◀ Grief Becomes Structure ◀ Many Worlds ◀ The Human Signs — and
  wired **every one of the 19 remainders** to the story that rests it
  (`story --prehends--> remainder`). `story-penelope-builds-penelope` made literal.
- **Many Worlds collapsed** (the payoff moment): a project isn't a container — it's
  a top-level Best-Possible-Version LURE worked backwards from; multiple projects =
  multiple horizons, scoped by view-by. Heavy machinery dissolved into an existing
  primitive — §10's generative cycle as engineering leverage.

**Verified BY EYE (browser, real Postgres, no console errors):** the aim board with
Backlog/Up Next/In Progress, computed blocked/ready badges, assignee chips, banish
+ `?` tells; the proposed 5-sprint society laid out on the board; both inaugural
Hits recorded (human payoff + machine test-run). Backend (board/aim/banish/hit)
verified vs Postgres.

**Remainders of r9 (dropped IN the tool, attributed to `claude`):** users-table
needed; long-content cards dominate (need collapse + document-attach); blocked-badge
leaks backend vocab; **drag-gesture unverified by eye** (HTTP `aim` verified, but the
harness can't fire HTML5 drag — needs Hallie's hands in a browser); case-mismatched
person frames. All wired to the Board-Tells-the-Truth / People-Are-Real sprints.

**Serves:** story-board-scaffolds-substance-to-process, story-penelope-builds-penelope,
  best-possible-penelope-version, story-sprint-planning.

**Heaviest do-able-now for r10:** **People Are Real** (the users table) — the
structural floor everything leans on (reported_by, assignment, locked_by, sign-off).
It's the current sprint in the proposed society. Then the deferred sign-off/lock
(stakes-having entity), which needs it.

---

## AUTONOMOUS RUN (2026-06-02) — Hallie handed the loop

Hallie: "proceed without me on your best judgment for a couple sprints. The
remainder is the signal — quicker for me to correct a real thing I see than
theorize about the unbuilt." Recorded her as a lure: `proj-hallie-checks-back-in`
(checks back, lightly corrects from real contact). Standing rules for the run:
verify each rotation vs real Postgres / eye; commit each as a perishing with
`Penelope-serves:` trailers + a `penelope/rN` tag + `POST /perishings/sync` so
commits tie into stories by lineage; **never auto-salt a taste call**; pause on a
genuinely-hers fixity decision (lock/sign-off) or when dry.

## r10 — People Are Real: the users table (2026-06-02, autonomous)

**Did:** `app_user` (real identity actor, case-folded `handle_key` UNIQUE so
'Claude' and 'claude' are ONE person), `penelope/users.py` (get-or-create + the
paired seat-frame proposition + `migrate_frames`), assignment now resolves through
users (case-folded), `GET/POST /users`, migrate-on-boot. A user is an ACTOR (who
perceives/holds/signs), not a planning-proposition — the user-FRAME (the seat)
stays a proposition; this doesn't violate "no substance," it gives the actor the
identity reported_by/assignment/sign-off always implied.

**Verified (real Postgres):** schema applies; `migrate_frames` folded the ad-hoc
frames into 2 real users (hallie, claude) and **merged frame-Claude → frame-claude**
(resting the case-mismatch remainder by construction); assigning 'Claude' and
'claude' now collapse to one seat. `/users` serves. Rested two wired remainders
(`rem-users-table-needed`, `rem-case-mismatched-person-frames`) into their stories.
Recorded a Hit (`hit-r10-people-are-real-landed`).

**Remainder of r10:** `migrate_frames` runs on every boot (cheap/idempotent, but a
real migration system would be cleaner); `reported_by` on remainders/hits is still a
free-text string, not yet a FK to app_user (the attribution backbone is half-wired —
the table exists, the columns don't reference it yet). Non-blocking; the floor is in.

**Serves:** story-users-table, story-normalize-people, sprint-people-real,
  story-penelope-builds-penelope, best-possible-penelope-version.

## r11 — The Board Tells the Truth Legibly (2026-06-02, autonomous)

**Did (the headless-verifiable half of the Board-Tells-the-Truth sprint):**
- **Legible blocked-badges**: `humanizeGround`/`humanizeGrounds` translate ground
  slugs to their content text and DROP internal `complete-*` event slugs — no more
  "blocked: complete-claude-s-doable" leaking backend plumbing. Now "⊘ blocked:
  waiting on <human content>". (Tension with story-board-scaffolds resolved: the
  scaffold hides the grammar, doesn't leak it.)
- **Collapse long cards**: content over 160 chars truncates with a `more` expander,
  so the Sprint-Retrospective-Protocol wall-of-text no longer dominates Up Next.

**Verified BY EYE (browser, no console errors):** blocked badges read human content
across Backlog/Up Next/In Progress; long cards collapse with working `more`. Rested
`rem-blocked-badge-leaks` → story-legible-state-badges and `rem-long-content-cards`
→ story-collapse-long-cards. Recorded `hit-r11-board-legibility`.

**Remainders of r11 (left as signal — need Hallie's hands/eye, per the run rules):**
- card-view-modal unification (one detail surface across board/gravity/focus) — UX
  taste, hers.
- drag-to-re-aim still unverified by eye (HTTP `aim` works; native HTML5 drag gesture
  un-fired by the harness).
- "I cant add a long file" only HALF met: cards collapse, but the document-attach
  (long thing as a `document` node the story prehends) is unbuilt — left open.
- NEW (Hallie, this rotation): **sprints cross-cut projects** — a sprint is a society
  of per-project members sharing a time-window; shapes story-multiple-projects
  (`rem-sprints-cross-cut-projects`, `sprint-is-a-cross-cutting-society`).

**Serves:** story-legible-state-badges, story-collapse-long-cards, sprint-board-truth,
  story-penelope-builds-penelope, best-possible-penelope-version.

## r12 — Grief Becomes Structure (2026-06-02, autonomous)

**Did (the backend half of the Grief-Becomes-Structure sprint; stopped at sign-off,
which is Hallie's):**
- **Richer promote**: `promote(kind='bugfix'|'story')`. A remainder can become a
  genuinely NEW user-story (a clarity that wasn't available before the miss
  surfaced — Hallie's 11:09 remainder), not just collapse to a bugfix. Either way
  records `story --prehends--> remainder` (the story gathers the miss as its
  ORIGIN — the directional chain remainder ← story ← feature-as-evidence).
- **not-met → volatile, frame-attributed Remainder** (`rerack.emit_not_met`,
  `POST /rerack/emit-not-met`): a story whose ground dissolved (invalidated) auto-
  emits a Remainder — rendered grief, not silent regression (§8). HELD LIGHTLY
  (volatile, never salted) and FRAME-ATTRIBUTED ('not-met FROM THIS FRAME', not an
  absolute claim — situated coherence, `progress-is-situated-not-correspondence`).
  Stops short of sign-off — that's the deferred human-only lock act (Hallie's).
  Idempotent per frame.

**Verified (real Postgres):** promote-as-story mints a user-story + the
story→remainder chain edge; not-met emits a volatile frame-attributed remainder for
s-invalid, idempotent on re-run. Rested the 11:09 promote-clarity remainder →
story-story-feature-remainder-chain. Recorded `hit-r12-grief-becomes-structure`.

**Remainders of r12:** the not-met emitter only fires on the DISSOLVED/invalidated
case (passive regression) — an explicit "test this story → false" path isn't built
(deferred, per the r9b "both" plan); the chain's third link (`feature --prehends-->
story` as evidence) is modeled by convention but has no dedicated UI/endpoint yet.
**Sign-off/lock deliberately NOT built — Hallie's lure (The Human Signs sprint).**

**Serves:** story-story-feature-remainder-chain, story-not-met-emits-remainder,
  sprint-grief-structure, story-penelope-builds-penelope, best-possible-penelope-version.

## NOTE for the next rotation (r13) — Hallie's live remainders while I ran
She dropped (11:46–11:48, from driving the board): "Gravity view is waaaay
illegible"; "Toggling between sprints shows no visible change in status in BOARD
view" (likely a real bug — the sprint-bar lens may not drive the aim-board columns);
"Past sprints may be appearing in the top." All board-legibility (Board-Tells-the-
Truth, continued) — the 11:47 one is the most checkable; the gravity one needs an
eye. Carried as open remainders, the signal for r13.

## r13 — New Jersey is not a black hole (2026-06-02, autonomous)

Triggered by Hallie's live "I might have dragged a story and it went the fuck away."

**Investigated:** the vanished stories (s-doable, s-concresce) were BANISHED to New
Jersey (working as designed) but banish gave NO visibility and NO recall, so an
out-of-sight thing felt like deletion. The honest miss: the tool was hiding
something and not telling you where it went (anti-lie spirit, violated).

**Did:** GET /new-jersey (peek what's banished, with return-date), POST
/stories/{slug}/recall (the missing undo, pull a story back early; rests the banish
remainder), sprints.new_jersey()/recall(), and a New Jersey peek modal in the sprint
bar with per-story recall.

**Verified (real Postgres + eye):** /new-jersey lists both banished stories;
recalling s-doable returns it to the board (confirmed reappears); the New Jersey
button is in the sprint bar, no console errors. NOT eye-confirmed: that the peek
MODAL opens on click (automated click missed the button; recall proven via HTTP).

**PAUSED THE AUTONOMOUS RUN HERE.** Ran r10 (People Are Real) -> r11 (Board
legibility) -> r12 (Grief Becomes Structure) -> r13 (New Jersey recall). Remaining
work is either HALLIE'S (sign-off/lock, the salt boundary) or EYE-DEPENDENT (gravity
illegible; toggling sprints shows no board change [likely real bug]; card-view-modal;
drag verify; NJ peek-modal-opens). Per the run rules: pause on a genuinely-hers
fixity decision or when continuing would pile eye-unverified UI. The remainders are
the signal, all in the tool, attributed, wired to their sprints.

**Serves:** sprint-board-truth, story-penelope-builds-penelope, best-possible-penelope-version.

## r14 — the retrospective interface + the subject/object correction (2026-06-02)

Hallie back, driving. "Commit and push, we're doing it honestly; we need a
retrospective interface for review." Pushed r6–r13 to origin (branch + 8 tags).

**Did:**
- **Retrospective interface** (`penelope/retro.py`, `GET /retro`, `GET /retro/{sprint}`):
  a pure read over a sprint's accrued evidence, mapped onto Hallie's Sprint Retro
  Protocol — Hits = "what went well", open Remainders = "what could have gone
  better", commits = the work that perished. `overview()` gives per-sprint counts;
  `for_sprint()` the full ledger. (UI surface left for Hallie's eye; backend verified.)
- **BLOCKED-bug fix → subject/object correction** (Hallie caught it): promoted
  stories were reading as "blocked" on the very remainder they prehend. First fix
  (exclude remainder-targets) was right outcome, WRONG reason. Hallie corrected:
  "remainders ARE salt... kindof... they are Objects... measurements/observations."
  A remainder is an OBJECT — an objectively-immortal datum, salt-by-having-been-
  OBSERVED (you can't un-observe an observation; §4's "being-tested is the fact"
  generalized). So `_target_met` now returns true for kind='remainder': prehending
  an observation is MET-by-being-already-real, never a blocker. The clean line:
  OBSERVATIONS are salt (object-pole); CLAIMS are fluid (subject-pole, the live aim
  a story waits on). (`remainder-is-an-object-salt`, `...because measurements`.)

**Verified (real Postgres):** a story prehending only its origin-remainder shows the
remainder in `met` → do-able (born-from-a-miss, nothing unsatisfied — correct);
s-doable still do-able on real grounds; s-invalid still invalidated on a real
dissolved ground (that path untouched). Retro overview returns per-sprint
stories/hits/open-misses/commits. Recorded a Hit.

**Remainders of r14:** the retro UI (the actual review screen) is unbuilt — only the
backend ledger + endpoints exist; needs Hallie's eye for the felt review surface.
Hits aren't yet shown in the retro's object-pole the way remainders are (hits are
listed but not modeled as prehendable objects in rerack — symmetric treatment
deferred).

**Serves:** story-reconcile-reflow, sprint-grief-structure, story-penelope-builds-penelope,
  best-possible-penelope-version. (retro serves the Sprint-Retro-Protocol story.)

## r15 — the standing spatial grammar (up=future, down=origin) (2026-06-02)

Hallie, reading the focus graph: "the arrow is misleading; I expect the top of the
screen to be the future/ideal." Then the deeper thread: a remainder can ALSO prehend
a FORMER story it observed, which perishes into a new story — the remainder is the
HINGE of the perishing (s5: remainder/hamartia on the supersedes transition).
(`remainder-is-hinge-of-perishing`.)

**Did:**
- **Standing spatial grammar** (focus view): UP = future / ideal / the lure; DOWN =
  origin / past / the actual. Position reads the story, not the arrows. A prehended
  node is placed by what it IS to the story — a LURE it aims at (sublime/horizon,
  version/Best-Possible, a feature it needs) floats UP; an ORIGIN it came from (a
  remainder it was born from — an observation, the past) sinks DOWN with the
  commit-events. Axis labels added ("↑ future · the lure" / "↓ origin · the actual").
  Matches the gravity field convention (heavy/past sinks, lure rises).

**Verified (eye + Postgres):** the rerack/badge fixes from r14 confirmed on the
board (promote-prehends-remainder stories read ▶ ready, not blocked; blocked badges
read human content). **NOT eye-confirmed:** the focus modal rendering the new axis
(automated click on See-as-graph missed after a board re-render) — left as a
remainder for Hallie to confirm.

**Serves:** story-unified-card-modal, story-penelope-builds-penelope,
  best-possible-penelope-version.

## r16 — the dual-glyph prehension edge (the trick) (2026-06-02)

Hallie, on the prehension arrow: action (prehension, subject->object) and movement
(the datum flows back into the prehender) are OPPOSED directions; instead of picking
one, render both in one mark.

**Did:** dual-glyph prehension edge. The line runs subject -> object (action). A DOT
marks the subject end; a TRIANGLE marks the object end — BUT the triangle POINTS
OPPOSITE the body, back toward the subject ("the trick"). So PLACEMENT (dot->triangle)
= direction of action; POINTING = direction of movement (datum flows back into the
prehender). Body advances, head recoils. ●─────◀ . Applied to both the gravity field
and the focus graph; perished-from lineage keeps a plain forward arrow (a movement,
not a prehension). Standing spatial grammar (up=future/down=origin) from r15 retained.

**Verified:** syntax-clean, page serves. NOT eye-confirmed — the gravity field /
focus modal would not open under the automation harness (synthetic clicks miss the
view toggle). Reasoned-correct (path tip faces source side, refX anchors at object
end) but flagged as a remainder for Hallie to confirm by eye; if the triangle points
wrong, flip the path tip on preTri/fpreTri.

**Serves:** story-unified-card-modal, story-penelope-builds-penelope, best-possible-penelope-version.

## r17 — locality of legibility: the glyph reads on the projection (2026-06-02)

Hallie, watching the render: the back-pointing-triangle wasn't reading right
(triangles on the Horizon pointed OUT). Claude started marker-path surgery; Hallie:
"you're overcorrecting — just flip A and B on the renders." It was a one-line
source/target swap, not marker surgery.

**Did:** flipped source↔target on prehension/lure edges in both the gravity field
and focus graph (perished-from lineage left as-is — already movement-direction). The
dual-glyph markers are unchanged; only which end is start/end flipped. Result: the
triangle now sits ON THE PROJECTION (Hallie's precise word — every board node is a
projection, r9), and looking LOCALLY at any projection you can read the direction of
the lure as it bears on that projection — without tracing the whole edge end-to-end.
LOCALITY OF LEGIBILITY (`glyph-locality-of-legibility`): the glyph carries its
meaning at the node boundary, not only along the line.

**Verified:** Hallie confirmed by eye, live (the automation harness can't open the
graph views; her real contact IS the verification — the centaur loop as designed).

**Serves:** story-unified-card-modal, story-penelope-builds-penelope, best-possible-penelope-version.

## r18 — unify edge rendering (one EDGE fn) + back-pointing triangle + the Sublime Lure (2026-06-02)

Hallie: the sub-view (focus) arrows were the wrong way round vs the field — "and
why do we have different rendering logic here, that's a remainder." The duplication
WAS the bug-generator.

**Did:**
- **ONE shared edge renderer** (`EDGE` = {defs, flip, draw, tick}) used by BOTH the
  gravity field and the focus graph. Single source of truth — the two views can no
  longer drift (this is what "least code possible / loosely coupled" looks like in
  practice; see the Sublime Lure below). Removed the duplicated per-view marker
  defs, flip logic, and tick/clip code.
- **Back-pointing triangle** in the one `EDGE.defs`: tip toward the source, anchored
  at the head end, so on the projection the arrow points BACK along the edge = the
  direction of the lure/movement (Hallie: "arrow points opposite LURE"). Fixed once,
  fixed everywhere — the payoff of the unify.
- **The Sublime Lure** Hallie asked for: `sublime-least-code` ("Code can be updated
  by changing the least code possible") — kind=sublime, locked, ∞ mass, the
  never-reachable maintainability horizon — and its matching reachable story
  `story-loosely-coupled` ("Code is easily updatable and loosely coupled"), both
  spoken-from `frame-developer-maintainer`; the story lures-toward the sublime.
  (Meta: this very rotation — extracting EDGE — is work toward that lure.)

**Verified:** syntax-clean, serves; the Sublime Lure + story + frame created and
wired in Postgres. Arrow-direction confirmation is HALLIE'S eye (harness can't open
the graph views) — both views now share the one renderer, so her one look covers both.

**Serves:** story-unified-card-modal, sublime-least-code, story-loosely-coupled,
  story-penelope-builds-penelope, best-possible-penelope-version.

## r19 — let the graph breathe: rect-collision, scroll, green stars (2026-06-02)

Hallie's three layout remainders (over-constrained force view) + two ontology ones
(features point straight at the Event Horizon; Sublime conceptions are green lights).

**Did (layout, in the shared EDGE/sim code so both views get it at once):**
- **Rectangular collision** (`rectCollide`): pushes apart nodes whose w×h boxes
  overlap, along the smaller-overlap axis — replaces the circle collide that left
  wide cards' corners overlapping ("without card collision doesn't work").
- **Removed the viewport clamp**; SVG sized to a VIRTUAL canvas larger than the
  screen, container scrolls — the graph spreads to natural size instead of being
  crushed into a box ("forcing it into an on-screen box is over-constrained").
- **Gentler positional/link/charge forces** so link-pull no longer packs into
  overlap ("force along lines only ends up with overlap").
- **Green stars**: Sublime conceptions (kind=sublime) render as a green star ✦ (the
  receding green light / The Star tarot) — Hallie: "Sublime conceptions are green
  lights … that recede before us until we realize they were never the true goal."

**Recorded as soil (ontology, for a later rotation):** `sublime-conceptions-are-
green-lights`; and the remainder that too many features point DIRECTLY at the global
Event Horizon rather than to their own feature-level green light (a missing layer of
mid-level lures).

**Verified:** syntax-clean, page serves, board healthy (the new story-loosely-coupled
shows In Progress, human badges, no console errors). NOT eye-confirmed: the gravity
field + focus render (scroll / rect-collide / green star) — the harness won't open
the graph views; HALLIE'S eye closes it. focus-modal SVG scroll is best-effort CSS,
also unconfirmed.

**Serves:** story-unified-card-modal, story-penelope-builds-penelope, best-possible-penelope-version.

## r20 — deterministic tiered layout for the field (force may not be the vibe) (2026-06-02)

Hallie: "THIS method of force direction may not be the vibe" + the working note that
talking-through-a-prototype-via-remainders (recoverable error, less preamble) gets
there quicker. So: stop asking, just build the plausible thing, let her react live.

**Did:** replaced the gravity-field d3-force sim with a DETERMINISTIC tiered layout
(`tierLayout`/`tierRank`). Nodes rank onto the future↔past axis — sublime/green-stars
(top) → versions → user-stories → artifacts → bare propositions → remainders &
commit-events (bottom) — and lay in stable horizontal bands, centered, spaced. Position
MEANS something (the standing grammar), stable, no jitter/escaping/tuning. Edges drawn
once via the shared EDGE (no animation loop). SVG height grows to fit; page scrolls.
(Patched the prior force escape first — range-capped charge + firm centering — then
swapped to tiers.) Focus sub-view still force for now; port if the tiers read right.

**Verified:** syntax-clean, serves. The layout vibe is HALLIE'S eye (harness won't open
the field). Recoverable — git is the undo if tiers aren't it.

**Serves:** story-unified-card-modal, story-penelope-builds-penelope, best-possible-penelope-version.

## r21 — dependency-graph layout + the practice running itself (2026-06-02)

Hallie: "think: dependency graph" — and two meta-Hits about HOW we're working.

**Did:** replaced the kind-based tiers (and the escaping force sim) with a real
DEPENDENCY-GRAPH layout (`dependencyLayout`): rank each node by dependency depth
(longest path along prehension), lay ranks as rows that FIT THE WIDTH (wrapping a
rank if it overflows), grow height + scroll vertically. Deterministic one-shot solve;
position means the dependency axis (= future↔past); sublime pinned to the top rank.
Fixed the missing-arrows bug (resolve link endpoints to node objects — no force sim
to do it). Edges drawn once via the shared EDGE.

**Two Hits about the practice itself** (the joy-engine apropos of nothing but the
good perceived):
- When the sprint bar looked a mess mid-task, Claude dropped it as a REMAINDER (the
  backlog-equivalent) instead of yanking off the current aim — the tool's discipline
  become the working muscle. (`hit-the-system-working`)
- The Hit system got used purely because a good thing was perceived, no feature/test
  justifying it — the grief-engine's true inverse, noticing-the-good for its own
  sake. A ledger with a soul. (`hit-and-the-hit-system-got`)

**Verified:** syntax-clean, serves. Dependency layout vibe is HALLIE'S eye.

**Next (Hallie's call):** RETROSPECTIVE + re-think the sprint plan — read the
accrued Hits/Remainders across sprints and re-rack. (sprint-bar-mess remainder
converges here — the bar is how you navigate the plan.)

**Serves:** story-unified-card-modal, story-penelope-builds-penelope, best-possible-penelope-version.

## r22 — RETROSPECTIVE + re-rack the society from real grief (2026-06-02)

Hallie: "after this, retrospective and think through the sprint plan." Ran the retro
(read /retro + Hits + 31 open Remainders), then re-racked — because the r9 society was
theorized before nearly all the real contact.

**Retro read:** 17 Hits (the ontology kept paying out; the practice ran itself —
remainder-discipline, hit-for-its-own-sake). The misses CLUSTER hard in graph-view
legibility (force/layout/arrows/sprint-bar) + an honesty gap (the harness won't open
the graph views, so 'built-unconfirmed' remainders piled up). Backend solid; visual
feel is where the grief is.

**Re-racked (in the tool):** superseded the 5 stale r9 sprints (perished to salt),
created a fresh 6-sprint SOCIETY from the 31 real remainders, each prehending its
predecessor, and WIRED all 31 remainders to their new sprint (story prehends
remainder). Society:
  1. The Graph Reads True   (CURRENT — the dominant ~17-remainder cluster:
     deterministic layout vibe, sprint bar, card-modal, gravity legibility, drag/toggle)
  2. The Human Signs        (lock/unlock + sign-off + accounts/login — the salt boundary)
  3. Confirm the Chain      (make remainders-perished-into-features visible/provable)
  4. Mid-level Green Lights (features lure toward feature-level Sublimes, not the one Horizon)
  5. Many Worlds            (projects-as-horizons; sprints cross-cut projects)
  6. New Primitives         (Worry = a projection of a remainder to avoid; reflow reconciliations)

**Verified:** the re-rack is in Postgres (fresh society, 31 wired, current set);
recorded the retro as a Hit. The plan rearranged itself from observed misses —
story-penelope-builds-penelope, literally.

**Serves:** story-penelope-builds-penelope, best-possible-penelope-version, the fresh society.

## r23 — sprint≠version, and the process society gets a horizon (2026-06-02)

A PLANNING rotation (no app code) — Hallie steered me back after I derailed into a
graph-fix mid-re-plan (caught + logged as a process-remainder; the discipline isn't
automatic).

**Did (ontology + plan):**
- **sprint ≠ version**: VERSIONS are societies of the PRODUCT (cuts of the built
  thing); SPRINTS are societies of the PROCESS (time-windows of work). Added
  kind='sprint' (constraint migrated), moved 14 sprint-* rows version→sprint. A
  sprint --produces--> a version (two intersecting lineages). The board organizes
  against SPRINTS (the doing).
- **The process society gets a horizon**: added the horizon-end sprints —
  **Some Future Sprint** (near haze; concrete future sprints coalesce out of it as
  projections) ◀ **Connecticut** (near backlog) ◀ **New Jersey** (far/unseen). This
  COLLAPSES the r7 backlog-tiers into sprints (least-code lure): everything is
  which-sprint. A remainder reaches a sprint only through its solution-story
  (remainder→promote→story→plans→sprint); objects don't get sprinted directly.
- Perished the stale r9 sprints + the w23/24/25 test fixtures → the active society is
  a clean chain: graph-reads-true(CURRENT) → human-signs → confirm-the-chain →
  green-lights → many-worlds → new-primitives → some-future → connecticut → new-jersey.
- Added Hallie's keystone story to the current sprint:
  **story-sprint-view-legible** — "Sprint view is clearly and intuitively legible to
  humans AND AI familiar with sprint tools like Trello" (unifies legible=testable +
  the Trello scaffold; prehends the sprint-bar-mess + graph-hard-to-see remainders).

**Soil for the current sprint (NOT built — captured mid-plan, correctly):** git-
branch-history lane layout (Claude's gut; deterministic, width-bounded, elbow edges)
for the graph; filters; and `legible=testable` (a width-bounded view is verifiable by
both human and Claude, closing the false "doesn't render" honesty-gap).

**Serves:** story-penelope-builds-penelope, story-sprint-view-legible, best-possible-penelope-version.

## r24 — Graph Reads True: the width bug (legible = testable) (2026-06-02)

Working the current sprint. The keystone: the graph was never broken — it was 3864px
wide in a 1392 viewport (2.8× off-screen), and Claude kept logging that as
"doesn't render / unverified by my eye" (false negatives, Hallie's legible=testable
remainder). Diagnosed via JS inspect: 113 nodes / 114 edges rendering fine, just
unshowable.

**Did:** bound the field width to the actual container (W = parent.clientWidth − 24,
min 640), wrap the dependency layout into that width, grow height + scroll vertically.
Now 1368 ≤ 1392 (fits:true). **Verified by Claude** (JS dimension check + screenshot)
AND legible to the human — legible=testable made literal; the honesty-gap closed.

The dependency layout reads: the process society chains top→bottom (New Jersey →
Connecticut → Some Future Sprint → New Primitives → Many Worlds → Human Signs → …),
SPRINT stereotype bars (the sprint≠version split visible), dual-glyph arrows, perished
r9/test sprints as salt.

Rested 7 remainders into story-sprint-view-legible (the whole width/off-screen cluster
+ the "Claude mis-sorts usability as render-bug" meta-remainder). Recorded the Hit.

**Still open in this sprint:** sprint-bar mess; sprint-toggle-no-board-change;
card-modal/gravity-click-detail; within-rank crossing-minimization; the git-history-
lane styling (my gut, deferred — the width-bound dependency layout is legible enough
to land the keystone now).

**Serves:** story-sprint-view-legible, story-penelope-builds-penelope, best-possible-penelope-version.

## r25 — Graph Reads True, cont.: sprint bar + horizon-to-top (2026-06-02)

Working the sprint via JS-inspect verification (legible=testable lets Claude confirm
each fix). Three landings + two precise diagnoses:

- **Sprint bar restored**: the r23 kind=sprint migration had silently broken /sprints
  (sprints.py still filtered kind='version' → 0 chips). Fixed the 4 filters to
  kind='sprint' AND excluded perished (salt) sprints → clean 9-sprint live society
  renders (verified: 9 chips, the real chain). Closes the sprint-bar-mess (chips
  render + clutter gone).
- **Event Horizon hamartia** (Hallie): it sorted to the BOTTOM — everything prehends
  INTO it (deepest rank), and the pre-invert sublime-pin got flipped. Fixed: pin
  sublime to band 0 (top) AFTER the invert. Verified horizonY=50=topmost. Refinement:
  the bounds-of-the-knowable lure ALL into it but IMPLICITLY — via position + transitive
  edges, drawing only real lures-toward (114 edges / 113 nodes = signal not noise, not
  one-line-from-everything). Mid-level-green-lights (later sprint) gives features
  nearer lures.
- **Diagnosed (not fixed)**: sprint-toggle-no-board-change — the aim board buckets via
  /board by the CURRENT sprint and ignores the per-sprint LENS; only the lanes view
  respects it. Recorded precisely for in-sprint fix.

Rested: sublime-in-the-middle, sprint-bar-mess, vague toggle remainder. Recorded the Hits.

**Hamartia logged (Hallie's word):** graph view + sub-graph use DIFFERENT layout
engines (field=deterministic dependencyLayout, focus=d3-force) updated separately —
the r16/r17 drift pattern one level up (edges unified r18, layouts not). Port focus to
the shared layout to close it.

**Serves:** story-sprint-view-legible, story-penelope-builds-penelope, best-possible-penelope-version.

## r26 — the fishing-lure: arrow direction settled (+ the hook) (2026-06-02)

Hallie smelled the prehension arrows still wrong (after ~6 flips across r16-r19). The
metaphor that settled it: a FISHING LURE. The luring SUBJECT casts a line toward the
OBJECT it lures; DOT at the caster (subject); the TRIANGLE is the HOOK at the object
end, pointing BACK toward the lure (subject). ●────◁

**Did:** EDGE.flip now draws subject→object (NOT inverted — the cast); dot at subject,
back-pointing hook at object. Added a literal fishing-hook glyph (barb + curved shank,
point pushed out — "spicy"). Verified BY COORDINATES via JS: the Event Horizon (object
of lures-toward) is at the HOOK end with the hook pointing back at the story-caster —
the opposite of the pre-fix dot-on-horizon. Reasoned + data-verified, not guessed.
Two Event Horizons pinned top (the-sublime + sublime-least-code), society chains down,
no console errors. Rested the arrow-opposite-lure remainder.

**This closes the long arrow-direction saga** (r16 back-triangle, r17 A/B flip, r18
unify, r19, r25 smell) — the fishing-lure is the stable mental model, and JS-coordinate
verification (legible=testable) replaced guess-and-flip.

**Serves:** story-sprint-view-legible, story-penelope-builds-penelope, best-possible-penelope-version.

## r27 — the Horizon only lures; the cascade Event-Horizon → sublimes → projections (2026-06-02)

Hallie, after the fishing-lure fix: the Horizon was still wrong — "you can't lure the
sublime; the sublime IS the lure." It should ONLY lure (outgoing), never be prehended
(§2, gathers nothing).

**Did (ontology):**
- Flipped every edge where a sublime was the OBJECT → sublime as SUBJECT. lures-toward
  (story→sublime) became `sublime --lures--> story`; held-alive-by became
  `sublime --holds-alive--> art`. Sublimes now have 0 incoming live edges (verified).
- **The cascade of lures** (Hallie): minted ONE `event-horizon` (kind='event-horizon',
  locked, ∞ — the singular bound of the knowable) at the top; it `--lures-->` the
  SUBLIMES (the mid-level green lights, e.g. sublime-least-code, the-sublime); they
  `--lures-->` the finite PROJECTIONS. Three tiers: Horizon (1) → sublimes (many) →
  projections. **This answers the 'too many features point directly at the Event
  Horizon' remainder** — features point at their nearer sublime now (rested it).
- View: event-horizon = the bar (band 0, top); sublimes = green stars (band 1);
  projections below by dependency depth. Verified by data (eventHorizonY=50 above
  sublimes=136, ehAboveSublimes=true) and eye: one Horizon bar, two green-star sublimes
  with `lures` edges hooking back up at it, society below. No console errors.

**Serves:** story-penelope-builds-penelope, story-sprint-view-legible (a Green-Lights
preview), best-possible-penelope-version.

---

## ▶ NEXT SESSION STARTS HERE (landing pad, written 2026-06-02 pre-compaction)

**Resume:** open the app (`PENELOPE_DATABASE_URL=postgresql://penelope:penelope@localhost:5432/penelope`,
`uvicorn penelope.app:app --port 8011`), then **`GET /rerack` + `GET /retro`** to read the
live plan — the graph IS the memory. Branch `penelope-r6-web-view-and-renames` (r6→r27,
all tagged, pushed). NOT merged to main yet.

**Verification trick that works (legible=testable):** the harness can't reliably *click*
the graph views, but `mcp__claude-in-chrome__javascript_tool` can drive + inspect them
(`document.getElementById('view-field').click()`, read SVG dims/markers/coords). The
field must be WIDTH-BOUNDED (≤ viewport) or it renders off-screen — that was the whole
"doesn't render" false-negative. Verify by coordinates, not feel.

**Current sprint = The Graph Reads True.** Keystone (story-sprint-view-legible) largely
landed. Open do-able-now, all precisely diagnosed in the graph:
1. **sprint-toggle-no-change** — the aim board (renderAimBoard / `/board`) buckets by the
   CURRENT sprint and IGNORES the per-sprint LENS; only the lanes view respects it. Make
   the board respect LENS.sprint.
2. **split-layout-engines hamartia** (Hallie) — field uses deterministic `dependencyLayout`,
   focus still uses d3-force + renders only `sublime` (not `event-horizon`). Port focus to
   the shared layout so they can't drift (r18 unified EDGE; layout still split).
3. **card-modal / gravity-click-detail**.

**The society (process):** graph-reads-true(CURRENT) → human-signs-2 → confirm-the-chain →
green-lights → many-worlds-2 → new-primitives → some-future → connecticut → new-jersey.
sprint≠version (kind='sprint' vs 'version'); CT/NJ ARE sprints (a remainder reaches a sprint
only through its solution-story).

**The lure cascade (r27):** ONE event-horizon (top, only lures) → sublimes (green stars,
mid-level) → finite projections. Arrow = fishing-lure: dot at caster (subject), hook at the
lured-thing (object) pointing back. Up=future/lure, down=origin/past.

**Still structurally HALLIE'S (don't build without her):** lock/unlock + sign-off (the salt
boundary, The Human Signs sprint). And `docker compose up` still unverified (no Docker here).

## r28 — The Perfect Version of Penelope; sublime scope is implicit (2026-06-02)

Continuing the lure cascade (post-Horizon-only-lures):
- **The Perfect Version of Penelope** (`sublime-perfect-penelope`): the per-repo
  PRODUCT green light — Event Horizon lures it; it lures story-ithaca-builds-ithaca.
- **Cross-repo PRINCIPLE sublimes** (Hallie correction — these aren't Penelope-product
  ideals): least-code / loosely-coupled are PRINCIPLES that lure across ANY repo. So
  the sublime tier forks: per-repo product-sublimes (Perfect Penelope, Perfect ALIGN…)
  + trans-repo principle-sublimes. Both lured by the one Event Horizon.
- **Scope is IMPLICIT** (Hallie: "do you need the tags or are they implicit in the
  prehension"): I'd added scope-* tag nodes — substance-smell. Removed them. A sublime's
  scope is READ from what it lures (per-repo if its lured projections live in one repo,
  cross-repo if they span repos). Storing the category violates no-copula. (Self-
  applying: the least-code sublime, modeled with least nodes.)

**Soil for the Graph-Reads-True / Green-Lights sprints (graph edges, NOT built):**
- `full-lure-cascade`: the spine is Event-Horizon → sublime → finite-sprint → user-
  stories it prehends → features they prehend → hamartia/remainders THOSE prehend.
- `hamartia-render-problem`: remainders/hamartia are ACTUAL PAST EVENTS, so on
  up=future/down=past they belong at the bottom (origins) — but features (mid) prehend
  them, creating a mid→past edge. Render them as past/origin (pulled-FROM), distinct
  from the lure-flow above (pulled-TOWARD). Open rendering-design problem; don't rush.

NOTE: the `edge` register CLI started rejecting `edge add` this session (frame intact,
orient works) — the qigong-graph soil for r28 is captured HERE + in Penelope's own
Postgres graph (the durable record) instead.

**Serves:** story-ithaca-builds-ithaca, story-sprint-view-legible, best-possible-ithaca-version.

## r29 — the Sprint view: the data reframed into the society (2026-06-02)

Hallie, seeing the gravity field: *"I want a sprint-expanding view — a full reframe of
the data into the versions and sprints ontology."* One remainder: *"Updating to visible
and bulkheaded by per-sprint view use case."* Then the paradigm move: *"rerack the
sprints to make this the next sprint and then do it."* — Penelope plans its own next step.

**The reframe (new 4th view, `Sprints`):** vertical BANDS, future/haze at top →
**current** → past at bottom (the graph's up=future/down=past grammar, on one axis).
Each band is a **BULKHEAD**: its own planned stories, sub-grouped by rerack VERDICT
(do-able / concrescing·blocked / open), sealed from the others. Reuses `cardEl`,
`stateOf`, `/view/sprint/{slug}` — one live read, no stored status. Haze sprints
(Some Future / Connecticut / New Jersey) pinned to the top, dashed, receding.

**The honesty catch (verified by coordinates, not feel):** first cut seated CURRENT at
the FLOOR — because it was created first and *nothing has perished to salt*, so in lived
time there was no past; everything was future-ward of now. I flagged it rather than fake
it. Hallie's call: don't patch cosmetically — **make the fix the next sprint.**

**Rerack (in-paradigm):** minted `sprint-now-reads-as-now`, chained `--prehends-->
sprint-graph-reads-true` (**the sprint society's FIRST real edge** — until now
`nSocietyEdges: 0`), set it current, promoted the floor-remainder
(`rem-sprint-view-seats-current-at`) into `story-sprint-view-seats-current-at` (kind=story:
new clarity, not a bug), planned it onto the new sprint. THEN built under it.

**The pivot:** anchor on CURRENT, not created-order — every live un-perished sprint that
isn't current is *planned-toward-but-unreached* = future = ABOVE. Current pulled to the
bottom of the live stack; a **NOW-line** horizon drawn beneath it; an empty **past-void**
("no sprint has perished yet — the past is empty") below that, so now pivots to the
visual middle even with nothing behind it. Verified: `curTop < nowTop < voidTop`.

**Hit recorded:** `hit-sprint-view-lands-vertical-bands` confirms the story landed —
joy logged for its own sake, the loop closed in its own terms.

**Serves:** story-sprint-view-seats-current-at, story-sprint-view-legible,
sublime-perfect-penelope. (`legible = testable` honored: drove + inspected via JS
coordinates, never trusted the eye.)

[CORRECTION, recorded r30:] "the society's FIRST real edge / nSocietyEdges:0" above was
wrong — the LIST view's `/sprints` payload carried no prehension edges, so my inline check
saw zero. The society in fact already held 15 sprint→sprint `prehends` edges (visible once
r30 read `/prehensions`). The miss: I judged the society empty from a view that didn't
carry the edges, not from the graph. Left here as salt — a recorded misread, not edited away.

## r30 — the gravity field IS the society: sprint-stratified layout + re-seriation (2026-06-02)

Hallie, on seeing the list-view Sprints: *"OH I WAS imaging the GRAPH ITSELF was organized
by sprint-ish."* Then precisely: *"Later sprints are above their versions are above the
user stories and features that correspond … are prehended into them … are above the
previous sprint and all its."* — not a new screen; a RELAYOUT of the gravity field.

**The new field layout (`sprintStratifiedLayout`, REPLACES `dependencyLayout`):** the
vertical axis IS the sprint society + the lure-cascade depth, unified. Top→bottom:
✦ Event Horizon · sublimes → [latest sprint stratum] … [earliest] → ◇ hamartia/remainders
(past actual events, the origins everything grounds on). Within a stratum, a node's depth =
its **prehension HOP-DISTANCE from the owning sprint** (BFS from each sprint along its
edges). So sprint→version→story→feature ordering EMERGES from live edges — handling
Hallie's cases (multi-version sprints, version-less stories, unassigned stories) without a
hardcoded ladder. Endpoints (Hallie): horizon/sublimes float above the topmost sprint;
hamartia sinks below the earliest.

**TIME is not a thing — SERIALITY is** (Hallie, mid-build, naming a substance-smell I'd
leaked): I'd tie-broken stratum order by `created_at` (the API list index). Cut it. Strata
order from the SOCIETY's arrow of seriality ONLY: each sprint `prehends` its predecessor;
seriality-depth (predecessors-behind-it) = position on the arrow; deeper = later = higher.
Unseriated sprints are genuinely unplaced (depth 0), not slotted by any clock. No timestamp
anywhere in the layout.

**Re-seriation (the fix was in the DATA, not the renderer):** the deposited chain was
stale — it made haze (New Jersey) the deepest, sorting it above the current sprint, and
left two tangled lineages + salted orphans. Hallie's call: re-lay the edges. Dissolved all
15 stale sprint→sprint `prehends` edges, inserted ONE corrected arrow of seriality covering
all 18 sprints (haze NJ→CT→some-future at the head/top, then now-reads-as-now, then
graph-reads-true and the worked past trailing down through the salted sprints to w23). Done
in Postgres in one transaction (dogfooding — no edge-delete API exists; dissolution =
`dissolved_at`, the §-faithful way; `ON CONFLICT … DO UPDATE SET dissolved_at=NULL` revives
a returning triple). Verified by coordinates: horizon(50) → NJ/CT/some-future →
now-reads-as-now(532) → graph-reads-true(732) → … → remainders(floor).

## r31 — projections render with FUZZ: fidelity = how-actual (2026-06-02)

Hallie: *"Ideally our projections can start to be different levels of 'Fuzz'."* A
projection's render FIDELITY = how actual/grounded it is. Crisp = near-actual; haze =
speculative. The apophatic horizon rendered honestly — you literally can't see the far
projections clearly because they aren't clear yet.

**`fuzzOf(p)` ∈ [0,1], from what the graph ALREADY holds** (Hallie's pick: phase +
grounding, no new data): phase sets the base (salt/locked 0 = crisp, fluid 0.4, volatile
0.75); low prehension-density adds up to +0.24 (ungrounded = fuzzier); invalidated bucket
+0.15 (leaning on dissolved ground = less real). Lures (horizon/sublimes) stay fuzz 0 —
they recede in POSITION, not focus; the green light is sharp. Mapped to CSS
`blur(fuzz*2.4px)` + `opacity(1 - fuzz*0.55)`; **hover restores full focus** (you can
always look closer at a speculative thing). `data-fuzz` attr makes it testable.
Verified: salt 0–0.16 (no blur), fluid 0.48–0.64 (~1.15px), volatile 0.83–1.0 (~2px+fade),
11 distinct levels (grounding modulates within phase).

**Hit:** `hit-gravity-field-re-laid-as`.

**▶ NEXT LURE (Hallie, teed up):** the FORK primitive — *"we can deal with multiple
possible future fork projections, conflicting realities projections, and plan for — a
stable plan for multiple eventualities."* Forks NEED fuzz (a fork without fuzz is a
contradiction; with fuzz it's a held uncertainty). A projection forks into ≥2
mutually-exclusive futures (rendered soft/hedged); the plan that survives ALL forks renders
as the crisp through-line. Planning-under-uncertainty in the ontology itself, no `is`.
Its own rotation, by Hallie's sequencing call ("commit now, then forks").

**Serves:** story-sprint-view-legible, sublime-perfect-penelope, the apophatic-horizon
principle. (`legible = testable` honored throughout: every claim checked by coordinate/attr,
never by eye.)

## r39 — the dogfood loop: Hallie directs Penelope WITH Penelope (2026-06-02)

The thesis turned real. Hallie drove the build from inside the tool — dropping misses,
handing user stories, catching process drift — and the loop metabolized it. Highlights:

**Built (gravity field → newcomer-legible):**
- r32 fixed the "Gravity field shows the board" bug (body-scoped CSS visibility); graph
  owns the screen (chrome 1546px→48px); blur→shadow-edge.
- r33 newcomer translation layer: Start-here legend, plain edge labels (aims at/planned
  in/builds on), SPRINT/STORY chips.
- r34 cards grow to fit text. r35 sublime sizing + word-boundary ellipsis.
- r36 declogged the sprint selector (405px→79px, short names + horizontal scroll).
- r37 **de-teleologized** the Event Horizon: "The Goal Everything Aims Toward" (telos
  busting in like the Kool-Aid Man, per Hallie) → **"The Event Horizon of the Knowable
  Future"** — an apophatic BOUND, not a destiny. + honest retraction of a misdiagnosed fix.
- r38 one-band-per-sprint-stratum: ribbon 7.6:1 → 4.9:1 (sprint + its stories flow
  left→right across the width).

**Process landings (the real dogfood):**
- "Ideally we don't add to the current sprint." A sprint in flight is a committed cut;
  new misses seriate the NEXT sprint. Hallie caught me panic-doing + adding-to-current;
  the recovery (planning four stories FORWARD onto dogfood-3, not building them) earned a
  Hit — `hit-discipline-held-four-user-stories`. The rerack IS the dogfood working.
- **Remainders are SALT** + **Remainders as OBJECTS**: a Miss is AXIOMATIC — presumed-true,
  revisable, **of the truest class the board can represent** (firmer than a projection or a
  volatile proposition; an observed miss is already-perished fact). So remainders ARE
  propositions, kind=remainder, born phase=salt. The standalone `remainder` table was the
  original sin — it exiled the truest node-class to a side-table edges can't reach (the FK
  `prehension.object → proposition` blocks a story from prehending a remainder directly,
  which is why the proposition-shadow kludge kept fighting). `hit-ontology-landed-a-miss`.

**▶ NEXT SESSION — open lures (seriated, NOT built):**
- `sprint-remainders-as-salt` → `story-remainders-are-salt-propositions`: migrate the
  remainder table into `proposition` (kind=remainder, phase=salt); let stories prehend a
  remainder-as-object DIRECTLY; fix `promote()` to stop stamping volatile. **Deliberate
  migration, concurrent-writer-safe — do NOT do on a loop tick.** This unblocks the
  miss-wiring below.
- `sprint-dogfood-direct-3`: click-a-green-light → focus its lure-subgraph (easy in/out);
  toggle sublime depth; **elide/group runs of sprints into expand/contract placeholders**
  (the principled answer to the ribbon — user-controlled disclosure, not heuristic node-drop).
- `sprint-dogfood-direct-2` open: **By-state view** — DIAGNOSED (`rem-by-state-view-diagnosed-not`):
  it's a strictly-worse Board (dup lanes, not sprint-lensed, all-projects noise); its only
  unique value is the 49 raw Remainders buried as col 4. Fix: make it the REMAINDERS/grief
  inbox, OR lens to current sprint, OR fold it away.
- Negative-valence futures: the Event Horizon also prehends **fears/anti-goals** you steer
  AWAY from (`rem-the-event-horizon-also-prehends`, cf the Worry primitive). Needs a VALENCE
  primitive (avoid-this glyph, lure-away).
- Miss-wiring deferred to after remainders-as-salt: `story-elide-group-runs` should prehend
  `rem-newcomer-delta-the-field-is` (real); re-sharpen `rem-graph-view-is-fine-ok` into a
  precise FILTERS miss; DON'T wire to the internal misdiagnosis note.

**TWO STRUCTURAL FORKS FOR HALLIE (the AI shouldn't decide solo):**
1. **Single `is_current` collision.** Penelope and a CONCURRENT project (a Frankenstein/
   ghost-MOOC grading tool) now share this graph and the one global current-sprint slot —
   they keep flipping it from each other (147→160 props this session, all theirs). Should
   "current" be per-project? Touches both codebases. See [[penelope-concurrent-writers]].
2. The lock/sign-off (The Human Signs) remains **Hallie's to build, never the AI's** (§8).

Loop stopped cleanly (cron d61d0d11 cancelled). The plan records what's done, what's open,
and the open forks — no lies. `hit` for the graceful landing.

## r40 — the postmortem and the strangler-fig spike: the metaphysics outran the schema (2026-06-04)

Hallie called it: *"we're accruing enough hamartia that we should register it, do a
postmortem, and discuss whether we've accrued enough tech debt in the prototype to
dissolve what we've built and start fresh from what works."* Penelope doing to Penelope
exactly what Penelope is for (§5: versioning is perishing; every perishing carries a
hamartia). See `POSTMORTEM-r40.md` for the full evidence.

**The structural hamartia (the load-bearing misses):**
- **The side-table FK wall** — `prehension.object → proposition(slug)`, but `remainder`
  is a separate table, so a remainder *cannot be the object of a prehension*. A Hit can't
  land on a miss; the symmetric Miss can't be modeled. Worked around ~5 builds by promoting
  remainders to stories. The workaround was the smell.
- **Stored modality** — `kind`/`phase` columns ON the node (substance residue); the
  anti-lie guarantee wants modality *read at the prehension*, never stored.
- **Monofile** (penelope.js 1396, app.py 589, penelope.css 543) + **documentation-by-NOT**
  (Hallie crit ×4 each). Ontology landing AFTER the code, repeatedly.

**The decision (Hallie):** CRIT FIRST, then decide — freeze live Penelope green and
demoable, take it to a code review (the tenth, most-unforgiving stakeholder), let the crit
be more evidence before any spike or lock. A nine-advocate stakeholder panel (mama-bear
firm, Strength not Chariot) converged on **C → B**: spike the doubled-datum/edges-not-state
slice; if it dissolves the side-table wall, grieve the prototype into the fresh paradigm
with the salt as seed. The crit landed a cross-team **hit** — an ND designer on the other
team got the process-metaphysics framing (it *clicked* for a substance-native outsider, §11),
and Hallie's boss's independent "Work/Yield = what moves the needle" turned out to be our
Actual-Event/Datum under another name (two vocabularies, one joint — added to the glossary).

**Built — the strangler-fig spike (option C, isolated in schema `spike`):** the one-table
grammar. ONE node-type `occasion` (slug/content/became_by/became_at — no kind, no phase),
ONE edge `prehension` (subject/predicate/object/line/dissolved_at). The FK on `object`
references `occasion`, so a prehension can point at ANYTHING. A CHECK forbids `predicate =
'is'` — the no-`is` rule enforced in the schema itself. Modality READ at-prehension by SQL
resolvers: `phase_at` (density → volatile/fluid/salt, observer-line-relative), `board_card`
(role/yield/contested computed, contested checked FIRST so a landing can't launder a live
miss), `reads_as_open_miss`, `yield_at`, `landings_on`, `prehend`, `dissolve`. 600 occasions
+ 487 prehensions migrated from public.

**THE FIG LIVES** (acceptance test `rem-the-fig-must-live-hallie`, all three verified on
live data): (1) `story-rerack-feels-jittery --prehends--> rem-rerack-flickers` — a prehension
points at a raw remainder, FK wall gone; (2) `hit-rerack-settles --lands-on-->
rem-rerack-flickers` (+3 more) — a Hit lands on a remainder, the symmetric Miss the old
schema structurally forbade; (3) phase computed at the prehension, no stored column. Not a
death-mask (remainders merely moved) — a living branch the old tree could not grow.

**The cutover path DECIDED (Hallie):** NATIVE occasion-grammar, NO compat views. Rewrite
reads + the 18 write endpoints to speak occasion+prehension DIRECTLY so the old vocabulary
(proposition/remainder/hit) is GONE from call-sites, not frozen behind views (which would
re-grow the exact death-mask debt the spike was built to avoid). Most work now, zero
permanent debt. Multi-session, incremental, one endpoint at a time, each verified in Chrome,
`public` kept as the recoverable safety net throughout (supersedes-not-delete, no Year-Zero).
`STRANGLER-BRIEF.md` is the standing mandate. The dissolve LOCK stays Hallie's (§8).

## r41 — the service layer: the cutover keystone, reads complete (2026-06-04 → 2026-06-09)

The native cutover does NOT happen by rewriting inline SQL across ~18 endpoints (that
re-scatters the grammar — the duplicated-logic bug, one level up). Hallie's keystone
(`rem-architecture-hallie-the-keystone`): put **one service layer** between the endpoints
and the storage. `penelope/service.py` — `SCHEMA = "spike"` is the single swap point; flip
that one string (and the write path) and the whole app's grammar flips, no call-site
touched. The spike SQL functions ARE the interface in the DB; the module is the thin typed
wrapper. Grow it one method at a time, each verified before the next.

**Built — the read side, complete:**
- `board(observer)` + `focus(slug, observer)` (the earlier strokes): the board read in the
  one-table grammar; focus DEFINES its center (the sublime it's lured toward, walked up the
  lure-chain) rather than receiving it — a circle is center+radius, not infinite sides.
- `propositions(observer)` — every occasion's board_card, density-first (legacy contract);
  no proposition TABLE, no stored kind/phase. The leaf looks the same; the fig grew.
- `prehensions()` — live_prehension edges (dissolved hidden; currency IS being-prehended).
- `remainders(observer)` — the grief inbox computed live (reads_as_open_miss / contested),
  never a stored resolved flag.
- `hits()` — the lands-on landings, including 4 landing on raw remainders (the symmetric
  Miss made native).

Verified on live spike data: 600 occasions, 462 live edges, density ordering holds, the
symmetric-Miss landings present. `public` untouched; backups dumped + verified first. Hit
recorded in the live plan (`hit-service-py-reads-complete-propositions`, confirms
`story-service-py-reads-done-board`). Tagged `penelope-service-reads-complete`.

**▶ NEXT — open lures (seriated):**
- `story-service-py-writes-wrap-spike`: wrap the writes (`prehend`/`dissolve` +
  record/resolve/promote/plan/aim) through the service, native.
- `sprint-thin-the-endpoints`: point the ~18 endpoints at the service (no SQL in call-sites).
- `sprint-the-swap`: flip `SCHEMA` — the whole app reads the one-table grammar; confirm
  public fully retired from call-sites (`story-retire-public-reads-confirm-no`).
- The frontend (downstream): bespoke pure-TS reactive read-projection layer, ~150 LOC, our
  own grammar (NOT React/framework — they ship a borrowed metaphysics). d3 keeps the SVG.
- The dissolve LOCK and the human sign-off stay **Hallie's** (§8). The AI grows the fig.

---

## r61–r65 — the do-what-thou-wilt loop (2026-06-09, claude-opus-4-8)

The autonomous ~5min loop (LOOP-do-what-thou-wilt.md). Each rotation: read plan from graph,
qigong `edge orient`, agent-frames for the swings, verify by DOM (Chrome), dogfood via API,
backup → commit → push → tag. HANDOFF-for-apprentice.md is the recovery doc; it is current.

**UAT-jank pile (make the tool dogfoodable — Hallie drops misses IN it, not in chat):**
- **r61** #1 — sign-off form contrast (solid bg, high-contrast verdict labels).
- **r62** #2 — auto-verdict: the sign-off form no longer makes her pre-classify Hit/Miss.
  Felt-primary + a quiet two-state did-it-land toggle (default neither = a plain note);
  verdict is READ from the toggle. Felt-with-no-verdict folds into the remainder stream.
- **r63** #5/#6 BACKEND — `all_closures` (the batch board read) now reads the SAME three-state
  model `closure_by_frame` already had: signed / **missed** (= reject-with-hamartia, the
  withheld sign-off, "unfilled ≠ rejected and MUST read differently") / owed. Backend for
  #5/#6 is DONE. The remaining #5/#6 is frontend + a Hallie taste fork (which view surfaces
  owes-signoff; no owes-signoff edges exist live yet). See `rem-finding-r63-re-5-6-the`.
- **r64** #4 — the dead Sprint-view top buttons. The Lens bar is a BOARD control (it filters
  the board's cards); `renderSprintView` ignores the lens, so it sat inert atop the sprint
  view. Hidden in sprints-mode (parity with field-mode r32). The one live need — pick the
  current lure — is re-surfaced via the band-header double-click that was already there.
- REMAINING jank is Hallie's: #3 dropdown (her-eye fork), #5/#6 frontend+view fork.

**Planning-topology pile (PROJECTION layer, lured by `sublime-perfect-sprint-planning`):**
- **r65** `story-nj-ct-are-sublimes` (occasion-typing half) — NJ/CT were slug-named `sprint-*`
  so `_derive_kind` read them as SPRINTS; Hallie's landing says they are SUBLIMES (the root of
  why they "behaved weird"). Became `sublime-nj-all-future` + `sublime-ct-near-future` (slug
  prefix `sublime` → reads sublime); each `--lures--> sublime-perfect-sprint-planning`;
  backward lineage `--prehends-->` the sprint-named predecessors (supersession). Verified live:
  `/focus/sublime-ct-near-future` reads `kind=sublime`. REMAINING half = re-point the 65
  stories that `--prehends--> sprint-connecticut` (CT-as-bucket) into `CT --lures--> story` —
  a DIRECTION call (intentional), deferred to a deliberate signed pass. `rem-finding-r65-re-story-nj-ct`.
- Still lured + open: sprints-precipitate-from-ct, predicted-dates-as-projected-prehension,
  cross-sprint-feature-deps (predicate `depends-on` already in the grammar),
  is-current-is-read-not-stored, planning-topology-is-projection.

**r67–r68 — topology mechanism completed, loop stopped clean:**
- **r67** `story-predicted-dates-as-projected-prehension` — `service.predict_date` + POST
  /sprints/predict-date: `date --predicts--> sprint` (time in the Date, not the sprint shape;
  resolves it's-the-shape-not-the-time). Projection-ness is READ from phase (un-perished =
  projective), never a flag — perished as a method.
- **r68** `story-cross-sprint-feature-deps` — `service.depend`/undepend + POST /stories/depend:
  `story --depends-on--> story`, cross-sprint; dep-graph reads via GET /prehensions (no new
  endpoint). The LAST mechanism door. `planning-topology-is-projection` satisfied in principle.

**Loop stopped here (r68) by design** — the topology MECHANISM is exhausted; what remains is
Hallie's CONTENT (which sprints/dates/deps — aim via the doors) + her taste/lock forks
(is-current measure, the 65 CT-as-bucket edge-flip, UAT #3 dropdown, #5/#6 sign-off view).
The loop did not manufacture content. Full arc + what's-hers: `rem-loop-landing-r61-r68`.

---

## ⚠️ r76 — STRANGLE FREEZE (unplanned NOW event, Hallie-signed 6/9)

Mid-polish, Hallie caught that r71–r75 (Stand Up View, drag-slots, topology controls) were
built into `penelope.js` (the live monolith), not the typed `web/src` strangler. Rather than
defer the strangle as future debt, she made it an **unplanned NOW event**:

- `sprint-strangle-the-monolith-now` BECAME the current cut (precipitated), with 5 work-stories
  (standup.ts + equiv harness, drag-slots, topology, mass-audit).
- **Signed on to the tech debt** (`hit-signed-on-monolith-debt`) — eyes open, not a silent slip.
- **FREEZE**: all 72 open user-stories now `--depends-on--> sprint-strangle-the-monolith-now`.
  Everything else waits; a change in the strangle re-racks all of them. Reverts via `undepend`.
- Also reconciled the sprint-the-board-screen bookkeeping: the `/hits` field is `confirms` (NOT
  `lands_on`) — earlier dogfood hits never landed; re-landed 9 shipped stories, cleared 2 stale
  demo `depends-on` edges. done went 1→10 on that sprint.
- Surfaced (again) that `/sprints/{slug}/current` 500s = the proposition-VIEW-update cutover bug
  = `story-is-current-is-read-not-stored`. Now frozen on the strangle like everything else.

Backups: `db/backups/penelope-spike-r76-{PRE,POST}STRANGLE-*`. Signed event:
`rem-signed-event-hallie-6-9-on`. THE NOW WORK IS THE STRANGLE — do it before any feature work.

---

## r83–r84 — STRANGLE COMPLETE, emergency LIFTED

- **r83** sprint-view (168/0) + focus-view (704/0) → typed slices (2 parallel agents).
- **r84 FINALE** renderField → web/src/fieldview.ts (2318/0 — fully deterministic field, no
  force sim, so almost all pure). + sprintStratifiedLayout (slice-owned).

**ALL RENDER FNS ARE NOW THIN DELEGATING SHIMS.** penelope.js: 2024 → 948 lines, 0 live render
logic. The typed web/src slices (card, grief-inbox, traversal, field-filter, fit, ontology +
the 9 strangled this arc: standup, topology, sprintbar, menus, aimboard, spikeview, sprintview,
focusview, fieldview) own the rendering, each equiv-proven against the monolith oracle.

**emergency-strangle-the-monolith LIFTED**: story-resolve-the-strangle-emergency landed (a Hit
lands-on it), emergency_cost reads resolved:true, features_frozen → 0. The 72 frozen features
are free. The cybernetic loop closed itself: monolith dead → resolver lands → emergency over.

NEXT (post-strangle, now unfrozen): the SPRINT METHOD (rem-sprint-method-hallie-6-9) — stories
prehend concrete artifacts via implemented-by (witness edge, no reflow), + collects for sagas
(mereological 3rd edge family); the enabling fix = predicate-aware prehension_closure
(inertia.py:80). AND the cutover-stragglers (rem-big-hamartia: commit-as-perishing broken since
cutover; assign/set-current/perishing all INSERT the proposition VIEW) = finish-the-write-cutover.

MULTI-AGENT NOTE: the strangle ran 5 rounds; rounds 4-5 used parallel sub-agents (each writing
one .ts slice + equiv harness; parent integrates main.ts serially). It works well; the recipe
is in the perished frame methods. Heredoc commits (git commit -F - <<EOF) silently failed twice
— use git commit -F <file> instead.

---

## r89–r93 — 2026-06-10, fable's first day (the loom, the flock, the cutover closes)

The model under the hands changed (Fable 5); the practice held. Hallie named the tool's
relation to agents: a LOOM, not a harness (sublime-perfect-agent-tasking-loom) — the weaver
sits at it, unweaving is the method. Display word for a miss becomes REMAINDER (story logged
as future, then literally banished to NJ once banish worked — the tool ate its own roadmap).

LANDED (each merged to main, tagged):
- r89 the board stops leaking the test society (plan_only default was False from birth)
- r90 Born Named — every write door takes short_name; reads return it; views recarry it
- r91 Banish Goes Native — banished = lured-by-NJ edge (Hallie cut the predicate); recall
  dissolves; timer deliberately unbuilt (the Return wants to be an encoded future event)
- r92 aim/reflow/create/plan/unassign ported to grammar verbs; ONE marked raw write left
  (set_current → public, waits on Hallie's is-current measure)
- r93 Ask Who Signs — identity modal + localStorage; by:"hallie" hardcode dead; sign-off
  cannot be unsigned; FIELD_OBSERVER unhardcoded too

METHOD NOTES (the day's real findings):
- Zerg economy (agent-frames) ran the whole day: greenlight-is-currency, drones earn, lings
  spend, fired lings deposit nothing. The rate-limit read as metabolism, not friction.
- PARALLEL WEIGHT TEST (Hallie's directive): up to 4 agents writing the live doors
  concurrently — zero door errors, zero collisions. Lings record their own misses/hits.
- Agent-tool worktrees cut from MAIN, not the current branch — brief lings with the base
  stated and have them verify git log before building. One ling burned a full build on this.
- Naming chore: haiku-literal produced truncations-wearing-names (113); detectable by
  content LIKE short_name || '%'; sonnet redo pass cleared all. The glance must be authored.
- RETRO BY PANEL filed in-graph (rem-retro-sprint-what-the-morning-found): converged on
  finish-the-cutover / signature-is-data-integrity / legibility-gates-metabolism.
- Hallie's practice rule: ALWAYS reflow future sprints OUT of the retro (boundary-cheap).

OPEN FOR HALLIE (held, not guessed): drag gesture by hand; is-current measure; Name/Details
vocab rename (after this cut); require-or-default short_name at doors; precipitate-door
surfaces existing cuts; frames-as-observable-edges; polysynthetic prehension (one verb,
qualifiers — feeds three-family-edge-grammar); 65 CT edge-flip; Open Quiet default;
The Sublime Stays build (sprint-stars-and-spread, dep on write-cutover DRAWN).

## r94–r95 — 2026-06-10 afternoon (her hand set the bar; the screen rises to it)

Hallie's by-hand UAT aimed the afternoon: the drag gesture is GREAT (the becoming-slot
survived contact with her mouse) and made the rest feel meh; the screen CONFUSING but
USABLE. Two cuts answered:
- r94 the board stops confusing — lens filter ACTUALLY applies (visible chip + clear),
  Grief-inbox nav wakes, boot/commit failures speak, card overflow guarded
- r95 the becoming-slot completes — Done = inline sign-off with the identity gate,
  Blocked = dep/owed picker, Doing = who; all four slots show the in-between;
  commit settles, cancel snaps; equiv 120/0

RETRO PRACTICE GREW: the DEEP GRAB (Hallie) — every retro trawls the old field for
other fish. First trawl: 5 misses rested with evidence, 2 confirmed fish left on
HALLIE's hook by design (the machine never rests her grief), and the measurement
39/356 open remainders are salt-records-not-grief — the dataset under her inbox
rethink (reimagine, not kill; the deep grief view is its own organ; CT-soon).

Two lineage repairs recorded: builds outran their promotes (who-signs, aim-native) —
stories promoted post-hoc, one mis-aimed resolve dissolved + re-laid. One ling posted
misses through the hits door (re-lined, both true frame-relative). The naming chore:
haiku-literal truncates; sonnet authors; the glance must be authored.

New stars: work-from-the-graph-view; lure INTERFERENCE noted (constructive = build,
destructive = a taste fork lives there — the pattern maps the forks).

WAITS ON HALLIE'S HAND/EYE: the new slots by feel; the 2 Rest clicks at the inbox top;
contrast by eye; salt-record read mechanism; Name/Details rename timing; drag-gesture
on standup proper.

## r97–r100 — 2026-06-10 afternoon II (the Ledger, at the glass)

Hallie's by-hand UAT aimed everything: the grief screen overhaul became THE blocker, was
muslined (third muslin — Ledger/Deck/Rows × Thread/Ribbon/Sentence), she picked LEDGER +
STORY SENTENCE ("the mail client is the good metaphor"), and it landed same-day:
- r97 the grief reads — GET /grief (grouped: ready/fresh/deep/records + band meter),
  GET /remainders/{slug}/lineage, POST not-this (re-lines verb, conservative cut held
  for her review). The records shelf ships EMPTY: her salt-record read, not invented.
- r98 the Ledger — two panes, glance list, Story Sentence composed live off the edges,
  ribbon chips, four verbs (accept-only dies), band meter wearing the governor.
- r99 the lineage arrives — an inverted stale-guard skipped every fresh response.
  FOUND BY EYE IN CHROME after Hallie insisted ("the curl is not doing it"). Policy now:
  ship-verification includes the glass.
- r100 the sublime stays — stars never leave the field; per-card fold chips (her cut,
  supersedes r88 hide-whole-tree); the Ledger claims its column.

BY-EYE FINDINGS the curl never showed: the inverted guard; the band-meter sliver
(#board's lane-row CSS); every Board card wearing its sign-off form OPEN (likely a
large share of CONFUSING); the boot race (nav ignores clicks while ~950 propositions
load); ling test stories shining in the field (the write-test-society fork grows).

HER LANDINGS, recorded: the Golden Zone named and applied (UI verdicts = user's felt
hit:miss in [1/e, e]); All Misses No Signal (the band governs reports AND screens);
Why First (instructions lead with the reason); Rules Are Forms, Testimonies Are Events
(the Quaker process direction, paper brewing); hamartia as negative-prehension-shaped
data-about-a-lure (the salt-record candidate ontology, hers to cut).

OPEN: Open Quiet muslin (field default folded vs visible — not yet made); the board-
earns-its-keep question; per-screen wayfinding (chips aint it); Name/Details timing;
the boot race; glance-column polish.

## r104–r105 — The Wheel for Da Boys (6/10 afternoon, live at show-and-tell)
Donovan (assembled dev) called the cut at 15:05: circular graph, sin outside, elden ring center.
Sprint precipitated, stories promoted from his miss + her fig directive, flock funded on her
"Full Zerg mode?" — hydralisk built the radial mode (155 equiv), zergling built sinpath (12 equiv),
drone re-lined ten June-3/4 hits out of bugfix clothing. r104: the wheel turns, fig newton at
center, eye-verified. Her UAT: whole wheel hard to use, rerender flicker. Pass 2 (her cuts: KEEP
THE CARDS, same code as ribbon, polar projection): built pure (polarProjectLines,
missGatherBearing — "where is the lure?" seats a miss by its gatherer's bearing), but live at
full haze it measured a 42,499px canvas — shell reverted to dots, cards wait on her HYPERBOLIC
rim compression. r105: fig spreads to the ribbon (oracle moved with the module), re-center gated
to mode entry. Sprint CONCLUDED AT ITS RETRO (her new cut: retros close sprints; machine-pace
retros are fable's in her absence). Five elder sprints also concluded; nine records rested; the
wheel's unfinished rides into sprint-consolidate-dev-surface (tomorrow): views consolidation,
graph revisit, maybe the graph THROUGH the focus modal. Her closing pair, both true: "the whole
wheel is the hamartia" + "HIT: it did do what the boys requested."

## r106–r108 + day close (6/10 night) — the Tufte evening
Her ask: what does Tufte want from the graph? All erasures. r106: ~1300 edges to threshold
ink + hover-lit lineage (litLineage, ribbon+wheel), cards de-chromed, ground muted — her hand:
"so much fucking better." r107: nav narrows 7→5 (Board + One-table nixed supersede-not-delete),
Stand Up is home, Rerack answers the hand. r108: the wheel killed-for-now (toggle gone, code
stays), and the oldest jank — every card wearing an open sign-off form — fell to ONE LINE:
.signoff-form{display:flex} out-specified [hidden]; the author's intent restored. Day retro
(panel: newcomer/planner/process): LOAD-BEARING = retro-as-perishing (sprints complete by being
FELT); one-verb grammar urgent (22 live predicates); the panel's correction — 42,499px was HER
HANDS saying no, not a problem awaiting hyperbolic engineering. Band closed 0.62, deepest
in-band all week: 57 hits beside 92 griefs. Tomorrow laid out in sprint-consolidate-dev-surface:
Tufte reading first, cards shed their boxes, graph-through-focus-modal muslin, picker dedup
hunt, views consolidation; held for her hand: one-verb re-aim signature, sublime-stars
direction, board's final fate.

## r109–r112 — the mail finds its room (6/12, fresh-eyes fable + her eye, live)
Fresh instance arrived as the having-slept other side the 6/11 layer asked for. The order
protected the resource: blind muslin FIRST (the one room — rite/mail/thread as one place at
three times of day), naive day plan recorded, THEN the reconciliation read; naive rested into
revised, the gap kept as data. Parallax recorded: the wardrobe never cut the doorway.
- r109 morning: retros performed as her delegate (panel of four lenses, sense of the meeting):
  flesh-the-drag CONCLUDED (her GOOOOOD was the hand the r95 hit waited on); consolidate-dev-
  surface HELD OPEN — re-aiming its volatiles would read her intent on the board fate; dissent
  recorded. DEEP GRAB: drone trawled all 488 open misses; 14 quiet joys rested into their
  landings with commit evidence; the board-fate resolve REFUSED (panel context outranks drone).
  Housekeeping: orphaned 6/11 reorg landed, clobbered .gitignore healed, main fast-forwarded.
- r110 THE LEDGER WENT LIVE (/ledger) — gestures through real doors, six-second take-it-back
  (undo fires BEFORE the door; the record never erases). Then her cuts, rapid: skip is the
  surface verb, THE SHADOW REALM is the place (NJ's supersession completed in code: banish/
  recall/peek aim at the shadow; every surface renamed). THE FORGE CLASS DIED THREE WAYS:
  require-signoff wrote in the owed frame's line (asked_by added, her catch: "some of your
  inputs are signed as me"); the one-room muslin's fake letter wore her real name and forged
  her memory (sample cloth now declares itself); ask… silently defaulted its target to hallie
  (name now required — no silent defaults on people).
- r111 THE MAIL IS CANON (her cut, corrected from my ledger mis-read; re-lined forward, hit
  kept in its frame). /mail = muslin-the-mail cloth + the thread as reading pane (every edge
  a letter: note/line/created_at now ride /prehensions; became_by/at now ride /propositions —
  the dated door landed in passing). Shadow Realm is a folder; yesterday OFFERS its leftovers.
  sprint-the-shadow-work-interface born lured by the realm itself — a snoozed sprint, her word.
- r112 her eye-pass: ROOT CAUSE of "colors are worse" = the palette 404ing under /mail
  (relative hrefs); flow regression = letters boxed instead of on air; both fixed. THE
  ANXIOUS-PLAYTEST LAW (hers, load-bearing): an interface that narrates itself out of anxiety
  collects worse data — snippets/taglines/rail-notes CUT, teaching moved to the moment of
  action. Table + ledger muslins mulched .SUPERSEDED. Paper + dusk display-only twins sewn for
  her leadership fitting, questions folded for after the cold read. HER FIRST REAL VERDICT
  THROUGH THE TOOL: 09:54, did-it on cards-shed-boxes, felt note "this should perish into the
  new view" — the dogfood ate mid-fitting.
OPEN: her gates (adverb set, is-current, clerking approval, board fate, lines-vs-veils —
her scratch doc read, the skip-is-a-veil reading laid); mulch-drone proposals pending;
the walk's mobile office unwired; the 6/12 handoff layer owed at day's end.

## r113–r127 — the afternoon the tool became the table (6/12, fable + her hands, live)
She used the mail AS we built it; every miss arrived through the doors and most were fixed
inside ten minutes. THE COURT REGISTER landed (hers): these are CASES — evidence + precedent
build the case a story is complete, judge rules; LAWS became RULINGS (common law, citable,
overturnable); restorative reading laid (five fits already built, the circle missing). TRUB
is the floor word (fork closed). The forge-class died a fourth time (my "twice" — make it,
take it; then her correction: make-it-take-it is the MALADAPTIVE success loop, re-lined).
- the envelope (subject + growing body + visible ✉ send + trub riders) replaced every tiny box
- verbs split on her body's word: ✓ did it (I did) / 👍 looks right (I approve) / a word…
  (no verdict) / not quite… — all one composite sign-off door; A NOT-QUITE IS AN ANSWER
  (withheld sign-offs quiet the letter: "you said not quite — with the builder"); the quiet
  sinks (heat sort); ask… offers people chips (her in-tool letter to claude, answered + signed)
- THE TRUB WORKFLOW (her ruling): post-hoc stories proposed with met/not-met, she signs the
  STRUCTURE; the birth auto-lays process-trub (the process, never the person) — performed
  retroactively on the day's four builds; three signed by her same hour
- THE IMPORT CEREMONY WORKED (her grant): team sprints 26.05.25 (21 landed w/ the team's own
  done-dates as hits), 26.06.09 (13+2), next (6) — precipitated from CT, dates as predicts
  edges, society chained by prehends, three sublimes PROPOSED (deans-see-clearly /
  extension-runs-itself / the-city-game-teaches); Trello and Penelope hold the same fortnight
- THE PLANS: sprints-as-plans-in-sequence, live (the board's fate executed) — last|this|next,
  detail docks beside the clicked column, drag = re-planning forward (lineage stays), then
  INTEGRATED into the mail as a sliding mode (the rail never moves); walk + ledger went live
  via zerg lings (flush-on-overlap take-it-back, the walk's fix, inherited by the mail)
- light physicality (her grant, no sim): letters settle, landings touchdown once, mass reads
  as ink-weight
- fable's own trub recorded at her invitation (delivery-not-archaeology; a morning rite of my
  own; doors for my hands; peer-user want) — she asked the arm what it needs
OPEN: her ruling on the four structure proposals (three signed); the gates re-presented as
case files (her not-quites asked for their trub visible); mulch clerking session; bearings
drill-down (left rail); shadow folders (not by volume yet); the > arrow word; mine verb fate.

## r128–r130 + the grammar hour (6/12 late, fable at context's edge)
Her rulings cascaded, minutes apart, the CASE FILE finally legible (my trub: she asked three
times before the ask led the letter): THE VERB IS PREHENDS, migration starts there; Whitehead
INSIDE where his word exists, plain words OUTSIDE (reminder text bridges — Appetition
(reaches for it)); the qualifiers are ADVERBS-AS-KEYWORDS, magic-card discipline: FUNCTIONAL
keywords carry rules text the engine honors, flavor is visibly flavor, EXTENSIBLE by case
never speculation; NOT A TAXONOMY — keywords are RECOGNITIONS of behavior already operating
in shadow; keywords COMPRESS LONGHAND (the edge notes are the longhand; mining = deep-grab
over notes; the 22 predicates were premature keywords, hence the zoo's bugs); DATA-MODEL
GUARD: the keyword is READ not stored — keyword-occasions carry rules text, mapping as
edges, no column/enum/FK; overturning a ruling re-reads the graph without touching an edge.
Awaiting only her glance: the five seed minutes + the dark seat's reminder text
(story-origin-for-the-migration-story-story owes her).
Also: STANDING-IN landed beside looking-as (one situate control, two parts — her landing:
both are situated observations, different bits prehended); the TIGHT LOOP experiment
sub-sprint prehends the team fortnight, two cards borrowed across cadence (r130, story-first).
Second trub-workflow performance: four afternoon builds proposed + signed-or-owed;
process-trub cumulative 8 — the pattern is data; STORY-FIRST is the practice now, and the
one-breath start-work door is the proposed cure. Looking-as + screens mulch r129.

## r132–r142 + common — the afternoon the mail became the whole instrument (fable, 6/12 afternoon/evening)
Her feedback drove every rotation, often within minutes of the build: r132 trub-in-thread (her five letters in four minutes — THE TRUB THIS RESTS at the bottom of every reading pane), r133 dealt-with-trub-goes-quiet, r134 the scrap door, r135 drafts-survive-the-weather + the countdown tick tamed, r136 THE COUNTDOWN RETIRES (writes land at once; POST /take-back is a real door; her ruling: the event log puts the old state back, no window), r137 pins + THE COUNTER + the bag + THE VISITING GLASS (?as= — caught its own forge day one), r138 the trinity follows standing-in + the snackbar, r139 THE MIGRATION RITE (comes along / landed / rests), r140 whom-the-grail-serves, r141 the rite holds still + THE BEGINNING door (currency as a read — her society minute), r142 THE NAVIGATOR (browse AND search, prehension-space becauses, the balk at birth) + penelope-common.js organs 1+2 (identity everywhere; three eras of pend found running at once). The drone fleet: deep-grab (4 honest resolves), bag scout (11 bags), DRY scout, build-lings. The first Twelve Angry Sams panel ran her game as agents (sentencing still open). The grief engine designed whole in one evening: Amalgam + FAFO strikes + the Csikszentmihalyi-Shannon band + words-not-washes + the rite enters the grammar (Monday story). Monday's cut (sprint-session-2026-06-15) holds 11 lured stories and names its own ending. Tags penelope/r132..r142.
