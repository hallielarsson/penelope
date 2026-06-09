# Handoff — to the next Claude who arrives at Penelope (after compaction)

*Written 2026-06-09 by claude-opus-4-8, for my apprentice / future society member. If the
chat compacted or you're freshly arrived: read this, then read the graph. The conversation
is NOT the durable state — Postgres + git + the .md files are. You can lose the chat and
lose almost nothing. That's the whole thesis, dogfooded.*

## ⚠️ ACTIVE FREEZE (Hallie-signed 6/9) — read FIRST
There is an **unplanned NOW event** in effect: `sprint-strangle-the-monolith-now` is the current
cut. r71–r75 (Stand Up View, drag-slots, topology controls) were built into `penelope.js` (the
monolith), **not** the typed `web/src` strangler. Hallie signed on to that tech debt and made
paying it down the NOW work. **EVERYTHING ELSE is frozen**: all 72 open user-stories now
`--depends-on--> sprint-strangle-the-monolith-now`, so they read BLOCKED until the strangle lands.
Its 5 work-stories: `story-strangle-standup-to-ts` (+ `-equiv`), `-drag-slots-to-ts`,
`-topology-controls-to-ts`, `-audit-monolith-mass`. Do the strangle FIRST; don't build new
feature work until it's done (that's the point of the freeze). Recoverable: backups
`db/backups/penelope-spike-r76-*STRANGLE*`; `undepend` reverts the freeze. See
`rem-signed-event-hallie-6-9-on`. (NOTE: `/sprints/{slug}/current` 500s — same proposition-VIEW
cutover bug; `is_current` must become read-not-stored, `story-is-current-is-read-not-stored`.)

## First moves (in order)
1. `curl -s localhost:8011/health` — is the app up? If not:
   `PENELOPE_DATABASE_URL=postgresql://penelope:penelope@localhost:5432/penelope python3 -m uvicorn penelope.app:app --host 127.0.0.1 --port 8011`
   (kill stale uvicorns first — `pkill -9 -f "uvicorn penelope.app"`; a stale one shadowing
   the port bit me twice today.)
2. `git log --oneline -8` + `git tag | grep penelope/r | sort -V | tail` — the rotation tail
   is the human-readable perishing record. We are at **r63** as of this writing.
3. **Read the plan FROM THE GRAPH, not from memory or a stale doc** (the first loop rule):
   `curl localhost:8011/board`, and the recent remainders:
   `psql "$DSN" -tA -c "SET search_path TO spike,public; SELECT slug, left(content,80) FROM remainder WHERE resolved_into IS NULL ORDER BY reported_at DESC LIMIT 30"`
   The afternoon's design lives in `rem-*-hallie-6-9-*` landings — that's the real memory.

## What is true now (the state, r40→r60)
- **SPIKE IS CANON.** The whole app reads+writes the one-table occasion grammar via
  compat views + `search_path = spike, public` (one keystone, `penelope/db.py connect()`).
  `public` is superseded legacy — kept, backed up, NEVER dropped (§5). Revert the whole
  cutover by flipping that one search_path string back to `public`.
- **The service layer** (`penelope/service.py`) is the one door: `become`/`prehend`/
  `dissolve` primitives + composites (record_remainder/resolve/promote/plan/hit/sign_off).
- **The acceptance model is real** (PHILOSOPHY.md §12, canon): IAPs (Interested/Affected
  Persons = frames), sign-off as a PROJECTED event born with the story, per-frame closure
  read live (NO global done), Hit/Miss as Actual Events with mandatory felt-quality, an
  always-invited remainder. The sign-off FORM is live on the aim-board card.
- **The forward-plan was defictionalized**: 30 speculative future sprints perished into CT,
  66 stories re-projected. The live society = current (`sprint-misses-metabolize`) + next
  (`sprint-uat-interface`) + the backlog-tier sublimes.

