// EQUIVALENCE HARNESS for the sprint-view slice (run: node web/sprintview.equiv.mjs).
// Proves the strangled model produces the SAME strings + grouping the monolith's renderSprintView
// did — every band innerHTML builder (society head, band head × {is_current}×{shipped}×{grieving}×
// {dates}×{count} incl names needing escaping, sub-group head, empty band, band class, now-line,
// past-void) and the pure bandsBySociety grouping/sort over a sprints+edges fixture. The ORACLES
// are transcribed VERBATIM from penelope.js (the monolith is ground truth). 0 diffs is the bar.

import {
  societyHeaderHtml,
  bandHeadHtml,
  subGroupHeadHtml,
  emptyBandHtml,
  bandClassName,
  nowLineHtml,
  pastVoidHtml,
  bandsBySociety,
} from "../penelope/static/web/sprintview.js";

// escapeHtml — verbatim copy of web/src/fit.ts (so the oracle escapes exactly as the slice does)
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);
}

// ── ORACLES: the monolith's templates, transcribed verbatim (penelope.js) ─────

function oracleSocietyHeader(title, sub) {
  return `<span class="sv-society-title">${escapeHtml(title)}</span>`
    + `<span class="sv-society-sub">${escapeHtml(sub)}</span>`;
}

function oracleBandClass(sprint, isShipped, isPast) {
  const kind = sprint.kind || "sprint";
  return "sv-band"
    + (sprint.is_current ? " current" : "")
    + (` society-${kind}`)
    + (isShipped ? " shipped" : "")
    + (isPast ? " past" : "");
}

function oracleBandHead(sprint, isShipped, myDates, count) {
  return `<span class="sv-name">${escapeHtml(sprint.content || sprint.slug)}</span>`
    + (sprint.is_current ? `<span class="sv-tag now">▸ standing here now</span>` : "")
    + (isShipped ? `<span class="sv-tag shipped-tag">✓ shipped</span>` : "")
    + (sprint.grieving > 0 ? `<span class="grieve" title="grieving · requires reflow">🕯 reflow owed</span>` : "")
    + myDates.map(d => `<span class="sv-date" title="a predicted date (projection) — re-predict if it slips">📅 ${escapeHtml(d.when || d.date)}</span>`).join("")
    + `<span class="sv-count">${count}</span>`;
}

function oracleEmptyBand(kind, isShipped) {
  return isShipped
    ? `<div class="sv-empty">shipped — its stories perished into it</div>`
    : `<div class="sv-empty">this ${kind} lures toward nothing yet — aim a story at it</div>`;
}

function oracleSubHead(key, label, count) {
  return `<div class="sv-sub-head"><span class="dot dot-${key}"></span>${label}<span class="sv-sub-count">${count}</span></div>`;
}

function oracleNowLine() {
  return `<span class="sv-nowline-label">▾ the present · below is the past ▾</span>`;
}

function oraclePastVoid() {
  return `<span>no sprint has perished yet — the past is empty.<br>`
    + `as sprints salt and drop off, they'll settle here, beneath now.</span>`;
}

// the monolith's bandsBySociety, transcribed verbatim (with STATE/PHASE_ORDER threaded as args)
const PHASE_ORDER = { volatile: 0, fluid: 1, salt: 2, locked: 3 };
function oracleBandsBySociety(all, prehensions) {
  const sprints = all.filter(s => (s.kind || "sprint") === "sprint");
  const versions = all.filter(s => s.kind === "version");
  const vIdx = Object.fromEntries(all.map((s, i) => [s.slug, i]));
  const sBySlug = Object.fromEntries(sprints.map(s => [s.slug, s]));
  const predecessorOf = {};
  (prehensions || []).forEach(e => {
    if (e.predicate === "prehends" && sBySlug[e.subject] && sBySlug[e.object])
      predecessorOf[e.subject] = e.object;
  });
  const depth = {};
  const depthOf = (slug, seen = new Set()) => {
    if (slug in depth) return depth[slug];
    if (seen.has(slug)) return 0;
    seen.add(slug);
    const pred = predecessorOf[slug];
    depth[slug] = pred ? depthOf(pred, seen) + 1 : 0;
    return depth[slug];
  };
  sprints.forEach(s => depthOf(s.slug));
  const sIdx = Object.fromEntries(all.map((s, i) => [s.slug, i]));
  sprints.sort((a, b) => (depth[b.slug] - depth[a.slug]) || (sIdx[b.slug] - sIdx[a.slug]));
  versions.sort((a, b) => (PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase]) || (vIdx[b.slug] - vIdx[a.slug]));
  return { sprints, versions };
}

// ── compare ───────────────────────────────────────────────────────────────────
let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};

// ── society header (incl escaping) ──
const headerCases = [
  ["⏱ Sprints", "the time axis — calendar windows we stand in"],
  ["✦ Versions", "the perfection axis — each project's ladder toward its horizon"],
  ["<b>tag & \"quote\"</b>", "a 'sub' with <html> & \"quotes\""],
];
for (const [t, s] of headerCases) eq(societyHeaderHtml(t, s), oracleSocietyHeader(t, s), `societyHeader "${t.slice(0,16)}"`);

