// EQUIVALENCE HARNESS for the gravity-field slice (run: node web/fieldview.equiv.mjs).
//
// renderField runs NO force simulation — its layout is DETERMINISTIC, so a LARGE part of
// it is genuinely pure and is proven here against an ORACLE transcribed VERBATIM from
// penelope.js (the monolith is ground truth):
//   · fieldWidth            — W = max(640, containerW − 24).
//   · isHorizon / isLureKind — the kind predicates.
//   · fuzzOf                — phase + density + invalid-bucket → fuzz.
//   · buildBuckets          — slug→bucket from the rerack.
//   · liveSprintPlans / dropSprint / isPastSaltInline — declutter + fallback filter.
//   · nodeWidth / nodeHeight — per-kind box sizing (incl sublime/horizon/card).
//   · fieldNodes            — the full node-model shaping (mass/horizon/bucket/fuzz/w/h).
//   · sprintStratifiedLayout — the ENTIRE deterministic placement (seriality strata, BFS
//                             ownership, rank bands, wrap-to-width, final x/y). The big one.
//   · fieldHeight           — the grow-down H2.
//   · clip / KIND_LABEL / fieldNodeHtml — the node-face innerHTML (horizon/star/card).
//   · fuzzOpacity / fuzzFilter / fieldAriaLabel — the fuzz→style + aria derivations.
// The d3 SVG plumbing, a11y-tree DOM wiring, filter buttons, click handlers, and
// scroll-to-now are NOT proven (impure DOM) — expected for a view. 0 diffs is the bar.

import {
  fieldWidth,
  isHorizon,
  isLureKind,
  fuzzOf,
  buildBuckets,
  liveSprintPlans,
  dropSprint,
  isPastSaltInline,
  nodeWidth,
  nodeHeight,
  fieldNodes,
  sprintStratifiedLayout,
  fieldHeight,
  clip,
  KIND_LABEL,
  fieldNodeHtml,
  fuzzOpacity,
  fuzzFilter,
  fieldAriaLabel,
} from "../penelope/static/web/fieldview.js";

// ── escapeHtml + the fit helpers transcribed (the monolith's, byte-identical to fit.js,
//    which fieldview imports). Needed so the html/sizing oracles match without importing
//    the TS build's helpers. ──
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);

function oCardFitHeight(text) {
  const shown = (text || "").slice(0, 90);
  const charsPerLine = 23;
  const lines = Math.max(1, Math.min(5, Math.ceil(shown.length / charsPerLine)));
  const KIND_BAR = 15, FOOT = 18, TITLE_LINE = 14, PAD = 6;
  return KIND_BAR + PAD + lines * TITLE_LINE + FOOT;
}
const SUBLIME_CLIP = 90, SUBLIME_CHARW = 7.0, SUBLIME_MINW = 140, SUBLIME_MAXW = 300;
function oSublimeFitWidth(text) {
  const n = Math.min((text || "").length, SUBLIME_CLIP);
  return Math.round(Math.max(SUBLIME_MINW, Math.min(SUBLIME_MAXW, 34 + n * SUBLIME_CHARW)));
}
function oSublimeFitHeight(text) {
  const n = Math.min((text || "").length, SUBLIME_CLIP);
  const charsPerLine = Math.max(8, Math.floor((oSublimeFitWidth(text) - 34) / SUBLIME_CHARW));
  const lines = Math.max(1, Math.min(4, Math.ceil(n / charsPerLine)));
  return 18 + lines * 17;
}
const CARD_W = 168;

