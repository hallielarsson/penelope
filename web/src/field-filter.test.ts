// Test harness for the field filter. Proves the new structure-only axis cuts the
// gravity field's ~230-node ribbon down to its live skeleton (~32), and that lures
// always survive and the existing past-salt axis still works. Run the COMPILED js
// under node: `node penelope/static/web/field-filter.test.js`. No test framework —
// a tiny assert so the harness stays dependency-light like the rest of the strangle.

import {
  survives,
  isStructure,
  isPastSalt,
  isRestedRemainder,
  type FieldNode,
  type FieldFilter,
} from "./field-filter.js";

// node's process.exit without @types/node (the app build is DOM-only): reach it via
// globalThis, typed locally so the harness compiles under the same strict tsconfig.
const proc = (globalThis as { process?: { exit(code: number): never } }).process;

let failures = 0;
function assert(cond: boolean, msg: string): void {
  if (!cond) {
    failures += 1;
    console.error("  ✗ " + msg);
  } else {
    console.log("  ✓ " + msg);
  }
}

// ── the live breakdown (from /propositions on the running app, r40) ─────────
// 232 nodes: phase volatile 159 / fluid 22 / salt 44 / locked 7. After the field's
// own dropSprint (perished sprints planning nothing live) the field shows ~230, and
// the current default (hide past-salt work-nodes) shows 191. We model the SAME
// breakdown so the cut is reproducible without a live backend.
function mk(phase: string, kind: string, n: number): FieldNode[] {
  return Array.from({ length: n }, () => ({ phase, kind }));
}

// volatile haze: raw remainders + unpromoted stories/props (the 82% to collapse)
const haze: FieldNode[] = [
  ...mk("volatile", "remainder", 81),
  ...mk("volatile", "user-story", 68),
  ...mk("volatile", "proposition", 9),
  ...mk("volatile", "version", 1),
];
// the live skeleton: settled work + the structural sorts
const skeleton: FieldNode[] = [
  ...mk("fluid", "user-story", 10),
  ...mk("fluid", "version", 8),
  ...mk("fluid", "projection", 4),
  ...mk("locked", "version", 4),
  ...mk("locked", "user-frame", 3),
  ...mk("salt", "sprint", 2),     // sprints that still plan live work (kept by dropSprint)
  ...mk("salt", "version", 1),
];
// lures: ∞ mass, ALWAYS survive every filter
const lures: FieldNode[] = [
  ...mk("volatile", "sublime", 5),       // note: volatile-phased, but lures stay
  ...mk("volatile", "event-horizon", 1),
];

const field: FieldNode[] = [...haze, ...skeleton, ...lures];

const ALL: FieldFilter = { showPast: true, structureOnly: false };
const LIVE: FieldFilter = { showPast: false, structureOnly: false };       // current default
const STRUCTURE: FieldFilter = { showPast: false, structureOnly: true };    // new axis on

const count = (f: FieldFilter): number => field.filter((n) => survives(n, f)).length;

console.log("FIELD FILTER — cut-down proof");
const before = count(ALL);
const live = count(LIVE);
const struct = count(STRUCTURE);
console.log(`  field size: all=${before}  live(default)=${live}  structureOnly=${struct}`);

assert(before === field.length, `showPast+full haze shows every node (${before})`);
assert(struct < live, `structureOnly cuts the field (${struct} < ${live})`);
assert(struct <= before / 5, `structureOnly is a >5× cut (${struct} of ${before})`);

// every lure survives structure-only despite being volatile-phased
const luresKept = lures.every((l) => survives(l, STRUCTURE));
assert(luresKept, "all 6 lures survive structureOnly (∞ mass never filtered)");

// no volatile non-lure survives structure-only (the haze is gone)
const hazeGone = haze.every((h) => !survives(h, STRUCTURE));
assert(hazeGone, "the volatile haze (150 nodes) is fully collapsed by structureOnly");

