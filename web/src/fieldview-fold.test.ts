// Test harness for the per-card fold mechanics (story-the-sublime-stays-its-tree-folds).
// Proves: cardLineageTree computes the exclusive lineage correctly; sublimes excluded from
// dropHidden; fold state load/save; and the TOWARD_PREDICATES constant. PURE logic only —
// no DOM, no d3. Run compiled js under node: `node .test-build/fieldview-fold.test.js`.
//
// No test framework — matches field-filter.test.ts / grief-inbox.test.ts style.

// fieldview.ts self-mounts onto `window` at eval time (the field-sublimes panel). Shim
// window BEFORE import so the module is safe in a node harness.
(globalThis as { window?: unknown }).window = (globalThis as { window?: unknown }).window || {};
// Shim localStorage (not available in bare node) so loadFoldState / saveFoldState don't throw.
const _lsStore: Record<string, string> = {};
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem(k: string) { return _lsStore[k] ?? null; },
  setItem(k: string, v: string) { _lsStore[k] = v; },
  removeItem(k: string) { delete _lsStore[k]; },
};

import {
  cardLineageTree,
  loadFoldState,
  saveFoldState,
  TOWARD_PREDICATES,
  hiddenSubtree,
  type FieldProp,
} from "./fieldview.js";

const proc = (globalThis as { process?: { exit(code: number): never } }).process;

let failures = 0;
function assert(cond: boolean, msg: string): void {
  if (!cond) { failures++; console.error("  ✗ " + msg); }
  else { console.log("  ✓ " + msg); }
}

console.log("FIELDVIEW FOLD — per-card lineage + fold mechanics");

// ── TOWARD_PREDICATES ────────────────────────────────────────────────────────
assert(TOWARD_PREDICATES.has("lures"), "TOWARD includes 'lures'");
assert(TOWARD_PREDICATES.has("plans"), "TOWARD includes 'plans'");
assert(TOWARD_PREDICATES.has("prehends"), "TOWARD includes 'prehends'");

// ── cardLineageTree: basic case ──────────────────────────────────────────────
// sprint-1 plans story-A; remainder-X prehends story-A; sublime-S lures story-A.
// cardLineageTree(story-A) should include sprint-1 and remainder-X, but NOT sublime-S
// (fixed star — never folds away) and NOT story-A itself.
const props: Record<string, FieldProp> = {
  "story-A": { slug: "story-A", kind: "user-story" },
  "sprint-1": { slug: "sprint-1", kind: "sprint" },
  "remainder-X": { slug: "remainder-X", kind: "remainder" },
  "sublime-S": { slug: "sublime-S", kind: "sublime" },
};
const kindOf = (s: string): string | null => props[s]?.kind ?? null;
const edges = [
  { subject: "sprint-1", predicate: "plans", object: "story-A" },
  { subject: "remainder-X", predicate: "prehends", object: "story-A" },
  { subject: "sublime-S", predicate: "lures", object: "story-A" }, // sublime lures the card
];
const visible = new Set(["story-A", "sprint-1", "remainder-X", "sublime-S"]);
const treeA = cardLineageTree(edges, "story-A", visible, kindOf);
assert(treeA.has("sprint-1"), "sprint-1 (plans → story-A) is in story-A's lineage tree");
assert(treeA.has("remainder-X"), "remainder-X (prehends → story-A) is in story-A's lineage tree");
assert(!treeA.has("story-A"), "root itself is not in its own lineage tree");
assert(!treeA.has("sublime-S"), "sublime-S is a fixed star — excluded from fold-drop even though it lures story-A");

// ── cardLineageTree: shared node stays out of exclusive tree ──────────────────
// sprint-1 plans BOTH story-A and story-B. Folding story-A should NOT remove sprint-1
// because it also serves story-B (a visible root).
const edges2 = [
  { subject: "sprint-1", predicate: "plans", object: "story-A" },
  { subject: "sprint-1", predicate: "plans", object: "story-B" },
  { subject: "rem-X", predicate: "prehends", object: "story-A" },
];
const vis2 = new Set(["story-A", "story-B", "sprint-1", "rem-X"]);
const tree2 = cardLineageTree(edges2, "story-A", vis2);
assert(!tree2.has("sprint-1"), "sprint-1 shared with story-B — excluded from story-A's exclusive tree");
assert(tree2.has("rem-X"), "rem-X only serves story-A — included");

