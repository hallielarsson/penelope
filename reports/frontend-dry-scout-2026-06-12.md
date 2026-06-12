# Frontend DRY scout — 2026-06-12 (read-only)

The canon mail grew r132–r142 in one day; its organs now live in up to FOUR drifted copies across mail (1770 ln) / ledger (749) / walk (419) / plans (328).

## The two live bug-classes
1. **Three eras of pend run simultaneously**: ledger = retired 6s countdown, NO undo door, NO flush-on-overlap (lost-write class live); walk/plans = countdown + flush; mail = immediate write + real `/take-back` + snackbar.
2. **The forgery class**: only mail honors the visiting glass — `?as=` on ledger/walk/plans signs gestures as the resident.

Also: plans.html cannot say "with X" or "waits" (its load never builds prehendsOut/dependsOn/completeOwner); ledger's title caps at 110 vs mail's 90; plans lacks the de-shout step; mail carries an internal duplicate (planHeat ≡ heatRank).

## The cure: /static/penelope-common.js
Window-global classic script, muslin-stage.js pattern exactly (header names each drift resolved; pages guard with fallback; `?v=N` cache-bust). Strangler-style: the module grows organ by organ; each page adopts one organ per commit; **mail adopts last** (it is the canonical source — its adoption = deleting its local copy). No big-bang.

## Ranked extractions (by drift-pain)
1. **pend + snackbar + takeBack** (~100 ln) — canonical mail 686–776; API `pend(label, door, undoOf, after, onLocalUndo)` (the hook keeps walk's mark/trail restore). Retires lost writes + four feedback homes.
2. **whoAmI + viewKey + VISITOR** (~15 ln) — kills the forgery class everywhere.
3. **graph shape/load** (~45 ln) — parametrized loadGraph; fixes plans' lying needs-words.
4. **needsOf + heatRank + byHeat** (~35 ln) — same letter, same status in every room; deletes mail's planHeat duplicate. (Extract with 7 — wire formats.)
5. **envelope + drafts + withNote** (~90 ln) — only mail survives render-eats-typing today.
6. **title/snippet/smooth/nice** (~30 ln) — walk's 8-prefix nice; ledger's 110-cap + whisper as options.
7. **the sign-off door builders** (~35 ln) — `did it: X — Y` felt-prefixes are a WIRE FORMAT parsed back by needsOf's regex; writer and reader live in one file.
8. **trinityOf/planHomeOf** pure functions; then plans.html → `.SUPERSEDED.html` (mail's plansview is ahead: migration rite, begin door, grail).

## The TS layer (web/src)
Honestly separate world: typed read-mostly strangler for the d3 board only, no bundler, equivalence-harness-locked title logic (card.ts deriveShort vs static title() are deliberately different registers — named non-resolution, do not unify now). Future path: ES modules can read window.PenelopeCommon if the classic script loads first; a small .d.ts later. No build step needed.

## Risks
- Mail is canon and live: organ-per-commit, every commit leaves every page whole.
- Wire formats hide in strings (felt-prefixes ↔ needsOf regex): extract 4+7 together.
- localStorage keys (`penelope.who`, `penelope.pins`, `penelope.draft.*`) become module-owned.
- Behavioral deltas are features, not noise: ledger's plural words[], walk's local-undo, plans' lineage homeOf — carried as documented hooks.
- **Ledger/walk/plans adopting pend = a felt UX change** (6s grace → immediate+undo): Hallie's eyes per page, not a silent refactor.
