// EQUIVALENCE HARNESS for the focus-graph slice (run: node web/focusview.equiv.mjs).
//
// This is a d3-FORCE view, so the harness proves ONLY the PURE parts of renderFocus —
// the deterministic decisions the monolith made inline, transcribed VERBATIM below as the
// ORACLE and compared against the strangled functions:
//   · focusCanvasSize — the virtual-canvas size calc (fn = 1 + grounds + events).
//   · focusBoxFor     — the per-role box w/h.
//   · focusYBand      — the UP=lure / DOWN=origin+event / center=mid placement rule.
//   · focusSeedX      — the seed-x fan that starts the sim in-band.
//   · focusNodes      — the full node-shaping (roles + boxes + seeded positions).
//   · focusNodeHtml   — the node-face innerHTML (event / sublime-star / card).
// The d3 force simulation + .attr() chains + EDGE plumbing are NOT proven here — you can't
// equiv-prove a force layout headlessly, and that's expected for a d3 view (see traversal).
// 0 diffs on the pure parts is the bar.

import {
  focusCanvasSize,
  focusBoxFor,
  focusYBand,
  focusSeedX,
  focusNodes,
  focusNodeHtml,
} from "../penelope/static/web/focusview.js";

// ── escapeHtml ORACLE (the monolith's, transcribed — focusNodeHtml calls fit.escapeHtml,
//    which is byte-identical to penelope.js's escapeHtml). Needed so the html oracle
//    below produces the same strings without importing the TS build's helper. ──
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);

// ── ORACLE: renderFocus's inline logic, transcribed verbatim from penelope.js ──
function oracleCanvas(clientW, clientH, groundsLen, eventsLen) {
  const fn = 1 + groundsLen + eventsLen;
  const W = Math.max(clientW, 600 + fn * 70);
  const H = Math.max(clientH, 480 + fn * 30);
  return { W, H };
}
function oracleBox(role) {
  if (role === "center") return { w: 180, h: 52 };
  if (role === "lure") return { w: 168, h: 46 };
  if (role === "origin") return { w: 168, h: 46 };
  return { w: 168, h: 50 }; // event
}
function oracleY(role, H) {
  return role === "lure" ? H * 0.16
    : (role === "origin" || role === "event") ? H * 0.84
    : H * 0.5;
}
function oracleSeedX(i, W) {
  return W / 2 + (i % 2 ? 1 : -1) * (40 + (i % 5) * 30);
}
function oracleNodeHtml(d) {
  if (d.role === "event") {
    return `<div class="evt-node">
          <div class="evt-sha">◆ ${(d.commit_sha || "").slice(0, 8)}</div>
          <div class="evt-tag">${d.rotation_tag || "(untagged)"}</div>
          ${d.remainder ? `<div class="evt-rem">remainder: ${esc(d.remainder.slice(0, 70))}</div>` : ""}
        </div>`;
  }
  if (d.kind === "sublime") {
    return `<div class="fld-greenstar" title="a Sublime conception — a green light that recedes">
        <span class="gs-star">✦</span>
        <span class="gs-title">${esc((d.content || d.slug).slice(0, 56))}</span></div>`;
  }
  const ring = d.role === "center" ? "box-shadow:0 0 0 2px #fff,0 0 18px rgba(255,255,255,.5);" : "";
  return `<div class="fld-card" data-phase="${d.phase}" style="${ring}">
        <div class="fld-kind">${d.kind || "proposition"}</div>
        <div class="fld-title">${esc((d.content || d.slug).slice(0, 56))}</div>
      </div>`;
}

let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};
const eqObj = (got, want, label) => eq(JSON.stringify(got), JSON.stringify(want), label);

// ── focusCanvasSize × a battery (0s, small, large client overrides, big counts) ──
const clientWs = [0, 600, 720, 5000];
const clientHs = [0, 480, 900, 4000];
const counts = [0, 1, 3, 7, 20, 100];
for (const cw of clientWs) for (const ch of clientHs)
  for (const g of counts) for (const ev of counts) {
    eqObj(focusCanvasSize(cw, ch, g, ev), oracleCanvas(cw, ch, g, ev), `canvas ${cw}×${ch} g${g} e${ev}`);
  }

// ── focusBoxFor × every role ──
for (const role of ["center", "lure", "origin", "event"]) {
  eqObj(focusBoxFor(role), oracleBox(role), `box ${role}`);
}