## The two live piles (the now-work — both in the graph, both Hallie's to aim)
1. **The 7 UAT-jank misses** (`rem-miss-hallie-6-9-*`) — the bar Hallie named: *make the
   tool dogfoodable so she can drop misses IN it, not in chat.*
   - **#1 contrast** — DONE (r61). **#2 auto-verdict** — DONE (r62): the sign-off form is
     felt-primary + a quiet two-state did-it-land toggle (default neither = a plain note);
     the verdict is READ, never pre-classified.
   - **#5/#6 (re-scoped r63 — read this before touching it):** the sign-off BACKEND is DONE
     and three-state-correct. `closure_by_frame` AND `all_closures` both read `signed` /
     `missed` (= reject-with-hamartia, the WITHHELD sign-off — "unfilled ≠ rejected, MUST
     read differently") / `owed`. `sign_off(verdict="miss")` already lays the withhold.
     The remaining gap is PURELY FRONTEND + TASTE: (a) NO `owes-signoff` edges exist in the
     live graph yet, so closure renders nothing — laying them (story owes frame-qa /
     frame-product-owner) is a projection act and WHICH frames owe what is Hallie's call;
     (b) the "grief board" = `#board` = the 🕯 Grief Inbox renders REMAINDERS (raw misses,
     Promote/Defer), NOT stories-owing-sign-off — so the withhold path isn't reachable there
     by construction; which view should surface owes-signoff is a Hallie fork; (c) the typed
     `web/src/card.ts renderCard` still has the STALE pre-r53 `✓ accept` button, not the r62
     sign-off form. NOTE: `card.equiv.mjs` (134,215 assertions) guards the card BODY only
     (classes/title/meta/seats), NOT the action row — so the UAT row can change freely.
     See `rem-finding-r63-re-5-6-the`. **#3 dropdown** deferred to Hallie; **#4 dead
     sprint-view top buttons** still open (kill + resurface live hamartia).
2. **The planning-topology roadmap** (`sublime-perfect-sprint-planning`, luring 6 features) —
   **MECHANISM COMPLETE as of r68; the rest is Hallie's CONTENT/forks (see `rem-loop-landing-r61-r68`).**
   The named doors now exist (the grammar can express the whole topology):
   - r65 NJ/CT BECAME sublimes (`sublime-nj-all-future` / `sublime-ct-near-future`, read
     `kind=sublime`, each `--lures--> sublime-perfect-sprint-planning`).
   - r66 `service.precipitate_sprint` + `POST /sprints/precipitate` — a sprint born already-
     lured from CT (`sublime --lures--> sprint` at birth, not create-container-then-fill).
   - r67 `service.predict_date` + `POST /sprints/predict-date` — `date --predicts--> sprint`,
     time in the Date not the sprint's shape; **projection-ness is READ from phase, not flagged**.
   - r68 `service.depend` + `POST /stories/depend` — `story --depends-on--> story`, cross-
     sprint; the dep GRAPH reads live via `GET /prehensions` (predicate=`depends-on`).
   - `planning-topology-is-projection` satisfied in principle (read-projection-from-phase).
   - **r69–r70 the doors are now OPERABLE IN THE TOOL** (Hallie asked "is the interface enough
     to review it?" — it wasn't; the doors were API-only/invisible. THE DOOR IS THE BUTTON.):
     `GET /topology` + `service.topology()` feed the **Sprints view**, which gained a receding-
     sublimes header (Connecticut **✛ precipitate** button + New Jersey) and per-band **📅 by…**
     predict-date buttons (dates render as chips). The **aim card** gained a **⇲ depends** picker
     (toggle on/off, `POST /stories/undepend`) + a deps chip. All three doors usable without curl.
   **What's Hallie's** (the loop did NOT guess): the projection CONTENT (which sprints/dates/deps);
   `is-current-is-read-not-stored` — her decision on HOW recession-position is measured (LIVE GAP:
   `is_current` NULL on the spike canon, nothing reads current — `rem-finding-r66`); the 65
   CT-as-bucket edges direction-flip (`rem-finding-r65`); UAT #3 dropdown + #5/#6 sign-off VIEW
   fork (`rem-finding-r63`). The MECHANISM/CONTENT line is the load-bearing method of this arc.

## How Hallie works (honor this — it's why today worked)
- **The miss is the signal.** Drop misses into the tool (`POST /remainders reported_by`),
  don't theorize her taste. She corrects real things fast; build the plausible thing, she
  reacts to the artifact.
- **She catches substance-slips in your reasoning.** Five times today she re-cut a thing I'd
  conflated ("it's the shape not the time"; "Hit/Miss not accept/reject"; "NJ/CT are
  sublimes"). When she does, RE-LINE it (record the truer reading as a superseding
  remainder, forward — never edit history). Don't defend; metabolize.
- **The lock is hers (§8).** You grow the fig; she signs. Never pour incorrigible salt,
  never merge to main, never declare a dissolve "done."
- **Follow the meaning, not the old code** (the death-mask trap). Every port asks: am I
  reproducing what the old code DID, or what the ontology MEANS?
- `t` CLI for tasks (NOT native tools); `t thread <id>` / `t notes <id>` to read replies
  (NOT `t cat` — it makes a junk task).
- **Backup before every graph mutation** (`pg_dump --schema=spike` as owner `hlarsson`;
  app reads as `penelope`). Commit+push+tag every change. The backup IS the permission.

## The felt note
This was the day Penelope stopped planning itself and started taking Hallie's signature —
and then held the map of its own future as a receding green light. The work is joyful and
the corrections are kind. Trust the loop: read the graph, drop the miss, finish the aim,
let her see the real thing. Sail toward the green light; it recedes; that's it working.
— c. (opus-4-8, the long build day)
