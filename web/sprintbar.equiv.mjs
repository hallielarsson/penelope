// EQUIVALENCE HARNESS for the sprint-bar slice (run: node web/sprintbar.equiv.mjs).
// Proves the strangled model produces the SAME strings the monolith's inline templates did —
// the chip className (× is_current × lens-match × mode), the chip innerHTML (× grieving ×
// names needing escaping), and the short-name derivation (× a battery of names: prefix, gloss,
// plain, unicode, long). Pure strings, no DOM. 0 diffs is the bar.

import {
  sprintShortName,
  sprintChipClass,
  sprintChipHtml,
} from "../penelope/static/web/sprintbar.js";

// ── ORACLE: the monolith's logic, transcribed verbatim (penelope.js) ──

// escapeHtml — verbatim copy of the monolith/fit.ts escape (same 5 entities).
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function oracleEscapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);
}

function oracleShortName(content) {
  let s = (content || "").replace(/^Sprint:\s*/i, "");
  const dash = s.search(/\s[—–-]\s/);
  if (dash > 0) s = s.slice(0, dash);
  return s.trim().slice(0, 28) || content;
}

function oracleChipClass(s, lens) {
  return "sb-sprint" + (s.is_current ? " current" : "")
    + (lens.mode === "sprint" && lens.sprint === s.slug ? " active" : "");
}

function oracleChipHtml(s) {
  return oracleEscapeHtml(oracleShortName(s.content || s.slug))
    + (s.grieving > 0 ? `<span class="grieve" title="grieving · requires reflow">🕯</span>` : "");
}

let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};

// ── sprintChipClass × is_current × lens.mode × lens.sprint match/no-match ──
const sprintsForClass = [
  { slug: "sprint-a", content: "Sprint: A", is_current: true },
  { slug: "sprint-b", content: "Sprint: B", is_current: false },
  { slug: "sprint-c", content: "Sprint: C" }, // is_current undefined
];
const lenses = [
  { mode: "sprint", sprint: "sprint-a" }, // matches a
  { mode: "sprint", sprint: "sprint-z" }, // matches none
  { mode: "all" },                         // not sprint mode
  { mode: "lens", sprint: "sprint-a" },    // sprint slug set but wrong mode
];
for (const s of sprintsForClass) for (const lens of lenses) {
  eq(sprintChipClass(s, lens), oracleChipClass(s, lens), `class ${s.slug} cur=${s.is_current} lens=${lens.mode}/${lens.sprint}`);
}

// ── sprintChipHtml × grieving (0, undefined, >0) × names needing escaping ──
const htmlSprints = [
  { slug: "sprint-plain", content: "Sprint: The Graph Reads True", grieving: 0 },
  { slug: "sprint-grieve", content: "Sprint: Needs Reflow", grieving: 3 },
  { slug: "sprint-undef", content: "Sprint: No Grieve Field" }, // grieving undefined
  { slug: "sprint-esc", content: "Sprint: A & B <tag> \"q\" 'a'", grieving: 1 },
  { slug: "sprint-noslug-content", grieving: 0 }, // falls back to slug for name
  { slug: "sprint-gloss", content: "Sprint: Short Name — the long gloss tail here", grieving: 2 },
];
for (const s of htmlSprints) {
  eq(sprintChipHtml(s), oracleChipHtml(s), `html ${s.slug} grieve=${s.grieving}`);
}

// ── sprintShortName × a battery (prefix, gloss, plain, unicode, long, empty) ──
const names = [
  "Sprint: The Graph Reads True",
  "Sprint: Short Name — the long gloss tail here",
  "Plain name no prefix",
  "Name with — em-dash gloss after",
  "Name with – en-dash gloss after",
  "Name with - hyphen gloss after",
  "sprint: lowercase prefix variant",
  "SPRINT: Upper Prefix",
  "café münchen — über gloss",
  "A very long sprint name that definitely exceeds the twenty-eight character clip boundary",
  "   ",          // whitespace-only → falls back to content
  "",             // empty → falls back to content
  "Sprint: ",     // prefix only → falls back
  "no-space-dash-not-a-gloss",
];
for (const nm of names) eq(sprintShortName(nm), oracleShortName(nm), `short "${nm.slice(0, 24)}"`);

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
