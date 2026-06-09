# Penelope

A process-metaphysics planning tool: **the plan that re-tacks toward home.**

(The earlier tagline — *"the plan that cannot lie"* — was retired: it *was* a lie.
All plans lie; a plan is a projection in bounded language from a POV, and the lure
is never reached by construction. A tool claiming it *cannot* lie would be the
substance-lie wearing the anti-lie costume. The honest claim is the weaker, truer
one: it tracks process and shows you where it's drifting — the not-lying is
asymptotic, never achieved.)

She weaves and unweaves the shroud each night — the plan that re-racks itself,
faithful to a destination that has not yet arrived. Sibling to `odysseus` (the
voyager). (Renamed from *Ithaca*: trademark-safe for a higher-ed setting, and a
truer metaphor — Ithaca was the *place*; Penelope is the *process*.)

**Read [PHILOSOPHY.md](PHILOSOPHY.md) first.** The metaphysics is the design —
the data model is a transcription of the ontology, not the other way round.

## The core moves
- There are only **propositions held with inertia**, alive while prehended, mortal. No `is`.
  The aimed cut of the play is a **projection** (formerly *prefigurement*) — even a
  rendering of an actual event is a proposition, because it is in a bounded language and from a POV.
- The **Sublime / Unknowable** is the lure — the bounds of current representation, a horizon never reached.
- **Versioning is perishing.** A version is a query against the perishing record, not a saved snapshot — so going stale would take forging the dated record, not just neglecting a copy (the lie is uphill, never impossible).
- **Every perishing carries a remainder** (full-text: how the dead aim missed —
  *what the successor divides into*; formerly *hamartia*). The successor must read it.
- **A remainder can also be raw** — drop "this doesn't work right" in as primary
  signal, before it's theorized; it sits as grief in the plan until a user-story
  or a bugfix divides into it.
- **A commit is a perishing-occasion.** Git history and the graph's salt are the same record — so every user story aggregates the commits that contribute to it, by lineage.

## Run it
```
docker compose up      # Postgres-in-box, schema on boot, board + API on :8000
```
Open `http://localhost:8000/` — the board: Trello-style lanes (the rerack buckets;
do-able-now glows, invalidated detaches) plus a gravity-field view (mass = inertia,
phase = temperature).

## Built on
- `agent-frames` — live concrescence (try/eval/fire, bearing/aim/remainder)
- `rhizome-alkahest` — objective immortality (the salt graph; `edge`, `pulse`, `inertia`)

This repo builds itself, in its own paradigm: each rotation declares projections,
does the heaviest do-able-now, commits (= perishes), tags the commit with the graph
ref, and reracks. Watch `ROTATIONS.md`.
