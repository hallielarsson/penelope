// EQUIVALENCE HARNESS for the stand-up slice (run: node web/standup.equiv.mjs).
// Proves the strangled stand-up MODEL produces the SAME strings the monolith's
// inline templates did — the col-head HTML, the block-tag text, and the slot
// field/verb/act per column — for a battery of inputs. Pure strings, no DOM.
// Mirrors card.equiv.mjs: an ORACLE transcribed verbatim from penelope.js, compared
// to the typed model's output. 0 diffs is the bar.

import {
  STANDUP_COLS,
  colHeadHtml,
  blockTagText,
  slotModel,
} from "../penelope/static/web/standup.js";

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]),
  );

// ── ORACLE: the monolith's inline templates, transcribed verbatim (penelope.js) ──
function oracleColHead(c, count, compact) {
  return (
    `<div class="su-col-head"><span class="su-dot su-dot-${c.dot}"></span>` +
    `${c.label}<span class="su-col-count">${count}</span>` +
    (compact ? "" : `<span class="su-col-hint">${c.hint}</span>`)
  );
}
function oracleBlockTag(colKey, blockedBy) {
  if (colKey === "blocked" && blockedBy) {
    return blockedBy === "dependency" ? "⇲ waiting on a dependency" : "✋ awaiting sign-off";
  }
  return null;
}
// Oracle updated for story-the-slot-pattern-completes-every-column:
// done → full sign-off form (verdict toggles + felt + remainder)
// blocked → mode-switch (depends-on story | owed sign-off)
// doing → who input + optional user quick-picks
function oracleSlotFields(colKey, others, users = []) {
  if (colKey === "doing") {
    const userBtns = users.map((u) =>
      `<button type="button" class="su-who-pick" data-who="${escapeHtml(u)}">${escapeHtml(u)}</button>`
    ).join("");
    return `<input class="su-slot-who" type="text" placeholder="assign to (name)…">` +
      (userBtns ? `<div class="su-who-picks">${userBtns}</div>` : "");
  }
  if (colKey === "next") return `<div class="su-slot-note">unassign — drop this story back to the open pool</div>`;
  if (colKey === "done") {
    return `<div class="su-verdict-row">` +
      `<button type="button" class="su-verdict" data-land="hit" aria-pressed="false">✓ landed</button>` +
      `<button type="button" class="su-verdict" data-land="miss" aria-pressed="false">✗ didn't</button>` +
      `</div>` +
      `<input class="su-slot-felt" type="text" placeholder="what you felt — your read…">` +
      `<input class="su-slot-rem" type="text" placeholder="remainder (anything else you noticed)">`;
  }
  // blocked
  const signerOpts = `<option value="">— owed sign-off from whom? —</option>` +
    users.map((u) => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join("");
  return `<div class="su-block-mode-row">` +
    `<button type="button" class="su-block-mode active" data-mode="dep">⇲ depends on story</button>` +
    `<button type="button" class="su-block-mode" data-mode="sig">✋ owed sign-off</button>` +
    `</div>` +
    `<div class="su-pick-wrap" data-block-select="dep">` +
      `<input class="su-pick-input" type="text" placeholder="type to filter stories…" autocomplete="off">` +
      `<input class="su-slot-dep" type="hidden" value="">` +
      `<div class="su-pick-list"></div>` +
    `</div>` +
    `<select class="su-slot-signer" data-block-select="sig" style="display:none">${signerOpts}</select>`;
}
const oracleVerb = { doing: "assign", next: "send to Next", done: "sign off", blocked: "mark blocked" };
const oracleAct = { doing: "assign", next: "unassign", done: "sign-off", blocked: "depend" };

// ── the battery ──────────────────────────────────────────────────────────────
let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};

const counts = [0, 1, 7, 42, 100];
const compacts = [false, true];
for (const c of STANDUP_COLS) {
  for (const n of counts) for (const compact of compacts) {
    eq(colHeadHtml(c, n, compact), oracleColHead(c, n, compact), `colHead ${c.key} ${n} ${compact}`);
  }
}

const blockedCases = [null, undefined, "dependency", "sign-off", "weird"];
for (const c of STANDUP_COLS) for (const b of blockedCases) {
  eq(blockTagText(c.key, b), oracleBlockTag(c.key, b), `blockTag ${c.key} ${b}`);
}

const otherSets = [
  [],
  [{ value: "story-a", label: "A short one" }],
  [
    { value: "story-b", label: "A run-on story label that is definitely longer than the fifty-character clip boundary so the slice clip is exercised" },
    { value: "story-c", label: "needs <escaping> & \"quotes\" 'too'" },
  ],
];
for (const c of STANDUP_COLS) for (const others of otherSets) {
  const m = slotModel(c.key, others);
  eq(m.fieldsHtml, oracleSlotFields(c.key, others), `slotFields ${c.key} [${others.length}]`);
  eq(m.verb, oracleVerb[c.key], `slotVerb ${c.key}`);
  eq(m.act, oracleAct[c.key], `slotAct ${c.key}`);
}
// with users
const userSets = [[], ["hallie", "claude"]];
for (const c of STANDUP_COLS) for (const others of otherSets) for (const users of userSets) {
  const m = slotModel(c.key, others, users);
  eq(m.fieldsHtml, oracleSlotFields(c.key, others, users), `slotFields+users ${c.key} [${others.length}] [${users.length}]`);
}

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
