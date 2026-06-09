// EQUIVALENCE HARNESS for the topology-header slice (run: node web/topology.equiv.mjs).
// Proves the strangled model produces the SAME strings the monolith's inline templates did —
// the head HTML, the sublime-card innerHTML (× counts), and the sprint-slug derivation
// (× a battery of names incl punctuation/clip cases). Pure strings, no DOM. 0 diffs is the bar.

import {
  topoHeadHtml,
  sublimeCardHtml,
  sprintSlugFromContent,
  precipitatedCount,
} from "../penelope/static/web/topology.js";

// ── ORACLE: the monolith's templates, transcribed verbatim (penelope.js) ──
function oracleHead() {
  return `<div class="sv-topo-head">⌖ the receding horizons` +
    `<span class="sv-topo-sub">sublimes that LURE the cuts below — aim the projection here</span></div>`;
}
function oracleSublimeCard(label, hint, n) {
  return `<span class="sv-sublime-name">${label}</span>` +
    `<span class="sv-sublime-hint">${hint}</span>` +
    `<span class="sv-sublime-count" title="sprints precipitated from here">${n} precipitated</span>`;
}
function oracleSlug(content) {
  return "sprint-" + content.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
}

let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};

// head
eq(topoHeadHtml(), oracleHead(), "head");

// sublime card × labels × counts
const cards = [
  ["🌫 Connecticut", "Near Future — cuts coalesce here"],
  ["🌙 New Jersey", "All Future — the far horizon"],
];
for (const [label, hint] of cards) for (const n of [0, 1, 3, 17, 100]) {
  eq(sublimeCardHtml(label, hint, n), oracleSublimeCard(label, hint, n), `card ${label} ${n}`);
}

// slug derivation × a battery (spaces, punctuation, leading/trailing junk, >50 clip, unicode)
const names = [
  "Fix the login flow",
  "  Spaces  Around  ",
  "Punc!tu@ation#&*(here)",
  "---leading and trailing dashes---",
  "A very long cut name that definitely exceeds the fifty character clip boundary so the slice path is exercised here",
  "MiXeD CaSe And 123 Numbers",
  "café münchen", // non-ascii → stripped to dashes
];
for (const nm of names) eq(sprintSlugFromContent(nm), oracleSlug(nm), `slug "${nm.slice(0, 24)}"`);

// precipitatedCount over a sample topology
const topo = { precipitated: [
  { sublime: "sublime-ct-near-future", sprint: "sprint-a" },
  { sublime: "sublime-ct-near-future", sprint: "sprint-b" },
  { sublime: "sublime-nj-all-future", sprint: "sprint-c" },
] };
eq(String(precipitatedCount(topo, "sublime-ct-near-future")), "2", "count ct");
eq(String(precipitatedCount(topo, "sublime-nj-all-future")), "1", "count nj");
eq(String(precipitatedCount({}, "sublime-ct-near-future")), "0", "count empty");

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
