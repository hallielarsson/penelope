// EQUIVALENCE HARNESS for the aim-board slice (run: node web/aimboard.equiv.mjs).
// Proves the strangled column-head model produces the SAME innerHTML string the monolith's
// inline template did — the `<h2>` (label + count + why-button) + `.col-gloss` (gloss + <em>why</em>,
// both escapeHtml'd). Battery: each AIM_COLS entry × counts {0,1,42} + a synthetic column whose
// gloss/why need escaping (& < > " '). Pure strings, no DOM. 0 diffs is the bar.

import { AIM_COLS, aimColHeadHtml } from "../penelope/static/web/aimboard.js";

// ── ORACLE: the monolith's escapeHtml + head/gloss template, transcribed verbatim ──
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);
}
function oracleHead(col, count) {
  return `<h2>${col.label}<span class="count">${count}</span>`
    + `<button class="why" title="why?">?</button></h2>`
    + `<div class="col-gloss">${escapeHtml(col.gloss)} <em>${escapeHtml(col.why)}</em></div>`;
}

let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};

// each real column × a battery of counts
for (const col of AIM_COLS) for (const n of [0, 1, 42]) {
  eq(aimColHeadHtml(col, n), oracleHead(col, n), `${col.key} n=${n}`);
}

// a synthetic column whose gloss/why exercise every escape (& < > " ')
const escCol = {
  key: "esc",
  label: "Esc & <Test>",
  gloss: `Drag "this" & <that> onto 'it'`,
  why: `Why? <em>5 < 6 & 7 > "x"</em> it's 'fine'`,
};
for (const n of [0, 1, 42]) {
  eq(aimColHeadHtml(escCol, n), oracleHead(escCol, n), `esc n=${n}`);
}

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
