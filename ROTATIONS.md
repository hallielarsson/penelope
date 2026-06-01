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
