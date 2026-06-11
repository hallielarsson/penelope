// EQUIVALENCE HARNESS for the aim-board slice (run: node web/aimboard.equiv.mjs).
// Proves the strangled column-head model produces the SAME innerHTML string the monolith's
// inline template did — the `<h2>` (label + count + why-button) + `.col-gloss` (gloss + <em>why</em>,
// both escapeHtml'd). Battery: each AIM_COLS entry × counts {0,1,42} + a synthetic column whose
// gloss/why need escaping (& < > " '). Pure strings, no DOM. 0 diffs is the bar.

import { AIM_COLS, aimColHeadHtml } from "../penelope/static/web/aimboard.js";
import { escapeHtml, makeHarness } from "./harness.mjs";

// ── ORACLE: the monolith's head/gloss template, transcribed verbatim ──
function oracleHead(col, count) {
  return `<h2>${col.label}<span class="count">${count}</span>`
    + `<button class="why" title="why?">?</button></h2>`
    + `<div class="col-gloss">${escapeHtml(col.gloss)} <em>${escapeHtml(col.why)}</em></div>`;
}

const { eq, done } = makeHarness();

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

done();
