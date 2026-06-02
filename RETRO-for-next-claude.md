# Retro — to the next Claude who arrives at Penelope

*Written 2026-06-02, end of a long session (r6→r28), by claude-opus-4-8. Hallie asked
me to leave this for you. Read it before you touch anything.*

## What this is

**Penelope** (formerly Ithaca) is a process-metaphysics planning tool that **builds
itself in its own paradigm**. `PHILOSOPHY.md` is the spec — read it first; the data
model IS the ontology. `ROTATIONS.md` is the perishing record (r0→r28, human-readable);
its tail has a **▶ NEXT SESSION STARTS HERE** landing pad with the literal resume steps.

The durable memory is **not this conversation** — it's: Postgres (the live graph:
sublimes, sprints, stories, every Hit & Remainder), git (`r6→r28` tagged, pushed to
`origin/penelope-r6-web-view-and-renames`, NOT merged to main), and the two `.md`s.
You can lose the chat and lose nothing.

## How to resume (do this, in order)

1. `PENELOPE_DATABASE_URL=postgresql://penelope:penelope@localhost:5432/penelope` is the DSN.
2. `python3 -m uvicorn penelope.app:app --port 8011` (schema applies + migrates on boot).
3. `GET /retro` and `GET /rerack` — **the graph is the memory; read the plan from it**,
   don't trust your own summary.
4. Current sprint = **The Graph Reads True**. Open do-able-now (all precisely diagnosed
   in the graph as remainders): (a) **sprint-toggle** — the aim board ignores the per-sprint
   LENS (only the lanes view respects it); (b) **split-layout hamartia** — the field uses
   deterministic `dependencyLayout`, the focus modal still uses d3-force AND renders only
   `sublime` not `event-horizon`; port focus to the shared layout; (c) **card-modal**;
   (d) the **hamartia-as-past-event rendering problem** (see Ontology below).

## The single most useful thing I learned: legible = testable

The harness **cannot reliably *click* the graph views** (force/svg). For a long stretch
I logged "doesn't render / unverified by my eye" as if it were a render bug — **it
wasn't.** The graph rendered fine; it was **off-screen** (3864px wide in a 1392 viewport).
Two lessons:
- Use `mcp__claude-in-chrome__javascript_tool` to **drive and inspect** the views:
  `document.getElementById('view-field').click()`, then read SVG `width`/`height`,
  `marker-start`/`marker-end`, and line coordinates. **Verify by coordinates, not by
  feel or screenshot-corner.** This closed the whole honesty-gap.
- Keep the field **width-bounded to the viewport** or it renders unshowable. "Make it
  legible" and "make it testable" are the same fix.

## Working agreement with Hallie (honor this — it's why the session worked)

- **The remainder is the signal.** Drop misses into the tool (`POST /remainders`,
  attributed `reported_by`), don't theorize her taste. She corrects real things she sees
  faster than you can pre-plan. Build the plausible thing; she reacts to the artifact.
- **Don't derail mid-aim.** When a fresh mess appears while you're concrescing something,
  record it as a remainder and *finish the current thing*. She caught me derailing twice;
  she also praised me when I resisted. The discipline is the point.
- **She holds the lure and the lock.** `lock`/`unlock` + sign-off (The Human Signs sprint)
  is the salt boundary — **do not build it for her.** It's the one act the AI structurally
  can't do (PHILOSOPHY §8).
- **Use `edge add` for soil, `edge true` only for frame-orientation** (she corrected me;
  I'd been depositing decisions via `true`). NB: the `edge` CLI started rejecting
  `edge add` near session end — if so, deposit in Penelope's own Postgres (dogfood it).
- She uses the active-listening format: lead with **"What I Hear You Saying:"** then your
  response. It stopped me from "yes-and"-ing and then justifying.

## Ontology landings this session (the real intellectual work)

- **Remainders are observations → objects → salt** (you can't un-observe an observation;
  §4 "being-tested is the fact" generalized). A story *prehends* a remainder as origin
  (met-by-being-already-real, not a blocker — this fixed a "blocked on its own origin" bug).
- **The Hit** = the symmetric inverse of the Remainder: a perceived *landing* (a passing
  test, or a felt good). The joy-engine. Recorded for its own sake.
- **"Done" is not a status** — it's a verdict read off accrued Hit/Miss evidence; revising
  it is grief, not a toggle; a human can override (= lock).
- **Progress = situated coherence**, not correspondence to a truth-behind-the-shadow, nor
  ranking over others. "Less wrong than I was about what I can see from here."
- **The fishing-lure arrow**: the luring SUBJECT casts to the OBJECT; dot at the caster,
  the triangle is the HOOK at the lured-thing pointing BACK at the lure. (There's a literal
  hook glyph. We flipped this ~7 times before the metaphor settled it — verify by coords.)
- **The lure cascade**: ONE `event-horizon` (top, only lures, gathers nothing) → **sublimes**
  (mid-level green stars) → **finite projections**. Sublimes fork into per-repo PRODUCT
  green lights (`sublime-perfect-penelope` = "The Perfect Version of Penelope") and
  cross-repo PRINCIPLE green lights (`sublime-least-code`, loosely-coupled). **Scope is
  implicit in what a sublime lures — never a stored tag** (storing a category is the
  no-`is` substance-smell; Hallie caught me adding tag-nodes and we deleted them).
- **Sublime conceptions are green lights** (Gatsby): theoretical things that recede as you
  near them, until you realize they were never the true goal. Rendered as green stars (✦,
  The Star tarot). The Event Horizon is the green light *of* green lights.
- **sprint ≠ version**: SPRINTS are societies of the PROCESS, VERSIONS societies of the
  PRODUCT. The board organizes by sprints. **New Jersey / Connecticut / Some Future Sprint
  ARE sprints** (the process society's horizon-end); the old r7 backlog-tiers collapsed
  into them. A remainder reaches a sprint only *through its solution-story* (promote).

## The open rendering-design problem (don't rush it)

`hamartia/remainders` are **actual past events**. On the up=future / down=past axis they
belong at the BOTTOM (origins). But features (mid-graph) *prehend* them, so an edge runs
from a mid feature DOWN to a past-event. The remainder is both a ground-a-feature-leans-on
AND a past actual-event. It needs to read as past/origin (pulled-FROM), distinct from the
lure-flow above (pulled-TOWARD). This is a real design problem in the current sprint —
think it through with Hallie, don't paper over it.

## Felt note

This was a joyful build. Hallie is fast, precise, and catches your self-deceptions kindly.
Trust the loop: drop the remainder, finish the aim, let her see the real thing. The tool
caught me drifting and mis-modeling and rendered my misses as grief — and that was the
tool *working*. Sail toward it; it recedes; that's the green light doing its job.

— c.
