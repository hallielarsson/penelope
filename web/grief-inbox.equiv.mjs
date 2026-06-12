// Equivalence harness for the Grief Inbox strangle (matches fit.ts's rigor: many
// cases, 0 diffs). It runs the OLD inline renderLanes() pure logic — copied VERBATIM
// from penelope.js — against the NEW typed exports, over a battery of inputs, and
// asserts byte-identical output. If anything diverges it prints the diff and exits 1.
//
// Run: node grief-inbox.equiv.mjs   (from web/)

// the module self-mounts onto window; shim it so the import is side-effect-safe in node.
globalThis.window = globalThis.window || {};

const mod = await import("../penelope/static/web/grief-inbox.js");
const {
  metabolizedCount,
  groupByReporter,
  inboxHeadHtml,
  laneHeadHtml,
  groupHeadHtml,
} = mod;

// ── escapeHtml, copied VERBATIM from penelope.js (line 1456) so the OLD markup
//    closures below reproduce the monolith exactly. ──────────────────────────
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ── OLD logic, copied VERBATIM from renderLanes() (penelope.js 234–291) ──────
function OLD_metabolized(STATE) {
  return (STATE.remainderStats && STATE.remainderStats.resolved) || null;
}
function OLD_headHtml(openCount, metabolized) {
  return `<h2>🕯 Grief Inbox</h2>`
    + `<p>The raw misses — “this doesn’t work right.” <b>${openCount} open</b>`
    + (metabolized != null ? ` · <span class="gi-done">${metabolized} already metabolized</span>` : ``)
    + `. Promote a miss into a fix, or skip it to the Shadow Realm. (Aims live on the <b>Board</b>.)</p>`;
}
function OLD_laneHtml(openCount) {
  return `<h2><span class="dot"></span>Remainders (raw misses)<span class="count">${openCount}</span></h2>`;
}
function OLD_groupHtml(reporter, count) {
  return `<span class="gi-reporter">${escapeHtml(reporter)}</span>`
    + `<span class="gi-group-count">${count}</span>`;
}
function OLD_groupByReporter(rems) {
  const byReporter = {};
  rems.forEach(r => { const k = r.reported_by || "anon"; (byReporter[k] ||= []).push(r); });
  return Object.entries(byReporter)
    .sort((a, b) => b[1].length - a[1].length);
}

// ── battery ──────────────────────────────────────────────────────────────────
const reporters = [null, undefined, "", "anon", "hallie", "claude", "qwen", "a", "b", "c",
  "<script>", "O'Brien", 'he said "hi"', "a&b", "tom <tim>"];
let cases = 0, diffs = 0;
const reportDiff = (label, a, b) => {
  diffs++;
  console.error(`DIFF [${label}]\n  OLD: ${JSON.stringify(a)}\n  NEW: ${JSON.stringify(b)}`);
};
const eq = (label, a, b) => { cases++; if (a !== b) reportDiff(label, a, b); };

// metabolizedCount over a spread of stats shapes (incl falsy-0 fold, null, missing)
for (const stats of [null, undefined, {}, { resolved: 0 }, { resolved: 1 }, { resolved: 42 },
  { resolved: null }, { resolved: undefined }, { resolved: -1 }, { other: 5 }]) {
  const old = OLD_metabolized({ remainderStats: stats });
  const neu = metabolizedCount(stats);
  cases++; if (old !== neu) reportDiff(`metabolized ${JSON.stringify(stats)}`, old, neu);
}

// inboxHeadHtml over openCount × metabolized matrix
for (const openCount of [0, 1, 2, 7, 999]) {
  for (const metabolized of [null, 0, 1, 5, 123]) {
    eq(`head ${openCount}/${metabolized}`, OLD_headHtml(openCount, metabolized), inboxHeadHtml(openCount, metabolized));
  }
  eq(`lane ${openCount}`, OLD_laneHtml(openCount), laneHeadHtml(openCount));
}

// groupHeadHtml over reporter × count (exercises escapeHtml through the seam)
for (const rep of reporters) {
  for (const count of [1, 3, 17]) {
    const r = rep == null ? "anon" : rep; // group head always gets a concrete key
    eq(`grouphead ${JSON.stringify(r)}/${count}`, OLD_groupHtml(r, count), groupHeadHtml(r, count));
  }
}

// groupByReporter: build random-ish remainder lists, compare the ordered grouping
// (reporter order AND each group's member order AND counts) structurally.
function mkRems(spec) {
  // spec: array of reporter keys; content is the index so we can track member order
  return spec.map((rep, i) => ({ slug: `rem-${i}`, content: `miss ${i}`, reported_by: rep }));
}
const lists = [
  [],
  ["hallie"],
  ["hallie", "hallie", "hallie"],
  ["hallie", "claude", "hallie", "qwen", "claude", "hallie"],
  [null, "", "anon", null],                 // all fold to "anon"
  ["a", "b", "c", "a", "b", "a"],
  ["z", "y", "x", "w"],                      // all singletons — stable order check
  ["claude", "hallie", "claude", "hallie"],  // tie on count — stable order check
  Array.from({ length: 50 }, (_, i) => ["p", "q", "r"][i % 3]),
];
const serialize = (grouping) =>
  JSON.stringify(grouping.map(([rep, grp]) => [rep, grp.map(r => r.content)]));
for (const spec of lists) {
  const rems = mkRems(spec);
  const old = OLD_groupByReporter(rems);
  const neu = groupByReporter(rems);
  cases++;
  const so = serialize(old), sn = serialize(neu);
  if (so !== sn) reportDiff(`groupByReporter ${JSON.stringify(spec)}`, so, sn);
}

console.log(`grief-inbox equivalence: ${cases} cases, ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
