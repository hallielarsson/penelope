// EQUIVALENCE HARNESS for the spike-view slice (run: node web/spikeview.equiv.mjs).
// Proves the strangled spike-view MODEL produces the SAME strings the monolith's inline
// renderSpikeView templates did — the head block, a role lane (header + cards + truncation),
// and the per-occasion card chips — for a battery of inputs. Pure strings, no DOM.
// Mirrors standup.equiv.mjs / topology.equiv.mjs: ORACLEs transcribed verbatim from
// penelope.js, compared to the typed model's output. 0 diffs is the bar.

import {
  SPIKE_OBSERVERS,
  SPIKE_ROLE_ORDER,
  SPIKE_ROLE_GLOSS,
  groupByRole,
  roleCountsStr,
  observerButtonsHtml,
  spikeHeadHtml,
  occCardHtml,
  roleLaneHtml,
  laneLimit,
  emptyHtml,
  unreachableHtml,
} from "../penelope/static/web/spikeview.js";

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]),
  );

// ── ORACLEs: the monolith's inline templates, transcribed verbatim (penelope.js) ──
const ORACLE_OBSERVERS = ["hallie", "claude", "newcomer"];
const ORACLE_ROLE_ORDER = ["contested", "miss", "landing", "lure", "held"];
const ORACLE_ROLE_GLOSS = {
  contested: "landed-on AND still felt as a miss — the contest the old grammar laundered into a calm 'landing'. It glows here.",
  miss: "an open felt-miss — grief still live, not yet divided into a successor.",
  landing: "a hit lands on it — including, now, landing on a remainder (Hit-on-a-miss, unsayable in the old schema).",
  lure: "prehended-toward — a live aim reaches for it.",
  held: "merely held alive — no stronger relation reads off its edges yet.",
};

function oracleObsBtns(observer) {
  return ORACLE_OBSERVERS.map((o) =>
    `<button class="sv-obs${o === observer ? " active" : ""}" data-obs="${o}">${o}</button>`).join("");
}

function oracleHead(observer, roleCounts, contestedN) {
  const obsBtns = oracleObsBtns(observer);
  return `<div class="grief-inbox-head spikeview-head">`
    + `<h2>⊹ One-table grammar <span class="spikeview-sub">— every occasion in one table; modality READ at the prehension, never stored</span></h2>`
    + `<p>The same plan as the Board, said in the new grammar: a story, a miss, and a hit are all <b>occasions</b> (the FK wall is gone). `
    + `Role, phase, yield, contested — all <b>read live from the edges</b>, not columns. <span class="spikeview-counts">${escapeHtml(roleCounts)}</span></p>`
    + `<div class="sv-observer"><span class="sv-obs-label">read this board as:</span> ${obsBtns}`
    + ` <span class="sv-obs-note">phase is frame-relative — the same occasion reads a different phase to a different line. (One stored phase column could never.)</span></div>`
    + (contestedN
        ? `<p class="spikeview-contested-flag">⚠ <b>${contestedN} contested</b> — a fix landed AND it is still felt as a miss. The old grammar laundered this into a serene 'landing'. Here it glows.</p>`
        : `<p class="spikeview-contested-flag none">no contested nodes in the current plan — but the grammar can say it (see the acceptance test).</p>`)
    + `</div>`;
}

function oracleOccCard(role, r) {
  const phase = escapeHtml(r.phase || "—");
  const yld = (r.yield_score === 0 || r.yield_score) ? r.yield_score : "—";
  return `<div class="sv-occ sv-occ-${role}" data-slug="${escapeHtml(r.slug)}" tabindex="0" role="listitem"`
    + ` aria-label="${escapeHtml(role)}: ${escapeHtml((r.content || r.slug).slice(0, 80))} — phase ${phase}, yield ${yld}">`
    + `<span class="sv-occ-content">${escapeHtml((r.content || r.slug).slice(0, 110))}</span>`
    + `<span class="sv-occ-meta">`
    + `<span class="sv-chip sv-phase-${phase}">${phase}</span>`
    + `<span class="sv-chip sv-yield" title="yield (computed, never stored)">yield ${yld}</span>`
    + (r.contested ? `<span class="sv-chip sv-contested-chip" title="landings=${r.landings} open_misses=${r.open_misses}">⚠ contested</span>` : ``)
    + (r.landings ? `<span class="sv-chip sv-landings">▲${r.landings}</span>` : ``)
    + (r.open_misses ? `<span class="sv-chip sv-openmiss">▽${r.open_misses}</span>` : ``)
    + `<span class="sv-chip sv-density" title="live prehensions holding it">·${r.density}</span>`
    + `</span></div>`;
}