// ── ORACLE: renderField's inline logic, transcribed verbatim from penelope.js ──
function oWidth(cw) { return Math.max(640, cw - 24); }
function oIsHorizon(p) { return p.kind === "event-horizon"; }
function oIsLure(p) { return p.kind === "event-horizon" || p.kind === "sublime"; }
const PHASE_FUZZ = { salt: 0, locked: 0, fluid: 0.4, volatile: 0.75 };
function oFuzz(p, bucket) {
  if (oIsLure(p)) return 0;
  let f = PHASE_FUZZ[p.phase] ?? 0.6;
  const density = p.prehension_density ?? 0;
  f += density >= 3 ? 0 : (3 - density) * 0.08;
  if (bucket === "invalid") f += 0.15;
  return Math.max(0, Math.min(1, f));
}
function oBuckets(rerack) {
  const bucketOf = {};
  const r = rerack || {};
  (r.do_able_now || []).forEach((s) => (bucketOf[s.slug] = "doable"));
  (r.concrescing || []).forEach((s) => (bucketOf[s.slug] = "concresce"));
  (r.invalidated || []).forEach((s) => (bucketOf[s.slug] = "invalid"));
  return bucketOf;
}
function oLivePlans(state) {
  const live = new Set();
  (state.prehensions || []).forEach((e) => {
    if (e.predicate === "plans") {
      const child = state.props[e.object];
      if (child && child.phase !== "salt") live.add(e.subject);
    }
  });
  return live;
}
function oDropSprint(p, live) {
  return p.kind === "sprint" && p.phase === "salt" && !live.has(p.slug);
}
function oPastSalt(p) {
  return p.phase === "salt" && !oIsLure(p)
    && (p.kind === "user-story" || p.kind === "version" || p.kind === "proposition" || p.kind === "artifact");
}
function oNodeWidth(p) {
  return oIsHorizon(p) ? 170 : p.kind === "sublime" ? oSublimeFitWidth(p.content || p.slug) : CARD_W;
}
function oNodeHeight(p) {
  return oIsHorizon(p) ? 84
    : p.kind === "sublime" ? oSublimeFitHeight(p.content || p.slug)
    : oCardFitHeight(p.content || p.slug, p.kind);
}
function oNodes(props, bucketOf) {
  return props.map((p) => ({
    slug: p.slug, content: p.content, phase: p.phase, kind: p.kind, is_current: p.is_current,
    mass: oIsLure(p) ? Infinity : (p.prehension_density ?? 0) + 1,
    horizon: oIsHorizon(p),
    bucket: bucketOf[p.slug],
    fuzz: oFuzz(p, bucketOf[p.slug]),
    w: oNodeWidth(p), h: oNodeHeight(p), x: 0, y: 0,
  }));
}
function oLayout(nodes, prehensions, byslug, W) {
  const out = {};
  nodes.forEach((n) => { out[n.slug] = []; });
  prehensions.forEach((e) => { if (byslug[e.subject] && byslug[e.object]) out[e.subject].push(e.object); });
  const isLure = (s) => { const k = byslug[s]?.kind; return k === "event-horizon" || k === "sublime"; };
  const isPast = (s) => { const k = byslug[s]?.kind; return k === "remainder" || k === "hamartia"; };
  const isSprint = (s) => byslug[s]?.kind === "sprint";
  const allSprints = nodes.filter((n) => n.kind === "sprint").map((n) => n.slug);
  const predecessorOf = {};
  prehensions.forEach((e) => {
    if (e.predicate === "prehends" && isSprint(e.subject) && isSprint(e.object)) predecessorOf[e.subject] = e.object;
  });
  const seriality = {};
  function serial(s, seen = new Set()) {
    if (s in seriality) return seriality[s];
    if (seen.has(s)) return 0;
    seen.add(s);
    const p = predecessorOf[s];
    return (seriality[s] = (p && isSprint(p)) ? serial(p, seen) + 1 : 0);
  }
  allSprints.forEach((s) => serial(s));
  const sprintOrder = [...allSprints].sort((a, b) => (seriality[b] - seriality[a]) || (a < b ? -1 : 1));
  const stratumOf = Object.fromEntries(sprintOrder.map((s, i) => [s, i]));
  const nStrata = Math.max(sprintOrder.length, 1);
  const owner = {}, hop = {};
  sprintOrder.forEach((s) => { owner[s] = s; hop[s] = 0; });
  let frontier = sprintOrder.map((s) => s);
  let dist = 0;
  const seen = new Set(sprintOrder);
  while (frontier.length) {
    const next = [];
    dist += 1;
    frontier.forEach((cur) => {
      (out[cur] || []).forEach((t) => {
        if (seen.has(t)) return;
        if (isSprint(t) || isLure(t)) return;
        seen.add(t);
        owner[t] = owner[cur];
        hop[t] = dist;
        next.push(t);
      });
    });
    frontier = next;
  }
  const SUBLIME_ROWS = 2;
  const PAST_RANK = SUBLIME_ROWS + nStrata + 1;
  function rankOf(n) {
    if (n.kind === "event-horizon") return 0;
    if (n.kind === "sublime") return 1;
    if (isPast(n.slug)) return PAST_RANK;
    const s = owner[n.slug];
    if (s == null) return PAST_RANK - 1;
    return SUBLIME_ROWS + stratumOf[s];
  }
  const bands = {};
  nodes.forEach((n) => { const r = rankOf(n); (bands[r] ??= []).push(n); });
  Object.values(bands).forEach((row) => row.sort((a, b) =>
    (a.kind === "sprint" ? 0 : 1) - (b.kind === "sprint" ? 0 : 1)
    || (hop[a.slug] || 0) - (hop[b.slug] || 0)));
  const ranks = Object.keys(bands).map(Number).sort((a, b) => a - b);
  const gapX = 24, gapY = 34, pad = 24;
  let y = 50;
  ranks.forEach((r) => {
    const row = bands[r];
    let lineW = pad, lines = [[]];
    row.forEach((n) => {
      if (lineW + n.w + gapX > W - pad && lines[lines.length - 1].length) { lines.push([]); lineW = pad; }
      lines[lines.length - 1].push(n); lineW += n.w + gapX;
    });
    lines.forEach((line) => {
      const total = line.reduce((s, n) => s + n.w + gapX, 0) - gapX;
      let x = Math.max(pad, (W - total) / 2);
      const rowH = Math.max(...line.map((n) => n.h));
      line.forEach((n) => { n.x = x + n.w / 2; n.y = y + rowH / 2; x += n.w + gapX; });
      y += rowH + gapY;
    });
    y += 18;
  });
  return nodes;
}
function oHeight(nodes, baseH = 520) {
  if (nodes.length === 0) return baseH;
  return Math.max(baseH, Math.max(...nodes.map((n) => n.y + n.h / 2)) + 60);
}
function oClip(s, n) {
  s = s || "";
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(" ");
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).trimEnd() + "…";
}
const O_KIND_LABEL = {
  "user-story": "story", "sprint": "sprint", "sublime": "goal",
  "event-horizon": "goal", "remainder": "miss", "artifact": "artifact",
  "projection": "plan", "proposition": "note", "user-frame": "person",
};
function oNodeHtml(d) {
  if (d.horizon) {
    return `<div class="whl-fig" title="The Event Horizon — the apophatic bound · ∞ mass · recedes as you near it; not a goal, a limit">
        <div class="whl-fig-seam"></div>
        <div class="whl-fig-label">✦ The Event Horizon ✦</div>
      </div>`;
  }
  if (d.kind === "sublime") {
    return `<div class="fld-greenstar" title="${esc(d.content || d.slug)} — a guiding goal that recedes as you near it">
        <span class="gs-star">✦</span>
        <span class="gs-title">${esc(oClip(d.content || d.slug, 90))}</span></div>`;
  }
  const cls = d.bucket === "doable" ? "fld-doable" : d.bucket === "invalid" ? "fld-invalid" : "";
  return `<div class="fld-card ${cls}" data-phase="${d.phase}" title="${esc(d.content || d.slug)}">
        <div class="fld-kind">${O_KIND_LABEL[d.kind] || d.kind || "note"}</div>
        <div class="fld-title">${esc(oClip(d.content || d.slug, 90))}</div>
        <div class="fld-foot"><span class="chip phase-${d.phase}">${d.phase}</span></div>
      </div>`;
}
function oOpacity(fuzz) { return (1 - fuzz * 0.4).toFixed(2); }
function oFilter(fuzz) {
  return fuzz > 0.05
    ? `drop-shadow(0 0 ${(1 + fuzz * 7).toFixed(1)}px rgba(0,0,0,${(0.15 + fuzz * 0.25).toFixed(2)}))`
    : null;
}
function oAria(d) {
  return `${d.kind || "note"}${d.is_current ? " (current)" : ""}: ` + `${d.content || d.slug} — phase ${d.phase}`;
}