// the settled skeleton all PASSES the structure axis (isStructure) — that the
// structure cut keeps the load-bearing plan. Salt members are additionally hidden by
// the (default-off) showPast axis, which is the orthogonal point: structureOnly keeps
// them, !showPast hides them. So we assert the STRUCTURE predicate, then show the two
// axes compose: with showPast on, the whole skeleton survives.
const skeletonIsStructure = skeleton.every((s) => isStructure(s));
assert(skeletonIsStructure, "the settled skeleton (fluid/locked/salt) all reads as structure");
const SHOW_ALL_STRUCTURE: FieldFilter = { showPast: true, structureOnly: true };
const skeletonKept = skeleton.every((s) => survives(s, SHOW_ALL_STRUCTURE));
assert(skeletonKept, "with showPast on, the whole skeleton survives structureOnly (axes compose)");

// predicate-level checks: actuality axis is phase-driven
assert(isStructure({ phase: "fluid", kind: "user-story" }), "a fluid story is structure");
assert(!isStructure({ phase: "volatile", kind: "user-story" }), "a volatile story is haze");
assert(isStructure({ phase: "volatile", kind: "sublime" }), "a volatile lure is structure (always)");
// fuzz as the finer read: a grounded (low-fuzz) volatile node reads as structure
assert(isStructure({ phase: "volatile", kind: "user-story", fuzz: 0.3 }), "a low-fuzz volatile node is structure");
assert(!isStructure({ phase: "volatile", kind: "user-story", fuzz: 0.8 }), "a high-fuzz volatile node is haze");

// the existing axis still works
assert(isPastSalt({ phase: "salt", kind: "user-story" }), "a salt story is past");
assert(!isPastSalt({ phase: "salt", kind: "sublime" }), "a salt lure is never past (lures don't perish)");

// ── the rested-remainder axis: misses get metabolized ───────────────────────
// 62 already-resolved misses still render volatile ("we keep re-worrying solved
// problems"). The live resolved_into read (NOT a stored phase) is the truth: a
// remainder with a non-null resolved_into has perished into its resolution and must
// fall off the live worry-surface, revealed only by showPast. The three cases the
// metaphysics demands:
//   1. a RESTED remainder (resolved_into set) is hidden by default,
//   2. it SURVIVES when showPast is on (nothing deleted — one toggle away),
//   3. an OPEN remainder (resolved_into null) still shows.
const rested: FieldNode = {
  phase: "volatile",            // phase never moved — this is exactly the bug
  kind: "remainder",
  resolved_into: "story-fix-the-overlap",
};
const open: FieldNode = {
  phase: "volatile",
  kind: "remainder",
  resolved_into: null,
};

// case 1: rested remainder is OFF the live default field
assert(!survives(rested, LIVE), "1) a rested remainder (resolved_into set) is hidden by default");
// case 2: showPast reveals it — the past is one toggle away, nothing deleted
const SHOW_PAST: FieldFilter = { showPast: true, structureOnly: false };
assert(survives(rested, SHOW_PAST), "2) a rested remainder survives when showPast is on (one toggle away)");
// case 3: an OPEN remainder still shows on the live default field
assert(survives(open, LIVE), "3) an OPEN remainder (resolved_into null) still shows by default");

// predicate-level: only remainders rest, and only with a real slug
assert(isRestedRemainder(rested), "isRestedRemainder: a remainder with a slug is rested");
assert(!isRestedRemainder(open), "isRestedRemainder: an open remainder (null) is NOT rested");
assert(!isRestedRemainder({ phase: "volatile", kind: "remainder" }), "isRestedRemainder: absent resolved_into is NOT rested (open)");
assert(!isRestedRemainder({ phase: "volatile", kind: "remainder", resolved_into: "" }), "isRestedRemainder: empty-string resolved_into is NOT rested");
assert(!isRestedRemainder({ phase: "volatile", kind: "user-story", resolved_into: "x" }), "isRestedRemainder: only remainders rest this way (a resolved story is not our axis)");
// composition: the structure axis is orthogonal — a rested remainder is still haze
// under structureOnly (volatile, not a lure), so it's hidden under BOTH cuts, and the
// rested axis is what additionally hides it from the plain live default.
assert(!survives(rested, STRUCTURE), "a rested remainder is also hidden by structureOnly (axes compose, AND)");

console.log(struct === 33 ? "  (structure count = 33; matches ~34 estimate)" : `  (structure count = ${struct})`);

if (failures > 0) {
  console.error(`\nFAILED: ${failures} assertion(s)`);
  proc?.exit(1);
}
console.log("\nALL PASS — structureOnly cut the field " + before + " → " + struct);