function oracleRoleLane(role, group) {
  if (!group || !group.length) return "";
  const lim = role === "held" ? 40 : 200;
  let html = `<div class="lane sv-role-lane sv-role-${role}">`
    + `<h2><span class="dot"></span>${role}<span class="count">${group.length}</span>`
    + `<span class="sv-role-gloss">${escapeHtml(ORACLE_ROLE_GLOSS[role] || "")}</span></h2>`
    + `<div class="cards sv-occ-cards">`;
  group.slice(0, lim).forEach((r) => { html += oracleOccCard(role, r); });
  if (group.length > lim)
    html += `<div class="sv-more">… +${group.length - lim} more ${escapeHtml(role)} (truncated for legibility)</div>`;
  html += `</div></div>`;
  return html;
}

function oracleEmpty() {
  return `<div class="grief-inbox-head"><h2>⊹ One-table grammar</h2>`
    + `<p>The spike schema is absent or empty from this role — <b>honest empty</b>, not an error. The live tool is unaffected.</p></div>`;
}

function oracleUnreachable(err) {
  return `<div class="empty">the spike grammar is not reachable (honest empty). ${escapeHtml(String(err))}</div>`;
}

// ── the battery ────────────────────────────────────────────────────────────────
let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};
const eqJSON = (got, want, label) => eq(JSON.stringify(got), JSON.stringify(want), label);

// consts copied faithfully
eqJSON([...SPIKE_OBSERVERS], ORACLE_OBSERVERS, "const OBSERVERS");
eqJSON([...SPIKE_ROLE_ORDER], ORACLE_ROLE_ORDER, "const ROLE_ORDER");
eqJSON({ ...SPIKE_ROLE_GLOSS }, ORACLE_ROLE_GLOSS, "const ROLE_GLOSS");

// observer buttons × each observer (incl. one not in the list → none active)
for (const obs of [...ORACLE_OBSERVERS, "stranger"]) {
  eq(observerButtonsHtml(obs), oracleObsBtns(obs), `obsBtns ${obs}`);
}

// head block × observer × contestedN (0 → "none" line, >0 → ⚠ flag) × counts-string escaping
for (const obs of ORACLE_OBSERVERS) {
  for (const cn of [0, 1, 7]) {
    const counts = `contested:${cn} · miss:3 · landing:0 · lure:2 · held:9`;
    eq(spikeHeadHtml(obs, counts, cn), oracleHead(obs, counts, cn), `head ${obs} cn=${cn}`);
  }
}
// counts string with content that needs escaping (defensive — counts is escapeHtml'd)
eq(spikeHeadHtml("hallie", `a<b>&"'`, 2), oracleHead("hallie", `a<b>&"'`, 2), "head escaping counts");