let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 16) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};
const eqObj = (got, want, label) => eq(JSON.stringify(got), JSON.stringify(want), label);

// ── fieldWidth × a battery (0s, small, large, sub-floor that clamps to 640) ──
for (const cw of [0, 100, 600, 664, 720, 1024, 5000]) {
  eq(fieldWidth(cw), oWidth(cw), `width ${cw}`);
}

// ── the kind/fuzz/sizing predicates × every kind × phase × density × bucket ──
const KINDS = ["event-horizon", "sublime", "user-story", "version", "proposition", "artifact",
  "remainder", "hamartia", "sprint", "projection", "user-frame", null, "weird"];
const PHASES = ["salt", "locked", "fluid", "volatile", null, "concrescing"];
const DENSITIES = [null, 0, 1, 2, 3, 7];
const BUCKETS = [undefined, "doable", "concresce", "invalid"];
const CONTENTS = ["", "short", "a medium length title that wraps once",
  "a very long title that goes on well past the ninety character clip boundary for sure yes indeed it does keep going",
  "has <b>html</b> & \"quotes\" 'apos'"];

for (const kind of KINDS) {
  const p0 = { slug: "s", kind, phase: "fluid", content: "x" };
  eq(isHorizon(p0), oIsHorizon(p0), `isHorizon ${kind}`);
  eq(isLureKind(p0), oIsLure(p0), `isLureKind ${kind}`);
  for (const phase of PHASES) for (const density of DENSITIES) for (const bucket of BUCKETS) {
    const p = { slug: "s", kind, phase, content: "x", prehension_density: density };
    eq(fuzzOf(p, bucket), oFuzz(p, bucket), `fuzzOf ${kind}/${phase}/${density}/${bucket}`);
  }
  for (const phase of PHASES) {
    const p = { slug: "s", kind, phase, content: "y" };
    eq(isPastSaltInline(p), oPastSalt(p), `pastSalt ${kind}/${phase}`);
  }
  for (const content of CONTENTS) {
    const p = { slug: "the-slug", kind, content };
    eq(nodeWidth(p), oNodeWidth(p), `nodeWidth ${kind} "${content.slice(0, 12)}"`);
    eq(nodeHeight(p), oNodeHeight(p), `nodeHeight ${kind} "${content.slice(0, 12)}"`);
  }
}

