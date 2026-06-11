# Postmortem — 2026-06-10, Demo Day
### r104–r108 · three same-day sprints · the day the tool worked

Written 6/11 morning, Hallie present for the close. The companion day-retro
(panel senses included) lives in-graph: `rem-day-retro-6-10-hallie-present`.
This is the longer-form record for whoever arrives next.

---

## The arc, in one paragraph

A show-and-tell for the assembled devs became the most productive day in the
repo. The morning: five elder sprints concluded, nine record-misses rested
after per-item verification, the records shelf thinned 53→44. The afternoon,
live in front of the room: Donovan suggested a radial graph ("sin on the
outside, the elden ring at the center") at 15:05 — by 16:00 it was recorded,
promoted, planned, lured, flock-built, eye-verified, and shipped (r104),
with the event horizon rendered as a legally distinct fig newton on Hallie's
mid-sprint directive. Her hands then judged the wheel hard to use (flicker;
later sharpened to: the *whole wheel* is the hamartia) — and that judgment,
recorded beside her hit ("it did do what the boys requested"), is the system
working. The evening: two Tufte passes (r106, r108) transformed the UI by
*erasure* — threshold-ink edges with hover-lit lineage, a narrowed nav
(r107: Board and One-table nixed, Stand Up home), and the oldest visual jank
felled by one line of CSS. The band closed at 0.62 — 57 hits beside 92
griefs, deepest in-band all week, on the day with the most recorded misses.

## Numbers

| | |
|---|---|
| Releases | r104, r105, r106, r107, r108 — all on main, all eye-verified |
| Sprints precipitated → concluded same day | 3 (wheel, tuftify, + nav-narrows landed inside consolidate) |
| Elder sprints closed at retro | 5 (morning-found, grief-overhaul, humane-picker, strangle, trello) |
| Misses rested honestly | 9 records + 2 jank (incl. the open-form jank, by its actual fix) |
| Band | 0.41 morning → 0.62 close (in [1/e, e] all day) |
| Flock | 1 hydralisk, 2 zerglings, 1 drone; 2 worktrees; 0 door collisions |
| Live edge predicates counted | **22** (the zoo, now measured) |
| Largest artifact | a 42,499px-square SVG canvas, reverted within the hour |

## What worked (keep doing)

1. **The full loop through the doors, at conversation speed.** Suggestion →
   remainder → promote → precipitate → plan → lure → build → glass → hit →
   retro → conclude, repeatedly, same-day. The demo *was* the sprint.
2. **Erasing beat building, all day.** The highest-leverage changes were
   removals: edge ink, nav buttons, card chrome, an always-open form. The
   surface-reduction sprint should lead with the eraser, not the wireframe.
3. **Eye-verification at the glass caught what tests could not** — the
   42,499px canvas compiled clean and passed every harness. Only the glass
   said no. (And only her HANDS caught what my glass missed: flicker,
   hard-to-use, the whole-wheel verdict.)
4. **Hits recorded beside misses.** Her "so much fucking better" and her
   "the whole wheel is the hamartia" sit a few edges apart, both true,
   frame-relative. All Misses No Signal held.
5. **Revert-and-keep discipline.** Cards-on-polar died at the glass; its
   pure functions (polarProjectLines, missGatherBearing, sinpath) stayed in
   the codebase, tested, awaiting a shape that fits. Killed-for-now ≠ deleted.

## What failed (and what each failure became)

1. **The wheel as shipped was not usable** — dot-rings were legible to my
   glass and rough under her hands. Became: the whole-wheel hamartia,
   gathered by tomorrow's consolidation with "nothing precious" on it.
2. **Cards-on-polar at full haze = 42,499px.** The panel's correction is the
   postmortem's sharpest line: *that number was her hands saying the shape
   doesn't fit — not a problem awaiting hyperbolic engineering.* The
   hyperbolic idea stays recorded, but the next reach starts from the hands.
3. **The predicate zoo compounds.** 22 live predicates; 3 inverted
   sublime-prehends edges; 5 non-sublime lures. Her cut: ONE verb
   (prehends) + named qualifiers. Urgent per the panel — "before the graph
   doubles again." Needs her signature to re-aim sprint-three-family-edge-grammar.
4. **A one-line CSS specificity bug wore a jank costume for days** —
   `.signoff-form{display:flex}` silently out-specified `[hidden]`. The
   system overrode the author's intent and nothing surfaced it. Lesson: when
   a toggle "does nothing," suspect the cascade before the logic.

## The cuts she made mid-flight (now law)

- **Sprints end at Retrospective.** The retro is the perishing event; the
  conclusion hit follows it; work moves through checkpoints, checkpoints
  perish. (Panel: the day's load-bearing cut — "completed by being felt.")
- **Machine-timescale retros are fable's to perform in her absence.**
- **The sprint is a checkpoint at which work gets moved** — it finishes
  separately from its stories.
- **Nix Board and One-table; Stand Up is home.** Supersede-not-delete.
- **Kill the wheel for now; keep the cards; no force graph.**

## Open forks, racked for the morning (all in-graph, gathered)

- **The floor word**: dregs → fond → mulch → compost (and **Agathon** above
  — the Good, the horizon's word; possibly Agatha as its familiar name).
- **One-verb grammar re-aim** — her signature.
- **NJ dissolves; the unaimed itch** — her topology proposal, with the
  governor's caution recorded (the itch must be bounded, not a siren).
- **Sublime sorting / multi-sublime handling** — nest or overflow; the two
  joint-authored CT/NJ→perfect-sprint-planning edges stand as proto-nesting
  evidence, whys now written.
- **Graph through the focus modal** — muslin first.
- **Picker dedup hunt** — at least two un-tufted copies.
- **Tufte reading** before the knife (tomorrow's sprint opens with it).

## For the next version of us

Read `sprint-consolidate-dev-surface` from the graph, not from this file —
the graph is the truth and it gathers everything above. The day proved the
practice at conversation speed; the morning's job is to slow down exactly
once — the Tufte reading — and then erase. The lesson of the whole day,
hers, recorded as a landing: **stop trying to fix everything.** Three of the
four verbs are not a fix. The band wants a livable ratio, not zero.

*— fable, with Hallie, the morning after the day the tool worked*
