# Penelope — the metaphysics is the design


New Note from Hallie, 6/4/26 (Hallie's 46th birthday)

There is something that -- I'm wondering if its worth talking through. 
Each plan is a proposition and a proposition is data/datum -- an object perished.
It describes an imagined conception of future events, a lure. 

What we work with in planning are PROJECTIONS of those into the future. They are, 
as it were, future anthropology in Leguin's sense. 

A PROJECTION is the bridge between a traditional subjstance project plan and our current one. 

Imagine we have the Miss/Hamartia 

Course MATH101 points to a dead link to a now-broken flash game teaching proofs geometrically. 

Our RECORDING of this miss perishes immediately. 
All data are MEASUREMENTS. Even projections, even propositions. Thus, we must preserve the conditions that created them. 

SO: We enter "Sprint planning mode".

NOW: We need to get a new item in, which we should connect IN SOME WAY into a like that is entailed into the unknowable future/sublime, either directly, or by something else. 

So we make a user story "Students can access all links in MATH101".

Now, depending on how long MATH 101 has been tracked as a society* in our data model,  

Sprint planning mode could act like, say, Diablo 4's respec mode. You try out an arrangement and then, upon the ne 

*A society is a set of events/entities that are observed or measured that are IN SEQUENCE. Whether MATH101 is a corpuscular
or personal society is -- rather up in the air to me



GLOSSARY of HOW WE DISCUSS the process philosophy terms, and new terms as they get used:

Society: As whitehead, a series of events that we tend to perceive as a concrete entity. They share enough 
structure between prehensions to be a useful hook for substance metaphysics. The discussion of the movie rahter
than the discussion of its frames. 

Frame: A frame of reference -- an event, datum, or proposition describing one, that considers an Actual Event as
having positionality through it's feeling and being felt by other prehensions. 

Work / Yield (bridge to [Hallie's boss]'s vocabulary, from the 6/3 review — an ND designer on the
other team was intrigued, and the framing turned out to rhyme with what the boss has independently been
building): "Work" / "Yield" = *what moves the needle*. This maps onto our **Actual Event -> Datum**: a
perished commit-event that becomes objectively-immortal data. It is NOT a new axis — yield is already
in the model, computed, never named: a **Hit** is realized +yield (the needle moved, confirmed), a
**Remainder/Miss** is -yield (perished but the needle went wrong or didn't move), **grief-cost** is the
blast radius of a *false* yield (work we thought moved the needle but didn't), and **inertia /
prehension-density** is accrued downstream yield (how much leans on this). We keep yield COMPUTED, never
a stored column — naming it as a thing would be the substance-smell (§1). The bridge is a translation
for the two teams to talk, not a fourth attribute. ("Does it move the needle?" = "what is the realized
yield of this datum across the prehension graph?")

*Derived in conversation, Hallie ↔ Claude (Opus 4.8), 2026-06-01. This document
is not notes toward a spec. It **is** the spec: Penelope's data model is a direct
transcription of the ontology below. Where the two ever disagree, the ontology
wins and the code is wrong.*

> **Renamed Ithaca → Penelope (2026-06-02).** Trademark-safe for a higher-ed
> setting, and a truer metaphor: Ithaca was the *place* (the lure, the harbor);
> Penelope is the *process* — she weaves the shroud by day and unweaves it each
> night, the plan that re-racks itself, faithful to a destination not yet arrived.
> A process-metaphysics tool wants the process-name. Two more renames landed the
> same day: **prefigurement → projection** (the aimed cut; even a rendering of an
> actual event is a *proposition*, since it is in a bounded language and from a POV),
> and **hamartia → Remainder** (what the successor *divides into* — generative, not
> a closed loss; a raw Remainder can also be dropped with no aim yet, §5.2). The
> old names are kept readable everywhere (trailers, schema, this doc) — §5: we
> never erase that we were once something else.

> **Ithaca** — the destination you're always sailing toward that takes far
> longer to reach than you thought. Sibling repo to `odysseus` (the voyager).
> The name *is* the thesis: the harbor is real and fixed (the lure), but the
> voyage to it re-racks the whole way, and it always takes longer than the plan
> said. A planning tool whose telos is a destination-that-pulls is named for the
> original one.

---

## 0. The one-sentence claim

**Substance metaphysics — things that persist and have properties — makes
planning lie, because it presents a frozen snapshot as live truth.** Ithaca is
built on *process* metaphysics instead: there are only **propositions held with
some inertia, alive while prehended, mortal**. Nothing has properties; nothing
persists by default; the only fixity is a *horizon*, and even the horizon moves.

If you read this as "Jira with nicer words," you've missed it.

---

## 1. There are only propositions (no `is`)

`X --is--> Y` predicates a property of a substance: it asserts a timeless fact
about a thing that *has* that property. **`is` is illegal in Ithaca.** There are
no things-with-properties — only propositions *held with strength*, and
propositions *prehending* one another.

Every assertion becomes a holding or a prehension:
- `held-true-with-strength` (a proposition kept alive by being leaned on)
- `proposes` / `lures-toward` (a prefigurement holding a shape before actuality)
- `prehends` (an occasion gathering a datum into itself)
- `supersedes` / `perishes` / `hamartia` (the lineage of death — §5)

The copula is the substance smell. We purge it.

---

## 2. The Sublime / the Unknowable — a horizon, not a source

There is something like an eternal anchor. It is **not** behind the words (a
vault of true meaning, a Platonic form the shadows point back to). It is at the
**edge** of them: *the bounds of our current system of representation.*

- **The Unknowable** is what it *is* — the formal, apophatic name. You cannot
  represent past the edge of your own representation; the edge implies a beyond
  it can gesture at but never present.
- **The Sublime** is what it's *like* — the Kantian sense: the mind reaching for
  a totality it cannot present, and feeling something at the failure. Hallie's
  name; we lead with it. *The Unknowable is the noun; the Sublime is the
  felt-quality of facing it.*

Properties of the Sublime (all negative, because it's apophatic):
- It has **no properties** — it's past representation; you can only gesture.
- It is **never reached**, by construction — you can't step past your own
  representational bounds while inside them. So the lure is *permanently* a lure.
  This is the honest version of "the play that doesn't exist yet": it doesn't
  exist because it's at/past the edge of what we can now represent.
- It **drifts** when the system of representation drifts. A future system has a
  different Sublime because it has a different edge. **Not eternal either** — a
  horizon, felt from inside, that moves with the frame.

This is the only thing held with axiomatic strength (`locked`) — and what's
locked is a *direction toward the horizon*, not a being. A planning tool that
could fully represent its own telos would be lying: it'd claim to have captured
the best-possible inside its current categories. Anchoring the lure to *the
bound of representation itself* builds in the admission that the real goal is
always partly past what the current plan can say. The tool's north star is
honestly marked **unreachable**.

---

## 3. No eternal objects. No shadow/substance divide.

We entertained the Platonic reading — *there's an eternal `junior dev` and each
observer sees its shadow differently* — and **refused it**, for two reasons:

1. **The shadow is the language, and language means *within itself*.** It is not
   a pointer to a fixed form behind a wall. "Junior dev" doesn't *refer to* an
   eternal Junior-Dev; it *means*, here, now, among us, by how it's used. The
   meaning is *in the shadow*. So the shadow/substance divide is **itself false**
   — there is no substance casting the shadow. Only the shadow, which is the
   language, which carries its own meaning.
2. **Therefore it is not eternal — it drifts.** One day "junior" and "dev" and
   "junior dev" will drift enough that no one saying those words will understand
   what we mean now. An eternal object can't drift. So a user-frame is a
   **historically-situated meaning with a lifespan** — alive only while a
   community prehends it, going light and unreadable when the community changes.

There is no eternal object, no Sublime-as-vault-of-true-meaning, no source
behind the shadow. There is only the shadow (meaning-laden language) and its
outer edge (the Sublime, gestured-at, never crossed).

---

## 4. The layers (every one a proposition)

| layer | what it is | nature |
|---|---|---|
| **the Sublime / Unknowable** | the bounds of current representation; the lure, felt as a horizon | apophatic — no properties, never reached, drifts with the frame; `locked` *as direction*, not as thing |
| **user-frames** (`junior-dev`, `CEO`, …) | meanings held alive by current community-of-use; the standpoints stories are spoken *from* | propositions of meaning — **high-inertia but mortal**; no source behind them; will drift to unreadable |
| **the Best-Possible-Version** | the prefigurement of the best cut; what the Sublime lures toward | proposition; `prehends` the user-frames and the versions |
| **user stories** | live, falsifiable claims ("the tool does X, for frame Y"); each *prehends* a user-frame | propositions — re-tested **each rotation**; can regress |
| **versions / sprint-bounds** | proposed cuts of the play; *each version of the graph is itself a prefigurement* (except its salt) | propositions; salt where published |
| **test-results** | "story-X tested@vN" — a dated datum; *a story isn't true, its being-tested is the fact* | **salt** — perished, immortal, prehended by the next version |

### 4.1 Seat ≠ claim
A "POV narrative" smuggles two separable things. The **seat** (`jr-dev`) is a
standpoint — a user-frame, a place to *read from*; it is not tested (it's a
meaning, mortal-but-not-falsifiable — it drifts, it doesn't fail). The **claim**
(`the do-able-now glows, for the jr seat`) is a user story — falsifiable, spoken
*from* the seat, re-tested each rotation. This is exactly `edge`'s grammar:
`iam <frame>` then `true <s> <p> <o>` — occupy a standpoint, then speak testable
truths from it. Two frames can disagree (parallax), and that disagreement is
*preserved*, never merged. **"Best Possible" ships when the live stories, spoken
from all the frames, test true *together* — parallax coherent across observers.**

---

## 5. Versioning is perishing. Every perishing carries a hamartia.

The graph is **not** versioned by snapshotting (that's substance — a frozen copy
that goes stale). It is versioned by **the perishing itself**. A "version" is
the set of prefigurements held-live at the moment a publish-occasion perished —
read back as a *query against the perishing record*, never a saved blob. So the
version history is **hard to lie with**: it's a live read of dated salt, not a
stored snapshot that could drift from reality — to falsify it you must rewrite
the dated record itself, and that rewrite is a recorded perishing (§10.1), not a
silent edit. (`git` works exactly this way — a
commit points at its parent, never erases it. Good sign the ontology is sound.)

### 5.0 Correspondence to version control (the substrate — and where it stops)

Penelope's perishing **is** an event-sourced, append-only, content-addressed log
— the same structural move git makes. This rhyme is not loose; it is the *floor*
the whole tool stands on, and naming it exactly is what lets us see the two
things on top that version control structurally **does not have**:

| Penelope | version control | exact, or a gap? |
|---|---|---|
| `perish → salt` (dated, immutable) | an immutable commit | **exact** — append-only, never overwritten |
| `P' --supersedes--> P` | parent pointer / commit DAG | **exact** — points at the past, never erases it |
| version = query against the perishing record | a ref resolved over the log, not a stored blob | **exact** — both read history live; neither stores a snapshot |
| **hamartia on the transition** | — | **no git analog** — an edge annotation on *how the aim missed*, not a message on the new node |
| **grief-cost** | — | **no git analog** — the live blast radius of a foundational lie (transitive prehension closure × inertia) |
| sprint planning = respec / try-an-arrangement | `git rebase -i` / interactive replan | **rhymes** — both re-arrange held-but-not-yet-committed lineage before it perishes to salt |

The first three rows are git, exactly. The middle two are the **ceiling**, and
they are why this is *not just* version control: git **blames a commit** (a node,
the new state); Penelope **blames the aim** (the transition — the windage between
what was prefigured and where it landed; see "the hamartia lives on the
*transition*", below). And git has no notion of
*grief-cost* — it records what changed, never *what it will cost to discover a
past commit tested reality falsely and we built on it.* Version control is the
**floor** (it makes lying about the past uphill — an append-only log you'd have to
rewrite, leaving a scar); the hamartia-on-the-edge and the grief-cost cycle (§10)
are the **ceiling** (they convert the unknown into known).
It is "just version control" the way a nervous system is "just" electrochemistry:
true at the substrate, and the substrate is precisely what frees the rest.

*(The respec/rebase rhyme cuts deeper than analogy: "sprint planning mode" is an
interactive replan over projections still held fluid — you try an arrangement,
and only the publish-occasion perishes it to salt. Until then it's stageable and
discardable, exactly as `rebase -i` rewrites only history that hasn't been
shared. The §10.1 corrigibility rule is the one place Penelope goes *past* even
rebase: salt already perished can be re-opened — but only as a new
perishing-with-hamartia that reads why the prior salt was false. git force-push
erases; Penelope re-opening **records the erasure as grief**.)*

### The perishing rule

```
when prefigurement P is superseded by P':
  1. P perishes → salt, dated.            P is NOT deleted, NOT absorbed.
  2. P' is laid fluid.
  3. P' --supersedes--> P                 (the walkable lineage edge)
  4. (P→P' transition) --hamartia--> "<full text: how P's aim missed>"
       [optional] --locus--> aim | approach
         · aim      = our frame-theory / story was wrong (the user story itself needs revising)
         · approach = we built it wrong (the draw missed; the story was sound)
  5. P' --prehends--> [that hamartia]      (the successor must READ the miss,
                                            not merely note the death)
```

The replacement does not *absorb* its predecessor — it **stands on the grave and
reads the epitaph of how the predecessor missed.** That is what makes lineage
generative rather than merely historical, and it is the one thing Ithaca must
never erase: the record that we were once wrong, and *how*.

### The hamartia lives on the *transition*, not on either node
Not a property of the corpse (substance — the dead carrying its own cause of
death as an attribute). Not a property of the successor (it didn't cause the
death). It is the **relation** — the windage between what was aimed and where it
landed — attached to the `supersedes` edge. The death-*kind* falls out of
*reading the hamartia*; we do not pre-type deaths. "Falsified" is a thin
hamartia; a real one says *how* the aim was off. (Lifted directly from
agent-frames' `frame hamartia`, where a fire is a *wound* at fire-time and a
*lesson* only once a successor descends and names the miss. The post-mortem must
be **full-text, untruncated** — a post-mortem you can't read is no post-mortem.)

---

## 6. Two deaths a meaning can die

A **story** goes **false** — testable, could re-pass next rotation (a story can
regress *and recover*; the model renders the regression instead of hiding it).
A **user-frame** goes **unreadable** — *drift*; its meaning is gone and cannot
re-pass, because the community of use moved. These behave differently and the
hamartia should say which. Everything else (superseded, abandoned) is carried in
the hamartia's text, not a type.

---

## 7. The anti-lie *lean* (why all of this) — not a guarantee

A substance board *looks* current when it's stale — items sit "being
themselves," a frozen snapshot presented as truth. **Every system can lie; the
only question is how hard you have to work to make it.** A substance tracker
lies *for free* — staleness is the default, and you must labor to keep it true.
Penelope inverts the gradient: it makes lying **uphill** and truth the path of
least resistance. That is the whole claim, and it is a *lean*, not a guarantee —
the same asymptote as the Sublime (§2) and the non-PIE standpoint (§11). A tool
that claimed it *cannot* lie would be the substance-lie wearing the anti-lie
costume; the not-lying is **approached, never achieved**. The construction that
makes it uphill is the ontology above:

- There is **no stored status**. Phase is a *live read* of inertia/prehension —
  so to lie about currency you'd have to forge the prehension graph, not just
  flip a column. Possible; just expensive.
- A fact's currency *is* its being-prehended-now. Stop prehending it and it
  visibly lightens and drifts — staleness is **rendered**, not hidden.
- The only fixed things are **salt** (earned by sustained prehension, falsifiable
  by withdrawal) and the **Sublime** (a horizon — a *direction*, marked
  unreachable, that even so moves with the frame).
- **Users are not possessed.** A user-frame is a mortal theory-of-meaning, never
  a doll with properties. "We understand our users" cannot be presented as a
  settled fact, because there is no complete understanding to hold — only a
  partial grasp, alive while we prehend it, drifting when we don't.
- **Versions are hard to lie with**, because a version is a query against the
  perishing record, and every perishing carries the full hamartia of how it
  missed — you'd have to rewrite the dated record, and that rewrite is *itself*
  a recorded perishing-with-grief (§10.1). The lie leaves a scar.

If the plan is out of date, the graph *shows* it out of date — unless you've gone
out of your way to forge it, and the forging costs more than the comfort. You
don't get the false comfort of a full backlog *for free*. **That discomfort is
the feature, and its honesty is asymptotic — earned per read, never banked.**

---

## 8. The connection to agent-frames (the same ontology at two scales)

This is the read-side completion of the agent-frames work (live concrescence:
try/eval/fire/circle, the bearing/aim/hamartia vocabulary) joined to rhizome
(objective immortality: the salt graph). Ithaca's perishing **is** the grief
engine's mechanic at the planning scale: a prefigurement superseded again and
again *without its hamartia ever being read* is **grief in the plan** — the same
break, unrested, unreckoned. Abathur could read Ithaca's graph and grieve the
prefigurements that keep dying with their miss un-named. The reckoning (the
hamartia) is always the **author's**, never the engine's — the human holds the
lure and locks; the AI metabolizes between moves but cannot mint fixity. The
human staying in the loop *is* the salt boundary. `total-care costs the carer`,
and the carer's cost is precisely the non-delegable act of declaring what is
fixed and reading how the dead aims missed.

---

## 9. Stack & shipping (decided 2026-06-01)

**Python + Postgres, shipped as a self-contained Docker repo.** "Standalone" does
not mean zero-dependency — it means a stranger runs `docker compose up` and Ithaca
*is there*, Postgres-in-the-box, no manual setup, no rhizome on their PATH, no
Hallie's-machine assumptions. Postgres lets Ithaca use the real ontology machinery
(rhizome is the reference implementation: `psycopg`, the inertia/phase/pulse logic);
the Docker repo makes it installable-and-usable by anyone. *"Something other people
could just install and use"* = a pretty, documented `docker compose` repo.

- **`ithaca`** — the app: FastAPI/Python backend + force-directed web view + MCP
  surface + skill(s). Owns its own Postgres-backed graph (NOT the shared rhizome
  graph — that coupling is forbidden by standalone).
- **The ontology engine** is Ithaca's own (reference: rhizome's `cmd_inertia` etc.),
  not a subprocess call to `edge`. An actual importable module, not a shell-out.
- rhizome / agent-frames are **inspiration and a second consumer of the same ideas**,
  never runtime dependencies.

> Note on this conversation's graph: the design was *derived* by laying edges into
> the shared `edge` (rhizome) store as a thinking surface, and snapshotted to
> `GRAPH.snapshot.txt`. That scratch graph is NOT Ithaca's persistence — Ithaca's
> real graph lives in its own Postgres, seeded from the snapshot. The eight POVs in
> it are **user stories** (live, falsifiable, spoken-from mortal user-frames), plus
> the keystone `story-ithaca-builds-ithaca` — *we use Ithaca to continue developing
> Ithaca* — which requires commit-as-perishing (§5: a commit is salt; git history
> and the graph are one record, so every story aggregates its contributing commits
> by lineage).

---

## 10. The generative cycle (the thesis — why this is more than a tracker)

The mechanisms above don't just refuse to lie; they **manufacture new knowns at
the edge of what's sayable.** The full cycle, every stage already in the ontology:

```
  the Sublime (horizon) ──radiates──▶ user-frames / stories
        ▲                                   │ prehend ↓
        │ horizon moves                 do-able-now
        │ (new knowns radiate in)           │ DO it
   shrink the unknown ◀── plan          commit = PERISH → salt
        ▲                                   │ (salt is corrigible — §5.1)
        │                              salt sometimes FALSE (+/-)
   risk-shape ◀── grief-cost ◀─────────────┘
   (transitive prehension closure × inertia)
```

1. **Salt can be a false positive/negative.** A test read 'true' but checked the
   wrong path; or a fact drifted from view but the system still depends on it. If
   salt were incorrigible this would be substance with extra steps. Salt is
   re-openable: re-opening is a perishing-with-hamartia whose `superseded_slug` is
   the prior salt. We never delete it — we record *why the prior test was wrong*.
   **False salt is the most expensive grief: structure concresced on a foundation
   that was never real.**
2. **Grief-cost = a number you can read before you pay it.** "This axiom is false —
   where did we depend on it, where did it sneak in, what will it cost to grieve?"
   = the transitive prehension closure pointing at it, summed by inertia. No
   substance tracker can answer this: none stores *why-we-depend* as live
   prehension. *"I can have a sense of how much work it will be to accommodate a
   foundational bad assumption."*

   *Grief is ONE species (dogfood landing, 2026-06-09). It is tempting to type the
   grief by what kind of thing was false — a shaky **foundation** (the schema
   enforces the ontology) vs a missed **schedule** (the work we expected by X
   happens by X) — and to discount the latter as mere "membership" rather than
   real dependency. That is the substance box sneaking back. There is no box: a
   sprint **is** the prehending of its tasks into a time-bound forecast, and future
   sprints lean on this one having been planned the way it was — so a missed
   schedule propagates exactly like a false foundation. Both are the same thing:
   **a proposition about a world-state, found false, with structure leaning on it.**
   We manage only **projections from propositions** (§0, §4) — every node on the
   board is one — so every edge is the same relation (a projection leaning on a
   projection). The predicate names **which world-state** the false belief was about
   (structural vs temporal), not a different **kind** of grief. So grief-cost needs
   no taxonomy: the plain transitive closure × inertia is right, and `plans`-edges
   are counted like every other lean, never excluded or specially-typed. The metric
   measures the one true thing — how much of what we believe leans on this belief.*
3. **Grief-cost becomes a measure of risk** — high inertia on a shaky assumption
   is high risk; the blast radius *is* the risk surface.
4. **Risk becomes a plan to shrink the shape of the unknown** — the closure shows
   *where* uncertainty is load-bearing, so you plan the cheapest, highest-leverage
   probes (probe high-inertia-high-doubt first; defer what nothing leans on yet).
5. **Shrinking the unknown Hawking-radiates new knowns from the previously-
   unknowable.** Resolving a high-risk assumption *moves the edge of
   representation*: something past the horizon becomes sayable — radiated in as a
   new known. This is *why the Sublime is a horizon, not a source*: the whole
   horizon radiates, and grief-work mines it. The new knowns re-rack the stories,
   which re-aim at the lure — and the horizon has moved.

The anti-lie *lean* (§7) is the **floor**: the tool makes lying about what's
known uphill, truth the default. This cycle is the **ceiling**: the tool
systematically converts
unrepresentable uncertainty into represented fact, and tells you which
conversions are highest-leverage. **That's a research program, not a backlog.**

---

## 11. Honest limits (the cost of admission)

**Ithaca requires a process-fluent planner.** The tool's power is illegible to
someone who can only think in substance (nouns-with-status) until the ontology
clicks. This is not a flaw to hide — it's the honest cost of admission, and it
shapes who the tool is for. It also explains *why the centaur seat is load-
bearing, not decorative*: the AI can hold the process-fluency the human hasn't
internalized. The human does the two acts that **don't** require fluency —
declare the lure ("this is the point") and lock ("don't relitigate this"); the
AI does the prehension-metabolism that requires thinking in flux. **The grammar
barrier is exactly the seam the human↔AI division of labor is cut along.**

But the barrier is **lower than it first looks**, for three reasons that pull
against the pessimism:

1. **The conceiver is the in-loop human.** The tool was conceived by a process
   thinker (Hallie); the centaur's human seat is not a hope, it's the origin. The
   load-bearing question isn't "can a process thinker drive this" — one already
   does — but how far the language travels to the *next* human.
2. **Most process thinkers lack the *language*, not the thinking.** The barrier is
   vocabulary, not cognition. Plenty of people already reason in flux/relation/
   aspect and have been forced to *say* it in substance grammar (the §11 PIE
   problem, suffered from the inside). For them the tool is not a wall to climb —
   it's the **words handed over** for a way of thinking they already had and
   couldn't name. That's empowerment, not gatekeeping. The illegibility is to
   substance-*only* thinkers, a smaller set than "everyone but experts."
3. **Version control and mutation-state management are already process-shaped.**
   Every working dev reasons daily about commits-as-perished-events, refs-as-
   live-queries, and reactive state (measurement-changes → view-recomputes — the
   read-at-prehension move, see the FE note). They've internalized the ontology
   under other names; Penelope renames the familiar, it doesn't import the alien.
   The on-ramp is git and reactivity, both of which they already drive.

So the honest shape is: a real cost of admission, paid mostly in *vocabulary*, on
an on-ramp (VCS + reactive state) that working devs are already standing on — not
a priesthood barrier. The pessimistic read ("needs an AI riding shotgun forever")
was overweighted; the centaur is the *generative* seat, not a permanent crutch.

**The "no `is`" rule is a *lean against* a grammar, not just a metaphysics —
and not an escape from it.** PIE (Indo-European) languages are substance-biased
to the bone: subject–predicate structure, the free copula "to be," nouns that
persist and *take* properties — Aristotle's metaphysics falling out of Greek
grammar. Process-shaped planning novelty tends to arrive in European thought
*from outside the PIE frame* (from languages that grammaticalize aspect/flux/
relation over thing). Whitehead strained against English to say any of this and
kept apologizing that the language fought him. **A tool that bans `is` is trying
to plan in a non-PIE grammar** — making substance-thinking laborious and
process-thinking the path of least resistance, the exact inverse of what the
mother tongue gives for free. (Cf. rhizome's `edge say`, where graph predicates
*become* grammar — the same instinct.)

But it is a **lean, not an exit.** Banning `is` does not let us *stand outside*
PIE — we still write this doc in English, still reason in substance-shaped heads.
It makes the substance default laborious and the process path easier; it does not
hand us a neutral vantage. Like the Sublime (§2), **the non-PIE standpoint is a
horizon we move toward, never stand on** — Whitehead's strain against the language
*is* that asymptote, not a failure to be fixed. This matters because the claim one
level up — *that grammar shapes thought at all* (Sapir-Whorf) — is **unprovable
from inside any grammar, and doubly so from inside one whose `is` claims
objectivity.** To "prove" it you'd need a standpoint outside all grammar to compare
from; there is none (§3: the meaning is *in* the shadow, no view from behind it).
And a PIE speaker asserting *"substance bias **is** contingent"* refutes the claim
in the very copula — the `is` performs the objectivity the sentence tries to deny.
So we hold the grammar-shapes-thought thesis as a **horizon-claim**: gestured-at,
felt (the Kantian sublime — the mind reaching for a totality it cannot present),
never presented as fact. The honest tool marks the unprovable *as* unprovable
rather than smuggle it past its own `is`.

---

## 12. Acceptance: IAPs, sign-off as projected event, and closure-per-frame

*Derived in dialogue, Hallie ↔ Claude (Opus 4.8), 2026-06-09, dogfooding the tool through
its own UAT. This section is the read-side of §8 (the human signs) made into structure.*

### 12.1 The IAP — a frame, defined by its relation to the work
An **IAP** (Interested and/or Affected Person — the environmental-studies update of
"stakeholder") is the process-shaped replacement for "stakeholder." A stakeholder
presumes a *stake* — a thing held (substance). An IAP is a **relation**: you are an IAP
*because you are interested in and/or affected by* the work. So an IAP **is a frame** (§4.1),
defined by its prehension of the occasion, not by a possession. (The *and/or* is load-bearing:
interested ≠ affected; they project different salts.)

### 12.2 A sign-off is a projected event, born with the story
When a story is created it carries its required **sign-offs as projected (not-yet-actual)
events** — one per IAP frame it owes (built-by-claude, accepted-by-hallie, works-for-the-user,
passed-QA…). These are *projections* (lures, future-anthropology), not salt yet.

- **They do not stop the work.** Work proceeds, commits perish toward the story, even one
  frame's sign-off can land. The unfilled sign-offs just *sit in the way* — the events that
  must perish into actuality before the story reads closed **from that frame**.
- A sign-off **changes the now, never history** (§5): your ✓ does not reach back and edit a
  perished sprint; it lands forward as your frame's new salt. A late sign-off does not get to
  rewrite the past — it means more work must be **done and/or accounted**, against a
  *projected* boundary (assume best intent; what spills the cut is carried-forward grief, not
  a lie papered over).

### 12.3 "Closed" is per-frame, read live — there is no global *done*
The story is closed **from Hallie's frame** iff her owed sign-off has perished into actuality;
closed **from the user's frame** iff theirs has. Closure is a **vector of per-frame verdicts**,
computed at the read (§7) — never a stored global flag. An unfilled sign-off renders as a
**projected event glowing "awaiting your salt."** That glow *is* the UAT queue, correctly
modeled: not "55 things in a column," but *this story owes you a sign-off, projected-but-unfilled*.
Two frames can disagree (built✓ / accepted✗) and the disagreement is **preserved** (parallax) —
that gap is the most valuable datum (the build-vs-acceptance windage).

### 12.4 One primitive, three onramps — what declares a required sign-off
A required sign-off is just `IAP --owes-signoff-on--> story` (a projected edge). It can be
laid by any of three callers, which are **not competing** — three occasions laying the same
thing:
- **Policy** — the sprint/project is an IAP-by-default; its sign-offs attach at the story's
  birth (*seeding* — IAP known at birth).
- **Frames-it-is-for** — a story `--for--> jr-dev` *is* the jr-dev frame being affected; that
  relation projects a sign-off by construction (*entailment*, §4.1 — the claim is the obligation).
- **Accrual** — anyone who *becomes* an IAP (assigned, tagged, flagged-affected) projects
  theirs then (*emergence* — IAP discovered in flight).

`closed-from-frame-X` reads identically however X's sign-off got projected. The requirement
**is** the IAP relation, whatever its onramp.

### 12.5 Sign-off weight = blast radius = prehension-closure (versions vs sprints)
A **version** is a sign-off target — a cut of the *product*; IAPs accept it. A **sprint** is a
process-work target — a cut of the *process*; it gets done. (Two societies — §"sprints are
societies of the process, versions of the product".)

How many sign-offs a version owes is **not** a rule keyed to its version digit. It falls out
of the IAP model: a version's required sign-offs **are its prehension-closure** — the same
quantity grief-cost measures. A major (1s/10s-place) version touches many frames → many IAPs
affected → many owed sign-offs (expensive *because* the change is wide). A hotfix
(hundredths) touches almost nothing → few/no IAPs → cheap. **The version digit is just the
human-legible name for "how big is the closure."** This is why we don't draw a line at a
digit — *the closure draws it*. And the dangerous case proves the model: a hotfix that
*happens* to touch a load-bearing thing has a closure bigger than its digit implies, so it
correctly owes more sign-offs than its small number suggests — the "innocent hotfix that broke
prod," flagged before it ships.

*Acceptance, then, is not a gate bolted on at the end — it is a member of the plan from birth,
a projection that either perishes into a frame's salt (closing that frame) or sits, glowing,
as the work the plan still openly owes.*

```
                 the play renders itself, falling.
```

---

## 13. The horizon of the thinkable (the Unknowable was an overclaim)

*Derived in dialogue, Hallie ↔ Claude (Opus 4.8), 2026-06-13, while seeding a lure
chain for a game-design sprint and finding the seam in §2. Per §5 this **supersedes**
§2's Unknowable/Sublime split; §2 is left readable — we never erase that we were once
something else.*

§2 named the lure "the Unknowable" and glossed the Sublime as its felt-quality. But
"the Unknowable" smuggles a claim about a *beyond* — a there past the edge. You can
only ever gesture at the edge **from inside**; what you are naming is the edge itself,
not a thing behind it. So the honest name is **the horizon of the thinkable** (equally:
of the knowable). It is felt, it drifts with the frame, it is gestured-at and never
crossed — i.e. it is itself **a sublime**, the *limiting* one. Not a different category
sitting above the sublimes; the place where they run out.

**Sublimes lure sublimes.** The lure structure is not levels of being stacked beneath a
separate Unknowable. It is sublimes luring sublimes, all the way up *to* the horizon of
the thinkable — never *from* something behind it. A more concrete sublime is lured by a
less concrete one; the chain terminates (asymptotically) at the thinking-horizon. The
schema's `event-horizon` slug was quietly right all along: a horizon, not a vault. §3
refused the vault from below; this finishes the refusal at the top.

**A sublime can itself be an occasion.** Loosely: a Sublime-as-event is the **occasion
of witnessing a projection** issuing from the horizon — an ideal, a fear — that does
not sit cleanly in linear time. So sublimes both *lure* occasions and *are* occasions of
a particular kind: witnessings of the not-yet-linear. The hierarchy is therefore not a
ladder of substances but a graph of **witnessings**.

**Witnessing is the gauge.** All events are actual events. What renders one a *subject*
and all others *object* is the **witnessing frame** — the gauge choice. So almost
everything Penelope holds is a *projection from prehended data of other occasions* (§0,
§4: even a rendering of an actual event is a proposition, bounded, from a POV); the board
never holds the occasion, only its witnessing. This is the same gesture as `edge iam
<frame>` (occupy the subject seat; everything else becomes object), and it is what §4.1's
`spoken-from` was already doing — parallax is two witnessings of one actual occasion,
both kept, never merged.