// ── buildBuckets × a rerack (incl missing lists + overlap precedence) ──
const reracks = [
  null,
  {},
  { do_able_now: [{ slug: "a" }, { slug: "b" }] },
  { concrescing: [{ slug: "c" }] },
  { invalidated: [{ slug: "d" }] },
  // overlap: last-writer-wins exactly as the monolith assigns (invalid overwrites doable)
  { do_able_now: [{ slug: "x" }], concrescing: [{ slug: "x" }], invalidated: [{ slug: "x" }] },
];
reracks.forEach((rk, i) => eqObj(buildBuckets(rk), oBuckets(rk), `buckets ${i}`));

// ── clip × boundary cases (under, exact, over with space, over without, ellipsis) ──
const clipCases = [
  ["", 90], ["short", 90], ["x".repeat(90), 90], ["x".repeat(120), 90],
  ["word ".repeat(30), 90], ["nospacessssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssss", 90],
  ["a b c d e f g h i j k l m n o p q r s t u v w x y z aa bb cc dd ee", 90], [null, 90],
];
clipCases.forEach(([s, n], i) => eq(clip(s, n), oClip(s, n), `clip ${i}`));

// ── KIND_LABEL map ──
for (const k of Object.keys(O_KIND_LABEL)) eq(KIND_LABEL[k], O_KIND_LABEL[k], `label ${k}`);