// ── band head: {is_current}×{isShipped}×{grieving 0/>0}×{count}×{dates} + names needing escaping ──
const names = ["r40 — the build sprint", `Tom & Jerry's <"cut">`, ""];
const dateSets = [[], [{ when: "2026-W27" }], [{ date: "2026-06-30" }, { when: "end of June & <soon>" }]];
for (const content of names) {
  for (const is_current of [true, false]) {
    for (const isShipped of [true, false]) {
      for (const grieving of [0, 2]) {
        for (const count of [0, 5]) {
          for (const dates of dateSets) {
            const sprint = { slug: "sprint-x", content, is_current, grieving };
            eq(bandHeadHtml(sprint, isShipped, dates, count),
               oracleBandHead(sprint, isShipped, dates, count),
               `bandHead cur=${is_current} ship=${isShipped} grief=${grieving} n=${count} d=${dates.length} "${content.slice(0,10)}"`);
          }
        }
      }
    }
  }
}
// name fallback to slug when content empty (covered by content="" above) + missing grieving field
eq(bandHeadHtml({ slug: "sprint-fallback" }, false, [], 3),
   oracleBandHead({ slug: "sprint-fallback" }, false, [], 3), "bandHead no-content no-grieving");

// ── sub-group head ──
const subCases = [
  ["doable", "Do-able now", 0], ["doable", "Do-able now", 4],
  ["blocked", "Concrescing · blocked", 1], ["open", "Not yet aimed / open", 12],
];
for (const [k, l, n] of subCases) eq(subGroupHeadHtml(k, l, n), oracleSubHead(k, l, n), `subHead ${k} ${n}`);

// ── empty band {isShipped} × kind ──
for (const kind of ["sprint", "version"]) for (const isShipped of [true, false])
  eq(emptyBandHtml(kind, isShipped), oracleEmptyBand(kind, isShipped), `emptyBand ${kind} ship=${isShipped}`);

// ── band class combos ──
const classCases = [
  [{ kind: "sprint", is_current: true }, false, false],
  [{ kind: "sprint", is_current: false }, false, true],
  [{ kind: "version", is_current: false }, true, true],
  [{ kind: "version", is_current: false }, false, false],
  [{ is_current: false }, false, false], // kind defaults to sprint
  [{ kind: "version", is_current: true }, true, true],
];
for (const [sp, sh, pa] of classCases)
  eq(bandClassName(sp, sh, pa), oracleBandClass(sp, sh, pa), `bandClass ${sp.kind||"sprint"} ship=${sh} past=${pa}`);

// ── now-line + past-void ──
eq(nowLineHtml(), oracleNowLine(), "nowLine");
eq(pastVoidHtml(), oraclePastVoid(), "pastVoid");

// ── bandsBySociety: grouping + sort order over a fixture ──
// sprints with a prehends chain a→b→c (c newest, deepest) + an unchained d; versions across phases.
const fixture = [
  { slug: "sa", kind: "sprint" },               // idx 0, depth 0
  { slug: "sb", kind: "sprint" },               // idx 1, depth 1 (prehends sa)
  { slug: "sc", kind: "sprint" },               // idx 2, depth 2 (prehends sb)
  { slug: "sd", kind: "sprint" },               // idx 3, depth 0 (unchained)
  { slug: "vsalt",  kind: "version", phase: "salt" },     // idx 4
  { slug: "vfluid", kind: "version", phase: "fluid" },    // idx 5
  { slug: "vvol",   kind: "version", phase: "volatile" }, // idx 6
];
const edges = [
  { predicate: "prehends", subject: "sb", object: "sa" },
  { predicate: "prehends", subject: "sc", object: "sb" },
  { predicate: "plans", subject: "sc", object: "ignore" }, // non-prehends → ignored
];
const grouped = bandsBySociety(fixture, edges);
const oracleGrouped = oracleBandsBySociety(fixture, edges);
eq(grouped.sprints.map(s => s.slug).join(","), oracleGrouped.sprints.map(s => s.slug).join(","), "bandsBySociety sprints order");
eq(grouped.versions.map(s => s.slug).join(","), oracleGrouped.versions.map(s => s.slug).join(","), "bandsBySociety versions order");
// explicit expectation (sanity, not just slice==oracle): sc(d2),sb(d1),then sd&sa(d0) by idx desc → sd,sa
eq(grouped.sprints.map(s => s.slug).join(","), "sc,sb,sd,sa", "bandsBySociety sprints EXPECT sc,sb,sd,sa");
// versions: volatile(0) above fluid(1) above salt(2) → vvol,vfluid,vsalt
eq(grouped.versions.map(s => s.slug).join(","), "vvol,vfluid,vsalt", "bandsBySociety versions EXPECT vvol,vfluid,vsalt");

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