// ── focusYBand × every role × a range of H ──
for (const role of ["center", "lure", "origin", "event"]) {
  for (const H of [0, 480, 481, 900, 4000.5]) {
    eq(focusYBand(role, H), oracleY(role, H), `yband ${role} H${H}`);
  }
}

// ── focusSeedX × i 0..30 × a couple Ws (exercises i%2 and i%5 buckets) ──
for (const W of [600, 720, 5000]) for (let i = 0; i <= 30; i++) {
  eq(focusSeedX(i, W), oracleSeedX(i, W), `seedX i${i} W${W}`);
}

// ── focusNodes: a full shaping (roles + boxes + seeded x/y) against an inline oracle ──
function oracleNodes(data, W, H) {
  const center = { ...data.center, slug: data.center.slug, role: "center", ...oracleBox("center"), x: 0, y: 0 };
  const lures = (data.lures ?? []).map((l) => ({ ...l, slug: l.slug, role: "lure", ...oracleBox("lure"), x: 0, y: 0 }));
  const origins = (data.grounds ?? []).map((g) => ({ ...g, slug: g.slug, role: "origin", ...oracleBox("origin"), x: 0, y: 0 }));
  const events = data.events.map((e) => ({ ...e, slug: `event:${(e.commit_sha ?? "").slice(0, 8)}`, role: "event", ...oracleBox("event"), x: 0, y: 0 }));
  const nodes = [center, ...lures, ...origins, ...events];
  nodes.forEach((d, i) => { d.y = oracleY(d.role, H); d.x = oracleSeedX(i, W); });
  return nodes;
}
const sampleData = {
  center: { slug: "story-a", content: "Center story", kind: "proposition", phase: "concrescing" },
  lures: [
    { slug: "sublime-nj", content: "New Jersey horizon", kind: "sublime", phase: null },
    { slug: "version-1", content: "v1 best possible", kind: "version", phase: "satisfied" },
  ],
  grounds: [
    { slug: "rem-1", content: "an observation", kind: "remainder", phase: "perished" },
    { slug: "rem-2", content: "another", kind: "remainder", phase: "perished" },
    { slug: "rem-3", content: "third", kind: "remainder", phase: "perished" },
  ],
  events: [
    { commit_sha: "abcdef1234", rotation_tag: "F", remainder: "the miss left over" },
    { commit_sha: "00ff99", rotation_tag: null, remainder: null },
  ],
  edges: [],
};
{
  const { W, H } = focusCanvasSize(720, 480, sampleData.grounds.length, sampleData.events.length);
  eqObj(focusNodes(sampleData, W, H), oracleNodes(sampleData, W, H), "nodes sample");
}
// empty/minimal cases
const minData = { center: { slug: "lone", content: "alone", kind: null, phase: null }, events: [], edges: [] };
{
  const { W, H } = focusCanvasSize(720, 480, 0, 0);
  eqObj(focusNodes(minData, W, H), oracleNodes(minData, W, H), "nodes minimal");
}

// ── focusNodeHtml × the three faces × edge cases (missing fields, html in content,
//    long content clipped, long remainder clipped, untagged event) ──
const htmlCases = [
  { slug: "c", role: "center", kind: "proposition", phase: "concrescing", content: "A centered card" },
  { slug: "c2", role: "center", kind: null, phase: null, content: "" }, // falls back to slug, default kind
  { slug: "l", role: "lure", kind: "version", phase: "satisfied", content: "A lure card with <b>html</b> & stuff" },
  { slug: "s", role: "lure", kind: "sublime", phase: null, content: "A sublime green light that recedes as you near it and keeps going past 56 chars long" },
  { slug: "s2", role: "center", kind: "sublime", phase: null, content: "" }, // sublime face wins over center ring; falls back to slug
  { slug: "o", role: "origin", kind: "remainder", phase: "perished", content: "an origin observation with \"quotes\" and 'apostrophes'" },
  { slug: "e1", role: "event", commit_sha: "deadbeefcafe", rotation_tag: "Fix", remainder: "a remainder that goes on well past the seventy character clip boundary for sure yes indeed" },
  { slug: "e2", role: "event", commit_sha: "", rotation_tag: null, remainder: null }, // empty sha, untagged, no rem
  { slug: "e3", role: "event", commit_sha: "abc", rotation_tag: "F", remainder: "short <b>&</b>" },
];
for (const d of htmlCases) {
  eq(focusNodeHtml(d), oracleNodeHtml(d), `html ${d.role} ${d.slug}`);
}

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