// ── fuzzOpacity / fuzzFilter × a range of fuzz ──
for (const f of [0, 0.04, 0.05, 0.051, 0.2, 0.4, 0.575, 0.75, 0.99, 1]) {
  eq(fuzzOpacity(f), oOpacity(f), `opacity ${f}`);
  eq(fuzzFilter(f), oFilter(f), `filter ${f}`);
}

// ── fieldNodeHtml + fieldAriaLabel × the three faces × edge cases ──
const htmlCases = [
  { slug: "h", kind: "event-horizon", horizon: true, phase: null, content: "ignored" },
  { slug: "s1", kind: "sublime", horizon: false, phase: "fluid", content: "New Jersey horizon" },
  { slug: "s2", kind: "sublime", horizon: false, phase: null, content: "a sublime that recedes <b>&</b> goes on past the ninety character clip boundary for sure yes it does keep going" },
  { slug: "card-default", kind: "proposition", horizon: false, bucket: undefined, phase: "volatile", content: "a plain note", is_current: false },
  { slug: "card-doable", kind: "user-story", horizon: false, bucket: "doable", phase: "fluid", content: "do this now", is_current: true },
  { slug: "card-invalid", kind: "version", horizon: false, bucket: "invalid", phase: "salt", content: "leaning on dissolved ground" },
  { slug: "card-esc", kind: "artifact", horizon: false, bucket: undefined, phase: "locked", content: "html <b>&</b> \"q\" 'a'" },
  { slug: "card-fallback", kind: null, horizon: false, bucket: undefined, phase: null, content: "" }, // falls to slug + note + null phase
  { slug: "card-weird", kind: "weird-kind", horizon: false, bucket: undefined, phase: "fluid", content: "unknown kind keeps its own label" },
];
for (const d of htmlCases) {
  eq(fieldNodeHtml(d), oNodeHtml(d), `html ${d.slug}`);
  eq(fieldAriaLabel(d), oAria(d), `aria ${d.slug}`);
}

// ── fieldNodes: a full shaping over a props list + bucket map ──
const sampleProps = [
  { slug: "horizon", kind: "event-horizon", phase: null, content: "the bound" },
  { slug: "sub-1", kind: "sublime", phase: null, content: "a green light" },
  { slug: "sprint-r40", kind: "sprint", phase: "fluid", content: "Sprint: r40", is_current: true },
  { slug: "story-1", kind: "user-story", phase: "fluid", content: "first story", prehension_density: 2 },
  { slug: "story-2", kind: "user-story", phase: "volatile", content: "ungrounded story", prehension_density: 0 },
  { slug: "rem-1", kind: "remainder", phase: "volatile", content: "a miss" },
];
const sampleBuckets = oBuckets({ do_able_now: [{ slug: "story-1" }], invalidated: [{ slug: "story-2" }] });
eqObj(fieldNodes(sampleProps, sampleBuckets), oNodes(sampleProps, sampleBuckets), "fieldNodes sample");
eqObj(fieldNodes([], {}), oNodes([], {}), "fieldNodes empty");