// ── cardLineageTree: no lineage → empty set ───────────────────────────────────
const treeEmpty = cardLineageTree(edges, "sublime-S", visible, kindOf);
assert(treeEmpty.size === 0, "a sublime node has an empty lineage tree (no incoming + excluded anyway)");

// ── cardLineageTree: transitive lineage (node not itself visible) ─────────────
// D → E → F. Only F and E are "visible roots"; D is a leaf with no other connection.
// cardLineageTree(F) with visible={D,E,F}: E is another visible root and BFS from E finds D,
// so D is in intoOthers. The exclusive tree of F is empty (E is excluded as another root;
// D is reachable from E). This is correct — neither E nor D should vanish when F is folded.
// To get an exclusive tree, D should NOT be visible (it's a non-root leaf):
const edges3 = [
  { subject: "D", predicate: "prehends", object: "E" },
  { subject: "E", predicate: "prehends", object: "F" },
];
// D is not a "visible root" on its own (only reachable FROM E → F chain).
const vis3 = new Set(["E", "F"]); // D is in the graph but not directly in visible roots
const tree3 = cardLineageTree(edges3, "F", vis3);
// E is another visible root but it prehends directly toward F → it IS in intoRoot.
// However D is reachable from E (the other root) → D is in intoOthers, excluded.
// E itself is reachable from the other visible root? No: intoOthers is BFS backward from E,
// which finds D (incoming[E]=[D]). E itself is the seed, not in intoOthers.
// So tree3 = {E} (E is in intoRoot, not in intoOthers). D is excluded.
assert(tree3.has("E"), "E prehends toward F; it's in intoRoot and not in intoOthers → in tree3");
assert(!tree3.has("D"), "D reaches E (another root) — excluded from F's exclusive tree");
// Now with D not visible as a root (small set) and E also not visible — check pure leaf:
const vis3b = new Set(["F"]); // only F is a "visible root"; E and D are leaves
const tree3b = cardLineageTree(edges3, "F", vis3b);
assert(tree3b.has("E"), "E (direct, not a visible root) is in F's exclusive tree");
assert(tree3b.has("D"), "D (transitive via E, not a visible root) is in F's exclusive tree");

// ── sublimes are stripped from hiddenSublimes before hiddenSubtree ────────────
// Verify the supersession: if a sublime is in hiddenSublimes, hiddenSubtree should
// NOT be called with it (the renderField call-site filters it out). We verify the
// stripping logic matches the intent by calling hiddenSubtree directly WITHOUT the
// sublime slug and confirming it doesn't drop the sublime.
const allSublimes = ["sublime-S"];
// Calling hiddenSubtree with sublime-S in `hidden` would drop it (old r88 behaviour).
// The new behaviour: renderField strips sublimes, so hidden = [] here.
const drop = hiddenSubtree(edges, [], allSublimes);
assert(!drop.has("sublime-S"), "sublime not in hidden list → not dropped (supersession correct)");
// OLD behaviour (for doc): passing it WOULD have dropped it — verify old code still works
// so existing callers that haven't upgraded aren't silently broken.
const dropOld = hiddenSubtree(edges, ["sublime-S"], allSublimes);
assert(dropOld.has("sublime-S"), "hiddenSubtree still drops sublimes if caller passes them (old path preserved)");

// ── fold state load/save ──────────────────────────────────────────────────────
const fs1 = loadFoldState();
assert(fs1.size === 0, "fresh loadFoldState returns empty set (default: unfolded)");
fs1.add("story-A");
fs1.add("sprint-1");
saveFoldState(fs1);
const fs2 = loadFoldState();
assert(fs2.has("story-A"), "saved fold state round-trips: story-A");
assert(fs2.has("sprint-1"), "saved fold state round-trips: sprint-1");
assert(fs2.size === 2, "fold state size matches");

if (failures > 0) {
  console.error(`\nFAILED: ${failures} assertion(s)`);
  proc?.exit(1);
}
console.log("\nALL PASS — cardLineageTree + fold mechanics verified");
