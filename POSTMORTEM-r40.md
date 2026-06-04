# Postmortem — r40, and the dissolve-or-continue question

*Written 2026-06-04 by claude-opus-4-8, at Hallie's call: "we're accruing enough
hamartia that we should register it, do a postmortem, and discuss whether we've
accrued enough tech debt in the prototype to dissolve what we've built and start
fresh from what works." This is Penelope doing to Penelope exactly what Penelope
is for (§5: versioning is perishing; every perishing carries a hamartia).*

This is **not a decision** — it's the evidence and the framing for one Hallie makes.
It is a perishing-with-hamartia laid *fluid*, awaiting her lock.

---

## 1. The hamartia load (the grief that's accrued)

Measured from the live graph, not theorized:

- **96 open remainders / 162 total** (66 metabolized). Metabolism rate ~41%.
  The open pile by reporter: claude 37, hallie 34, reflow 14, anon 9, frame 2.
- **A large share of the claude/reflow 51 are reflection-notes, not work-misses**
  (task 308's hygiene problem) — so the *true* open work-miss count is lower, but
  the **34 hallie misses are nearly all real** and many are architectural.

### The structural hamartia (the misses a fresh paradigm might actually fix)

These are the load-bearing ones — where the *current code/schema shape* is the miss,
not a bug in it:

1. **The side-table FK wall** (recurring, blocked ~5 builds this session). Schema:
   `prehension.subject/object REFERENCES proposition(slug)`, but `remainder` is a
   *separate table*. So a remainder **cannot be the object of a prehension** — the
   demo lure can't prehend a raw miss, a Hit can't attach to a remainder, the
   symmetric Miss can't be modeled. Every time, we worked around it by promoting the
   remainder to a story (which *is* in `proposition`). The workaround is the smell.
2. **Unresolved: are remainders propositions or objects-in-their-own-right?**
   `rem-ontology-remainders-are-not-propositions` says objects; `rem-ontology-
   remainders-are-salt-already` says salt-propositions. The schema picks neither —
   it sidetables them. **This is the paradigm fork.** Home-Claude's handoff lands it:
   *the datum is doubled (Direction/perished vs Conception/revisable); store edges,
   not state; modal status is computed at read-time, never persisted.* The current
   schema persists kind/phase ON the node (substance smell) instead of computing them.
3. **Monofile**: `penelope.js` 1396 lines, `app.py` 589, `penelope.css` 543 — 2528
   lines, no components, no TypeScript (Hallie crit ×4). Conway's-law / maintainability.
4. **Documentation-by-NOT** (Hallie crit): all-caps NOTs riddled through the modules
   — "a brittle pattern with blast radius; will overconstrain and get one ignored."
5. **Ontology landed AFTER the code** repeatedly — sprint≠version, phase-by-tense,
   hamartia-on-the-transition, projection-as-bridge all arrived *post-build* and had
   to be retrofitted into live data (the `is_current` collision, the re-kind pole).
6. **The rebase/respec confusion** (surfaced today): §5.0 calls sprint-planning a
   `git rebase -i`; home-Claude's invariant forbids it (re-prehension reaches
   *forward* from a past datum, never backward into a past occasion's interior). The
   doc and the handoff disagree about a load-bearing mechanic — a sign the model isn't
   settled enough for its own spec to be coherent.

---

## 2. What tested TRUE (the salt that survives any supersession)

A dissolve is **SUPERSEDES, not DELETE** (§5, and home-Claude's first invariant). The
fresh paradigm would *prehend* this salt, not erase it:

- **The backend thesis**: inertia / grief-cost / rerack / commit-as-perishing —
  built and verified (per task 359). The perishing mechanism *works*.
- **22 salt versions, 12 salt observations, 69 Hits, 5 sublimes** — the lure cascade
  and the joy/grief engine are real and populated.
- **The anti-lie guarantee renders** — phase as live read, staleness shown not hidden,
  4 legible views verified in Chrome this session.
- **The metaphysics (PHILOSOPHY.md)** — §§1-11, hard-won in dialogue. This is the
  *seed*. A fresh paradigm is a new *conception* reaching the same *direction*.

The salt is substantial. **This is not a failed prototype — it's a prototype that
taught us what the real schema should be.**

---

## 3. The actual question (framed in the paradigm)

"Dissolve and restart?" is a **grief-cost calculation** (§10.2): *what is the blast
radius of grieving the prototype, and what does it cost to accommodate the foundational
assumption that turned out shaky?*

The shaky foundational assumption is **#2 above**: *remainders as a side-table instead
of first-class doubled-datum.* Home-Claude's handoff is, in effect, a **new schema
thesis**: store edges not state; one node-type (occasion/datum) that is always doubled
(Direction/Conception); modal status (perished/live/lure) computed by the prehending
occasion at read-time; in-degree>1 normal; grain selectable; no `perished` flag.

If that thesis is right, the current schema's `kind`/`phase` columns and the
proposition/remainder split are exactly the substance-residue a fresh paradigm sheds.

### Three honest options (for Hallie)

- **A — Continue + refactor in place.** Grieve nothing; pay down debt incrementally
  (componentize the monofile, migrate remainders into proposition, fix the NOT-docs).
  Cheapest, but the schema's substance-residue (state-on-node) persists; you're
  refactoring *within* the paradigm the postmortem questions.
- **B — Fresh paradigm, seed from salt (the dissolve).** New repo/schema built on the
  home-Claude thesis (edges-not-state, doubled-datum, read-time modal status). PROECESS
  the metaphysics + the verified backend thesis + the salt graph as the seed. Higher
  cost, but sheds the substance-residue and the side-table wall at the root. The two
  open gaps (dark-energy loss, the Da'ath dotted-node) get designed in, not retrofitted.
- **C — Spike B, keep A live.** Build a thin vertical slice of the new paradigm
  (one occasion, doubled, read-time phase, one prehension that can point at a "remainder")
  as a *muslin* — judge whether it actually dissolves the walls before committing to
  the full dissolve. Penelope's own method: muslin it out, react to the artifact.

**My read (not my decision):** the metaphysics has outrun the schema. The prototype's
job — teach us the real model — is *done*, and it succeeded. That argues for **C now,
B soon**: spike the doubled-datum/edges-not-state slice, and if it dissolves the
side-table wall cleanly, grieve the prototype into the fresh paradigm with the salt as
seed. But this is a lock-class call (§8): **the human declares the dissolve. The AI
metabolizes; it does not mint the fixity of "we start over."**

---

## 4. The two open gaps (carry into any restart)

From home-Claude, explicitly unsolved — design these *in*, don't retrofit:

- **Dark-energy loss**: the story/version that recedes past *any* future reach (crosses
  the cosmological horizon) — not superseded, genuinely gone, un-cherry-pickable. No
  node/edge for it yet. SUPERSEDES is recovery; this is *consent to absolute distance*.
- **The Da'ath slot**: a first-class *dotted-node* — a named marker for "the hole that
  won't close," vs. modeling holes implicitly via volatility/haze. Draw the leak on the
  map honestly.

---

---

## 5. The stakeholder panel (nine advocates, mama-bear firm — Strength VIII, not Chariot VII)

Nine advocates were spawned, each standing firm for ONE stakeholder's real interest —
not fighting to make the others lose, but *mama-bear* fierce in defense of the one
thing each guards. The convergence is not a compromise; it is nine different fierce
protections landing on the same shape.

| Advocate | Stands with | The thing she will NOT let be harmed |
|---|---|---|
| Hallie (daily planner) | **C** | the working demo that *renders* the anti-lie guarantee — don't grieve it before B is proven |
| Newcomer dev | **A** + C-probe | a repo that **boots** — won't trade it for a rewrite's promise (second-system death) |
| Metaphysics | **C→B** | the schema must stop lying — stored `phase` *is* the substance board §0 abolished |
| Shipping pragmatist | **C** | continuous delivery — never go dark on a passion project |
| Future maintainer | **B** (C on-ramp) | extraction — "you can't launder a paradigm-baked foreign key" |
| Shared-graph / ghost-mooc | **C** | the *other writers' streams* — never orphan another tenant's data |
| Upper management | **C** | ROI + bus-factor — won't fund a dark period on a promise |
| Learning designers | **C** | feature velocity — the wall *already* costs them shipped features |
| Course maintainers | **C** | **never drop a reported miss** — capture continuity is non-negotiable |

**The deepest convergence:** the two demand-side voices (learning designers, course
maintainers) independently confirmed the metaphysics advocate's most abstract claim
from the opposite end. The philosopher: "remainders side-tabled is the schema
confessing they aren't first-class data." The course-maintainer, in plain workflow
terms: "the promote-to-story tax means a miss isn't a tracked thing until extra work
is done — exactly where reports go stale." **The substance-residue (schema view) and
the daily-grunt friction (trench view) are the same wound.** Two unrelated witnesses,
one thing. The strongest signal in the panel.

**The two non-C voices define what C must prove, not a conflict:** the newcomer guards
the floor (must keep booting); the future-maintainer guards the ceiling (the FK wall is
paradigm-baked, refactor can't reach it). C is the bridge: keep A booting *while*
spiking the new schema to test whether the wall dissolves only at the root.

### The decisive question the spike must answer
*Can a single occasion, doubled (perished Direction / revisable Conception), with phase
computed at READ-TIME and no `perished` flag, hold a prehension that points at a raw
remainder — dissolving the side-table wall?*
- **Yes →** B is earned. Dissolve as SUPERSEDES-not-DELETE: new paradigm *prehends* the
  old salt; forward-only re-prehension; carry **all** streams (ghost-mooc included) via a
  per-stream inventory FIRST.
- **No →** fold to A. Wall survivable; pay debt in place.

## 6. The chosen path: CRIT FIRST, then decide (Hallie, 2026-06-04)

The afternoon code review is a **tenth stakeholder** — the freshest, most unforgiving
voice. Decision: **freeze live Penelope green and demoable, take it to the code team,
and let the crit itself be more evidence before any spike or lock.** The dissolve
question is parked *behind* the crit, deliberately. The spike (C) is designed and
waiting; it is not built yet. **The lock stays Hallie's** (§8): the panel built the
evidence and named the decisive question; whether its answer triggers the dissolve is
the non-delegable human act. Nothing here is locked — all fluid, awaiting her and the
room.

---

*Don't build toward sealed. A sprint that closed all its holes would be a dead society
(home-Claude). This postmortem is itself a hole opening — the model staying alive.*