// ── sprintStratifiedLayout: the big one. Build a representative graph and compare
//    the FINAL x/y on every node, plus fieldHeight, against the oracle. ──
function makeScenario() {
  const props = [
    { slug: "horizon", kind: "event-horizon", phase: null, content: "the apophatic bound" },
    { slug: "sub-a", kind: "sublime", phase: null, content: "a guiding green light that recedes" },
    { slug: "sub-b", kind: "sublime", phase: null, content: "x" },
    { slug: "sprint-r38", kind: "sprint", phase: "salt", content: "Sprint: r38 — earlier" },
    { slug: "sprint-r39", kind: "sprint", phase: "fluid", content: "Sprint: r39" },
    { slug: "sprint-r40", kind: "sprint", phase: "fluid", content: "Sprint: r40 — latest", is_current: true },
    { slug: "sprint-loose", kind: "sprint", phase: "fluid", content: "Sprint: unseriated" },
    { slug: "ver-1", kind: "version", phase: "fluid", content: "v1 of r40", prehension_density: 2 },
    { slug: "story-1", kind: "user-story", phase: "fluid", content: "a story owned by r40 at hop 2", prehension_density: 3 },
    { slug: "story-2", kind: "user-story", phase: "volatile", content: "a story owned by r39", prehension_density: 0 },
    { slug: "story-shared", kind: "user-story", phase: "fluid", content: "reachable from two sprints" },
    { slug: "story-orphan", kind: "user-story", phase: "volatile", content: "unowned non-past node" },
    { slug: "rem-1", kind: "remainder", phase: "volatile", content: "a miss at the floor" },
    { slug: "rem-2", kind: "hamartia", phase: "volatile", content: "another past occasion" },
    { slug: "wide-1", kind: "user-story", phase: "fluid", content: "w".repeat(80) },
    { slug: "wide-2", kind: "user-story", phase: "fluid", content: "z".repeat(80) },
    { slug: "wide-3", kind: "user-story", phase: "fluid", content: "q".repeat(80) },
  ];
  const buckets = oBuckets({ do_able_now: [{ slug: "story-1" }], invalidated: [{ slug: "story-2" }] });
  const prehensions = [
    // seriality chain: r40 prehends r39 prehends r38 (r40 latest/highest)
    { subject: "sprint-r40", object: "sprint-r39", predicate: "prehends" },
    { subject: "sprint-r39", object: "sprint-r38", predicate: "prehends" },
    // r40 plans ver-1; ver-1 leans into story-1 (hop 2 from r40)
    { subject: "sprint-r40", object: "ver-1", predicate: "plans" },
    { subject: "ver-1", object: "story-1", predicate: "prehends" },
    // r39 plans story-2
    { subject: "sprint-r39", object: "story-2", predicate: "plans" },
    // both r40 and r39 reach story-shared (later sprint r40 should win in BFS order)
    { subject: "sprint-r40", object: "story-shared", predicate: "plans" },
    { subject: "sprint-r39", object: "story-shared", predicate: "plans" },
    // sublimes lure toward horizon (lures, never owned)
    { subject: "sub-a", object: "horizon", predicate: "lures" },
    { subject: "story-1", object: "sub-a", predicate: "lures" },
    // wide nodes attached to r40 to force a wrap within a band
    { subject: "sprint-r40", object: "wide-1", predicate: "plans" },
    { subject: "sprint-r40", object: "wide-2", predicate: "plans" },
    { subject: "sprint-r40", object: "wide-3", predicate: "plans" },
    // a dangling edge whose endpoint isn't a node (must be ignored)
    { subject: "sprint-r40", object: "does-not-exist", predicate: "plans" },
  ];
  return { props, buckets, prehensions };
}

for (const W of [640, 720, 1000, 400 /* forces aggressive wrap */]) {
  const { props, buckets, prehensions } = makeScenario();
  // build TWO independent node sets (the layout mutates x/y in place)
  const nodesA = fieldNodes(props, buckets);
  const nodesB = oNodes(props, buckets);
  const byA = Object.fromEntries(nodesA.map((n) => [n.slug, n]));
  const byB = Object.fromEntries(nodesB.map((n) => [n.slug, n]));
  sprintStratifiedLayout(nodesA, prehensions, byA, W);
  oLayout(nodesB, prehensions, byB, W);
  // compare final positions node-by-node (stable order: same props order)
  for (let i = 0; i < nodesA.length; i++) {
    eq(nodesA[i].x, nodesB[i].x, `layout W${W} ${nodesA[i].slug}.x`);
    eq(nodesA[i].y, nodesB[i].y, `layout W${W} ${nodesA[i].slug}.y`);
  }
  eq(fieldHeight(nodesA), oHeight(nodesB), `height W${W}`);
}

// fieldHeight edge cases (empty + tall)
eq(fieldHeight([]), oHeight([]), "height empty");
eq(fieldHeight([{ y: 9000, h: 40 }]), oHeight([{ y: 9000, h: 40 }]), "height tall");

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