// ── occasion-card chips × the full quirk battery ────────────────────────────────
const clip = "x".repeat(150); // >110 (content clip) and >80 (aria clip)
const rowCases = [
  // [label, row]
  ["plain", { role: "miss", slug: "s-plain", content: "a plain occasion", phase: "open", yield_score: 5, contested: false, landings: 0, open_misses: 0, density: 1 }],
  ["contested-true", { role: "contested", slug: "s-con", content: "contested one", phase: "fix", yield_score: 3, contested: true, landings: 2, open_misses: 1, density: 4 }],
  ["yield-zero", { role: "landing", slug: "s-yz", content: "yield is zero", phase: "done", yield_score: 0, contested: false, landings: 1, open_misses: 0, density: 2 }],
  ["yield-missing", { role: "lure", slug: "s-ym", content: "no yield field at all", phase: "aim", contested: false, landings: 0, open_misses: 0, density: 1 }],
  ["yield-null", { role: "held", slug: "s-yn", content: "yield null", phase: "held", yield_score: null, contested: false, landings: 0, open_misses: 0, density: 0 }],
  ["yield-number", { role: "miss", slug: "s-yf", content: "yield 0.42", phase: "open", yield_score: 0.42, contested: false, landings: 0, open_misses: 0, density: 3 }],
  ["landings>0 openmiss>0", { role: "landing", slug: "s-both", content: "both counts live", phase: "land", yield_score: 7, contested: false, landings: 5, open_misses: 4, density: 6 }],
  ["landings0 openmiss0", { role: "miss", slug: "s-zero", content: "both counts zero", phase: "open", yield_score: 1, contested: false, landings: 0, open_misses: 0, density: 1 }],
  ["escaping-content", { role: "miss", slug: "s-esc<x>", content: `needs <escaping> & "quotes" 'too'`, phase: "<p>", yield_score: 2, contested: true, landings: 1, open_misses: 1, density: 1 }],
  ["clip>110", { role: "lure", slug: "s-clip", content: clip, phase: "open", yield_score: 9, contested: false, landings: 0, open_misses: 0, density: 1 }],
  ["no-content (slug fallback)", { role: "held", slug: "s-noco", phase: "held", yield_score: 4, contested: false, landings: 0, open_misses: 0, density: 1 }],
  ["phase-missing", { role: "miss", slug: "s-nophase", content: "no phase → —", yield_score: 1, contested: false, landings: 0, open_misses: 0, density: 1 }],
];
for (const role of ORACLE_ROLE_ORDER) {
  for (const [lbl, r] of rowCases) {
    eq(occCardHtml(role, r), oracleOccCard(role, r), `occ ${role} ${lbl}`);
  }
}

// ── role lane × each role (exercises gloss + dot/count header) + truncation ─────
const smallGroup = rowCases.slice(0, 3).map(([, r]) => r);
for (const role of ORACLE_ROLE_ORDER) {
  eq(roleLaneHtml(role, smallGroup), oracleRoleLane(role, smallGroup), `lane ${role} small`);
  eq(roleLaneHtml(role, []), oracleRoleLane(role, []), `lane ${role} empty`);
  eq(roleLaneHtml(role, undefined), oracleRoleLane(role, undefined), `lane ${role} undefined`);
}
// truncation: held clips at 40, others at 200 — exercise BOTH limits with groups over them.
const mkGroup = (n) => Array.from({ length: n }, (_, i) =>
  ({ role: "x", slug: `s-${i}`, content: `occ ${i}`, phase: "open", yield_score: i, contested: i % 3 === 0, landings: i % 2, open_misses: (i + 1) % 2, density: i }));
eq(roleLaneHtml("held", mkGroup(45)), oracleRoleLane("held", mkGroup(45)), "lane held trunc 45>40");
eq(roleLaneHtml("held", mkGroup(40)), oracleRoleLane("held", mkGroup(40)), "lane held exact 40 (no trunc)");
eq(roleLaneHtml("miss", mkGroup(205)), oracleRoleLane("miss", mkGroup(205)), "lane miss trunc 205>200");
eq(roleLaneHtml("miss", mkGroup(200)), oracleRoleLane("miss", mkGroup(200)), "lane miss exact 200 (no trunc)");

// laneLimit
eq(String(laneLimit("held")), "40", "laneLimit held");
for (const role of ["contested", "miss", "landing", "lure"]) eq(String(laneLimit(role)), "200", `laneLimit ${role}`);

// ── grouping + counts helper ────────────────────────────────────────────────────
const rows = [
  { role: "miss", slug: "m1" }, { role: "contested", slug: "c1" },
  { role: "miss", slug: "m2" }, { role: "held", slug: "h1" }, { role: "lure", slug: "l1" },
];
const byRole = groupByRole(rows);
eqJSON(byRole.miss.map((r) => r.slug), ["m1", "m2"], "groupByRole miss order");
eqJSON(byRole.contested.map((r) => r.slug), ["c1"], "groupByRole contested");
eq(roleCountsStr(byRole), "contested:1 · miss:2 · landing:0 · lure:1 · held:1", "roleCountsStr");
eq(roleCountsStr(groupByRole([])), "contested:0 · miss:0 · landing:0 · lure:0 · held:0", "roleCountsStr empty");

// ── empty / error states ────────────────────────────────────────────────────────
eq(emptyHtml(), oracleEmpty(), "emptyHtml");
for (const err of [new Error("boom"), "string err", { toString: () => "obj err" }]) {
  eq(unreachableHtml(err), oracleUnreachable(err), `unreachableHtml ${String(err)}`);
}

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
