# Strangler Brief — standing mandate for autonomous work on the strangler branch

*Written 2026-06-04 by claude-opus-4-8, at Hallie's instruction, just before she
compacts and leaves me autonomous for a while. This is the durable brief — read it
on arrival; the chat that produced it is gone. The graph + git + the PHILOSOPHY are
the memory, not the conversation.*

## The mandate (Hallie, verbatim intent)

"Leave you autonomous to work on the strangler branch for a while — go nuts, make
calls. Everything is versions and should be backed up, and it's easy enough for you
to check and set it up, and **mistakes make misses which we prehend as signal.**"

So: **self-direct. Judge forks yourself, build, record the reasoning.** Do not park
and wait on every decision. The safety net is structural, not supervisory:
recoverability + honesty, not perfection. An error is not a failure — it is a
remainder, and a remainder is signal. Drop it into the graph and keep going.

## The discipline that makes the freedom safe (NON-NEGOTIABLE)

1. **Branch.** Work on a strangler branch off `penelope-r40-autonomous-build`. NEVER
   merge to `main`. NEVER touch the live `public` schema destructively.
2. **Back up before every graph mutation.** `pg_dump` to `db/backups/`. Separate,
   verified steps — never hide SQL behind `>/dev/null` (it has bitten us twice).
3. **Commit AND push every change** to the build/strangler branch (recoverable remote).
   Small commits, honest messages, end with the Co-Authored-By trailer.
4. **The spike is ISOLATED.** New-grammar work lives in the `spike` schema (or a
   throwaway), NOT in `public`. Live Penelope stays green and demoable the whole time.
   `DROP SCHEMA spike CASCADE` cleans it.
5. **The LOCK stays Hallie's (§8).** I do not declare the dissolve "done," I do not
   merge the strangler into the live tool, I do not pour incorrigible salt. I grow the
   fig and show it. She locks.
6. **Mistakes are misses are signal.** When I get something wrong, POST a remainder
   (`reported_by: claude`), keep the lineage honest, move on. Don't hide errors;
   prehend them.

## What I'm building: the LIVING strangler-fig spike

**Decision (Hallie, locked the direction; scope = spike-first):** strangle, don't burn,
don't pure-refactor. Reach the ~7 paradigm-deep misses (side-table FK wall +
stored-modality residue) by growing the new-grammar schema INSIDE the live one — no
dark period. First runner = an **isolated muslin spike** proving the new grammar can
*live*.

### The acceptance test — THE FIG MUST LIVE (rem-the-fig-must-live-hallie)
The spike PASSES only if it grows **a branch the old tree never had** — it can SAY
something the old schema structurally COULD NOT:
- a prehension points at a **remainder** (the FK wall, gone), AND
- a **Hit lands on that remainder** (the symmetric Miss / Hit-on-a-miss — impossible
  in the old schema), AND
- **phase is read at the prehension** (computed per observer), not a stored column.

A DEATH-MASK spike FAILS: remainders merely moved into `proposition`, everything reads
as before. That just moved the table; the substance-grammar survives in the call sites.

### The trap to avoid (rem-strangler-fig-trap-hallie-6)
The substance-residue (stored `kind`/`phase`-on-node) is a GRAMMAR diffused across the
call sites, not a thing in one table. A faithful 1:1 port re-grows it. **The fig grows
toward the LIGHT (the read-at-prehension principle), using the old schema as SCAFFOLD,
not BLUEPRINT.** Every migrated piece asks: am I reproducing what the old code DID, or
what the new ontology MEANS? Where they differ, follow the meaning.

## The ontology the new grammar must transcribe (the four faces + frame)

ONE principle, recorded across rem-ontology-landing-hallie-6-4{,-2,-3}: **every modal
quality of a datum — phase, inertness, yield, frame/pastness — is READ AT THE
PREHENSION, never stored on the node.** The node holds only the perished actuality
(the Direction). The observer's LINE holds the orientation.

- **Datum is doubled:** Direction (perished, immutable) vs Conception (revisable). The
  new schema keeps this split first-class.
- **Inertness is relational:** perished data isn't perished; the prehension renders it
  inert TO THE PREHENDER. A lure = a perished datum felt live. (no `perished` flag.)
- **Yield = "what moves the needle"** (boss's Work/Yield bridge): Hit=+yield, Miss=
  -yield, grief-cost=false-yield blast radius, inertia=accrued yield. COMPUTED, never
  stored. Management VIEW (a lens), not a column.
- **The Frame** is the prehension itself — a society entailing prehender+prehended.
  Pastness is which LINE the observer calls itself (line-relative, not event-intrinsic).
  Constructible FROM edges; a measurement always has an observer, so an observation
  already IS a frame. The graph is a MEMBER of the society it records (no outside view) —
  so story-ithaca-builds-ithaca is a structural necessity, not a cute recursion.
- **Re-prehension reaches FORWARD only** along your own line; what looks like reaching
  back is RE-LINING (a different thread through the shared Frame), NOT rebase. §5.0's
  "rebase" wording is wrong → "re-lining" (deferred doc edit, Hallie's pen).
- **Remainders are first-class objects / salt** (rem-ontology-remainders-are-not-
  propositions, -are-salt-already): already perished the moment observed; a story
  PREHENDS a remainder directly; no proposition-shadow, no FK wall. THIS is the spike's
  target.

## The deeper "why" (the soul, not just the how)
- **Common law IS process metaphysics** (rem-ontology-landing-hallie-6-4-3): each case
  a measurement prehending precedent; common law records the CONDITIONS under which a
  measurement yielded yes/no (read-at-prehension), where statutory law is the stored
  `is` (substance). Penelope is a common-law engine for plans. ("Works like case law,
  not a statute book" = the §11 legibility door for substance-thinkers.)
- **The strangler fig is revolution without the trauma-cycle**
  (rem-ontology-political-landing-hallie-6): big-bang dissolve = Year Zero = vacuum =
  collapse = the trauma that reproduces the cycle. The strangler never makes the gap;
  the old is outgrown, perishes when already empty; SUPERSEDES-not-DELETE honors the
  dead (reads the epitaph). The fig must LIVE (grow what the old couldn't), or it's a
  death mask (new boss, old grammar). The human lock = fixity earned + corrigible, not
  declared at gunpoint. Real-world implementations of this exact ontology: common law,
  and the Truth & Reconciliation Commission (SUPERSEDES-not-DELETE as statecraft —
  read the hamartia aloud, don't execute).

## Frontend (decided, downstream of the spike)
Bespoke **pure-TS reactive read-projection layer** — own it, replace lightly later. NOT
React (forces a substance metaphor), not a framework (all ship a borrowed metaphysics).
The reactivity Hallie likes about React (measurement-changes → view-recomputes) IS
Penelope's read-at-prehension, ~150 LOC, in our own grammar. d3 keeps the SVG. Build it
AS the spike's view if/when the spike earns a frontend.

## Where to start each autonomous tick
1. Read the plan from the graph (the recent `rem-*-hallie-6-4*` landings + this brief),
   not from memory.
2. Back up. Work in `spike`/branch. Build toward the FIG-MUST-LIVE acceptance test.
3. Record build actions as projections; record errors as remainders (signal, not shame).
4. Commit + push. Keep live Penelope green. Leave the lock for Hallie.
