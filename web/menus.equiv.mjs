// EQUIVALENCE HARNESS for the move-menu slice (run: node web/menus.equiv.mjs).
// Proves the strangled model produces the SAME strings the monolith's inline templates did —
// the three head builders (Move/Aim/Depends, incl the 28/24-char clips + escaping), the
// item innerHTML (✓ tick × "current" chip × labels needing escaping), the aim item's
// 70-char clip, and the two .mm-empty lines. Pure strings, no DOM. 0 diffs is the bar.

import {
  moveMenuHeadHtml,
  aimMenuHeadHtml,
  dependsMenuHeadHtml,
  menuItemHtml,
  aimItemHtml,
  menuEmptyHtml,
  AIM_EMPTY_TEXT,
  DEPENDS_EMPTY_TEXT,
} from "../penelope/static/web/menus.js";

// ── escapeHtml: transcribed verbatim from the monolith (penelope.js) ──
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ── ORACLEs: the monolith's templates, transcribed verbatim (penelope.js) ──
function oracleMoveHead(slug) {
  return `<div class="mm-head">Move “${escapeHtml((slug || "").slice(0, 28))}” into a sprint</div>`;
}
function oracleAimHead(sprintName) {
  return `<div class="mm-head">Aim a story into “${escapeHtml(sprintName)}”</div>`;
}
function oracleDependsHead(slug) {
  return `<div class="mm-head">“${escapeHtml((slug || "").slice(0, 24))}” depends on…</div>`;
}
// Move-menu item: `${here ? "✓ " : ""}${escapeHtml(content||slug)}${is_current ? " <span ...>current</span>" : ""}`
// Depends-menu item: `${here ? "✓ " : ""}${escapeHtml(content||slug)}` (no chip)
function oracleItem(label, here, current) {
  return `${here ? "✓ " : ""}${escapeHtml(label)}`
    + (current ? ` <span class="mm-cur">current</span>` : "");
}
// Aim-menu item: `escapeHtml((content||slug).slice(0, 70))`
function oracleAimItem(label) {
  return escapeHtml((label || "").slice(0, 70));
}
// the .mm-empty line, and the two exact copies
function oracleEmpty(text) {
  return `<div class="mm-empty">${text}</div>`;
}
const ORACLE_AIM_EMPTY = "no unaimed stories — the backlog is empty";
const ORACLE_DEPENDS_EMPTY = "no other stories to depend on";

let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};

// ── head builders × a battery (clip boundaries 28/24, escaping, empty/undefined) ──
const slugs = [
  "fix-login",
  "a-fairly-long-slug-that-crosses-both-clip-boundaries-28-and-24-chars",
  "needs <escape> & \"quotes\" 'too'",
  "exactly-twenty-eight-chars!!",   // 28 chars exactly
  "",
];
for (const s of slugs) {
  eq(moveMenuHeadHtml(s), oracleMoveHead(s), `moveHead "${s.slice(0, 20)}"`);
  eq(dependsMenuHeadHtml(s), oracleDependsHead(s), `dependsHead "${s.slice(0, 20)}"`);
}
const sprintNames = [
  "The Graph Reads True",
  "Sprint: <b>raw</b> & risky",
  "café münchen — gloss tail",
  "",
];
for (const n of sprintNames) eq(aimMenuHeadHtml(n), oracleAimHead(n), `aimHead "${n.slice(0, 20)}"`);

// ── menuItemHtml: {checked} × {currentChip} × labels needing escaping ──
const labels = [
  "Plain label",
  "Has & ampersand",
  "Has <tags> and \"quotes\" and 'apostrophes'",
  "café münchen",
  "",
];
for (const label of labels) {
  for (const checked of [false, true]) {
    for (const currentChip of [false, true]) {
      eq(
        menuItemHtml(label, { checked, currentChip }),
        oracleItem(label, checked, currentChip),
        `item "${label.slice(0, 16)}" c=${checked} chip=${currentChip}`,
      );
    }
  }
  // default opts (no checked/chip)
  eq(menuItemHtml(label), oracleItem(label, false, false), `item-default "${label.slice(0, 16)}"`);
}

// ── aim item: 70-char clip + escaping ──
const aimLabels = [
  "short story",
  "this story title is well over seventy characters long so the slice clip at 70 is exercised here for real",
  "needs <escape> & before the clip boundary so escaping happens after slicing the raw text",
  "café münchen unaimed",
  "",
];
for (const label of aimLabels) eq(aimItemHtml(label), oracleAimItem(label), `aimItem "${label.slice(0, 16)}"`);

// ── empty states ──
eq(menuEmptyHtml(AIM_EMPTY_TEXT), oracleEmpty(ORACLE_AIM_EMPTY), "aim-empty");
eq(menuEmptyHtml(DEPENDS_EMPTY_TEXT), oracleEmpty(ORACLE_DEPENDS_EMPTY), "depends-empty");
eq(AIM_EMPTY_TEXT, ORACLE_AIM_EMPTY, "aim-empty-text");
eq(DEPENDS_EMPTY_TEXT, ORACLE_DEPENDS_EMPTY, "depends-empty-text");

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
