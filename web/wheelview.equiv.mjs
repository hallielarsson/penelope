// EQUIVALENCE/PROPERTY HARNESS for the wheel slice (run: node web/wheelview.equiv.mjs).
//
// The wheel is NEW (no monolith oracle to diff against), so this harness proves the
// PURE polar model's CONTRACT instead — the properties the design names:
//   · wheelRing          — event-horizon center (0), sublime r1, sprint r2, story/hit/
//                          bugfix r3, OPEN remainder rim (4), RESOLVED remainder r3
//                          (metabolizing a miss IS moving inward).
//   · sublimeAffinity    — nearest sublime claims the lineage; never threads through
//                          the event-horizon hub; no path → null (the spare wedge).
//   · computeWheelLayout — sector grouping (a sprint and the stories it plans share a
//                          wedge), the horizon dead-center, sublimes on the r1 circle
//                          in distinct wedges, ALL points within maxR, no NaN anywhere,
//                          full coverage (every node placed), and determinism (same
//                          input → byte-identical map).
//   · wheelRadius        — finite, ≥ the floor, grows with rim load.
// The d3/SVG shell (renderWheel), faces, toggles, and scroll-to-fig are impure DOM —
// not proven, same bar as the ribbon's shell. 0 diffs is the bar.

import {
  wheelRing,
  sublimeAffinity,
  computeWheelLayout,
  wheelRadius,
  RING_FRACTION,
} from "../penelope/static/web/wheelview.js";

let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  if (got !== want) { diffs++; if (diffs <= 16) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`); }
};
const ok = (cond, label) => eq(!!cond, true, label);

// ── wheelRing: the ring contract, kind by kind ──
const ringCases = [
  [{ slug: "h", kind: "event-horizon" }, 0, "horizon → center"],
  [{ slug: "s", kind: "sublime" }, 1, "sublime → elden ring"],
  [{ slug: "sp", kind: "sprint" }, 2, "sprint → r2"],
  [{ slug: "st", kind: "user-story" }, 3, "story → r3"],
  [{ slug: "hit", kind: "hit" }, 3, "hit → r3"],
  [{ slug: "bf", kind: "bugfix" }, 3, "bugfix → r3"],
  [{ slug: "v", kind: "version" }, 3, "version → r3"],
  [{ slug: "n", kind: "proposition" }, 3, "note → r3"],
  [{ slug: "r-open", kind: "remainder" }, 4, "open remainder → rim"],
  [{ slug: "r-open2", kind: "remainder", resolved_into: null }, 4, "null-resolved remainder → rim"],
  [{ slug: "r-done", kind: "remainder", resolved_into: "some-story" }, 3, "resolved remainder migrates inward → r3"],
  [{ slug: "ham", kind: "hamartia" }, 4, "open hamartia → rim"],
  [{ slug: "ham2", kind: "hamartia", resolved_into: "x" }, 3, "resolved hamartia → r3"],
  [{ slug: "w", kind: "weird-kind" }, 3, "unknown kind → r3 (grounded by default)"],
  [{ slug: "k", kind: null }, 3, "null kind → r3"],
];
for (const [p, want, label] of ringCases) eq(wheelRing(p), want, `ring: ${label}`);

// ── a representative graph: 3 sublimes, a horizon, sprints with planned stories,
//    a directly-lured story, an orphan, open + resolved misses ──
function makeScenario() {
  const nodes = [
    { slug: "horizon", kind: "event-horizon" },
    { slug: "sub-a", kind: "sublime" },
    { slug: "sub-b", kind: "sublime" },
    { slug: "sub-c", kind: "sublime" },
    { slug: "sprint-1", kind: "sprint" },     // precipitates-from sub-a
    { slug: "sprint-2", kind: "sprint" },     // lures sub-b
    { slug: "story-1", kind: "user-story" },  // planned by sprint-1 → sub-a's wedge
    { slug: "story-2", kind: "user-story" },  // planned by sprint-1, ALSO lures sub-b directly (1 hop) → sub-b wins
    { slug: "story-3", kind: "user-story" },  // planned by sprint-2 → sub-b's wedge
    { slug: "hit-1", kind: "hit" },           // prehends story-1 → sub-a's wedge
    { slug: "orphan", kind: "proposition" },  // no edges → the spare wedge
    { slug: "only-horizon", kind: "proposition" }, // lures ONLY the horizon → still spare (no threading through the hub)
    { slug: "miss-open", kind: "remainder" }, // prehends story-1 → sub-a's wedge, at the rim
    { slug: "miss-done", kind: "remainder", resolved_into: "story-1" },
  ];
  const edges = [
    { subject: "sprint-1", predicate: "precipitates-from", object: "sub-a" },
    { subject: "sprint-2", predicate: "lures", object: "sub-b" },
    { subject: "sprint-1", predicate: "plans", object: "story-1" },
    { subject: "sprint-1", predicate: "plans", object: "story-2" },
    { subject: "story-2", predicate: "lures", object: "sub-b" },
    { subject: "sprint-2", predicate: "plans", object: "story-3" },
    { subject: "hit-1", predicate: "prehends", object: "story-1" },
    { subject: "sub-a", predicate: "lures", object: "horizon" },
    { subject: "sub-b", predicate: "lures", object: "horizon" },
    { subject: "only-horizon", predicate: "lures", object: "horizon" },
    { subject: "miss-open", predicate: "prehends", object: "story-1" },
    { subject: "miss-done", predicate: "prehends", object: "story-1" },
    { subject: "ghost", predicate: "plans", object: "story-1" }, // dangling subject — ignored
  ];
  return { nodes, edges };
}

// ── sublimeAffinity: nearest-lure claims, hub never threads ──
{
  const { nodes, edges } = makeScenario();
  const aff = sublimeAffinity(nodes, edges);
  eq(aff.get("sub-a"), "sub-a", "affinity: a sublime claims itself");
  eq(aff.get("sprint-1"), "sub-a", "affinity: sprint precipitates-from sub-a");
  eq(aff.get("story-1"), "sub-a", "affinity: story planned by sprint-1 inherits sub-a");
  eq(aff.get("story-2"), "sub-b", "affinity: a DIRECT lure (1 hop) beats the sprint's 2-hop lineage");
  eq(aff.get("story-3"), "sub-b", "affinity: story planned by sprint-2 inherits sub-b");
  eq(aff.get("hit-1"), "sub-a", "affinity: a hit on story-1 follows its lineage");
  eq(aff.get("miss-open"), "sub-a", "affinity: an open miss follows the work it fell from");
  eq(aff.get("orphan"), null, "affinity: no edges → null");
  eq(aff.get("only-horizon"), null, "affinity: horizon-only lineage → null (no threading through the hub)");
  eq(aff.get("horizon"), null, "affinity: the horizon belongs to no single wedge");
}

// ── computeWheelLayout: rings, wedges, polar sanity, determinism ──
{
  const { nodes, edges } = makeScenario();
  const opts = { cx: 700, cy: 700, maxR: 600 };
  const layout = computeWheelLayout(nodes, edges, opts);

  // coverage: every node placed, nothing extra
  eq(layout.size, nodes.length, "layout: every node placed");

  // the horizon sits dead center
  const h = layout.get("horizon");
  eq(h.x, opts.cx, "layout: horizon x = cx");
  eq(h.y, opts.cy, "layout: horizon y = cy");
  eq(h.ring, 0, "layout: horizon ring 0");

  // sublimes sit ON the r1 circle, each in its own wedge
  const subSectors = new Set();
  for (const s of ["sub-a", "sub-b", "sub-c"]) {
    const pt = layout.get(s);
    const r = Math.hypot(pt.x - opts.cx, pt.y - opts.cy);
    ok(Math.abs(r - RING_FRACTION[1] * opts.maxR) < 0.5, `layout: ${s} on the elden ring radius`);
    eq(pt.ring, 1, `layout: ${s} ring 1`);
    subSectors.add(pt.sector);
  }
  eq(subSectors.size, 3, "layout: 3 sublimes → 3 distinct wedges");

  // ring assignment carried through the layout
  eq(layout.get("sprint-1").ring, 2, "layout: sprint ring 2");
  eq(layout.get("story-1").ring, 3, "layout: story ring 3");
  eq(layout.get("hit-1").ring, 3, "layout: hit ring 3");
  eq(layout.get("miss-open").ring, 4, "layout: open miss at the rim");
  eq(layout.get("miss-done").ring, 3, "layout: resolved miss migrated inward");

  // SECTOR GROUPING: a sprint and the stories it plans share the wedge
  eq(layout.get("story-1").sector, layout.get("sprint-1").sector, "wedge: story-1 shares sprint-1's wedge");
  eq(layout.get("sprint-1").sector, layout.get("sub-a").sector, "wedge: sprint-1 sits in sub-a's wedge");
  eq(layout.get("story-3").sector, layout.get("sprint-2").sector, "wedge: story-3 shares sprint-2's wedge");
  eq(layout.get("story-2").sector, layout.get("sub-b").sector, "wedge: direct lure puts story-2 in sub-b's wedge");
  eq(layout.get("miss-open").sector, layout.get("sub-a").sector, "wedge: the miss burns at the rim of its own wedge");
  // spare wedge = index nSublimes (3 sublimes → wedge 3)
  eq(layout.get("orphan").sector, 3, "wedge: orphan → the spare wedge");
  eq(layout.get("only-horizon").sector, 3, "wedge: horizon-only lineage → the spare wedge");

  // POLAR SANITY: every point finite and within maxR of center
  for (const [slug, pt] of layout) {
    ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `sane: ${slug} finite x/y`);
    ok(Math.hypot(pt.x - opts.cx, pt.y - opts.cy) <= opts.maxR + 1e-9, `sane: ${slug} within maxR`);
  }

  // DETERMINISM: same input (even reshuffled node order) → identical placement
  const again = computeWheelLayout(nodes, edges, opts);
  const shuffled = computeWheelLayout([...nodes].reverse(), edges, opts);
  const dump = (m) => JSON.stringify([...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  eq(dump(again), dump(layout), "determinism: repeat call identical");
  eq(dump(shuffled), dump(layout), "determinism: node order does not move the wheel");
}

// ── crowd test: live-scale rim (hundreds of open misses) stays inside the wheel ──
{
  const nodes = [
    { slug: "horizon", kind: "event-horizon" },
    ...Array.from({ length: 12 }, (_, i) => ({ slug: `sub-${String(i).padStart(2, "0")}`, kind: "sublime" })),
    ...Array.from({ length: 40 }, (_, i) => ({ slug: `sprint-${String(i).padStart(3, "0")}`, kind: "sprint" })),
    ...Array.from({ length: 400 }, (_, i) => ({ slug: `work-${String(i).padStart(3, "0")}`, kind: i % 2 ? "user-story" : "hit" })),
    ...Array.from({ length: 550 }, (_, i) => ({ slug: `miss-${String(i).padStart(3, "0")}`, kind: "remainder" })),
  ];
  // deterministic pseudo-random-ish wiring: spread everything across the 12 sublimes
  const edges = [];
  nodes.forEach((n, i) => {
    if (n.kind === "sprint") edges.push({ subject: n.slug, predicate: "precipitates-from", object: `sub-${String(i % 12).padStart(2, "0")}` });
    if (n.kind === "user-story" || n.kind === "hit") edges.push({ subject: `sprint-${String(i % 40).padStart(3, "0")}`, predicate: "plans", object: n.slug });
    if (n.kind === "remainder") edges.push({ subject: n.slug, predicate: "prehends", object: `work-${String(i % 400).padStart(3, "0")}` });
  });
  const maxR = wheelRadius(nodes);
  ok(Number.isFinite(maxR) && maxR >= 420, "radius: finite, above the floor");
  ok(wheelRadius(nodes.concat(Array.from({ length: 2000 }, (_, i) => ({ slug: `extra-${i}`, kind: "remainder" })))) > maxR,
    "radius: more rim load → a bigger wheel");
  const layout = computeWheelLayout(nodes, edges, { cx: maxR, cy: maxR, maxR });
  eq(layout.size, nodes.length, "crowd: every one of 1003 nodes placed");
  let bad = 0;
  const seenXY = new Set();
  for (const [, pt] of layout) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) bad++;
    else if (Math.hypot(pt.x - maxR, pt.y - maxR) > maxR + 1e-9) bad++;
    seenXY.add(`${pt.x.toFixed(3)}:${pt.y.toFixed(3)}`);
  }
  eq(bad, 0, "crowd: all 1003 points finite and within maxR");
  // dots may share a wedge but laps must spread them — demand near-zero stacking
  ok(seenXY.size >= layout.size - 3, `crowd: points spread (got ${seenXY.size} distinct of ${layout.size})`);
}

// ── lineage through the perished: a visible hit on a FILTERED-OUT (salted) story still
//    lands in the story's wedge when the full graph is passed as opts.lineage ──
{
  const lineage = [
    { slug: "sub-a", kind: "sublime" },
    { slug: "sub-b", kind: "sublime" },
    { slug: "sprint-1", kind: "sprint" },
    { slug: "story-salt", kind: "user-story" }, // perished from the view, not from lineage
    { slug: "hit-1", kind: "hit" },
  ];
  const visible = lineage.filter((n) => n.slug !== "story-salt");
  const edges = [
    { subject: "sprint-1", predicate: "precipitates-from", object: "sub-a" },
    { subject: "sprint-1", predicate: "plans", object: "story-salt" },
    { subject: "hit-1", predicate: "lands-on", object: "story-salt" },
  ];
  const opts = { cx: 500, cy: 500, maxR: 450 };
  const without = computeWheelLayout(visible, edges, opts);
  const withLineage = computeWheelLayout(visible, edges, { ...opts, lineage });
  eq(without.get("hit-1").sector, 2, "lineage: severed without the full graph → spare wedge");
  eq(withLineage.get("hit-1").sector, withLineage.get("sub-a").sector,
    "lineage: reads THROUGH the perished story into sub-a's wedge");
  // and lands-on (not a TOWARD predicate) carries affinity — the walk is generous
  eq(withLineage.get("sprint-1").sector, withLineage.get("sub-a").sector, "lineage: sprint still with sub-a");
}

// ── frames are claimable but never thoroughfares: two misses felt by the same person
//    don't pour into each other's wedge through that person ──
{
  const nodes = [
    { slug: "sub-a", kind: "sublime" },
    { slug: "frame-h", kind: "user-frame" },
    { slug: "story-a", kind: "user-story" }, // lures sub-a
    { slug: "miss-far", kind: "remainder" }, // felt by frame-h only — no lineage of its own
  ];
  const edges = [
    { subject: "story-a", predicate: "lures", object: "sub-a" },
    { subject: "frame-h", predicate: "felt-miss", object: "story-a" },
    { subject: "frame-h", predicate: "felt-miss", object: "miss-far" },
  ];
  const aff = sublimeAffinity(nodes, edges);
  eq(aff.get("frame-h"), "sub-a", "frames: a person is claimed by what they touch");
  eq(aff.get("miss-far"), null, "frames: but the walk never passes THROUGH a person");
}

// ── population-proportional wedges: a crowded wedge opens wider than a quiet one ──
{
  const nodes = [
    { slug: "sub-a", kind: "sublime" },
    { slug: "sub-b", kind: "sublime" },
    ...Array.from({ length: 60 }, (_, i) => ({ slug: `a-work-${String(i).padStart(2, "0")}`, kind: "user-story" })),
    { slug: "b-work", kind: "user-story" },
  ];
  const edges = [
    ...Array.from({ length: 60 }, (_, i) => ({ subject: `a-work-${String(i).padStart(2, "0")}`, predicate: "lures", object: "sub-a" })),
    { subject: "b-work", predicate: "lures", object: "sub-b" },
  ];
  const opts = { cx: 500, cy: 500, maxR: 450 };
  const layout = computeWheelLayout(nodes, edges, opts);
  const angSpread = (slugs) => {
    const angs = slugs.map((s) => Math.atan2(layout.get(s).y - 500, layout.get(s).x - 500));
    return Math.max(...angs) - Math.min(...angs);
  };
  const aWork = nodes.filter((n) => n.slug.startsWith("a-work")).map((n) => n.slug);
  ok(angSpread(aWork) > 1.5, "wedges: 60 nodes open their wedge past a radian and a half");
  for (const [slug, pt] of layout) {
    ok(Math.hypot(pt.x - 500, pt.y - 500) <= 450 + 1e-9, `wedges: ${slug} still within maxR`);
  }
}

// ── degenerate inputs: no sublimes, empty graph ──
{
  const nodes = [{ slug: "horizon", kind: "event-horizon" }, { slug: "a", kind: "user-story" }];
  const layout = computeWheelLayout(nodes, [], { cx: 100, cy: 100, maxR: 90 });
  eq(layout.get("a").sector, 0, "degenerate: zero sublimes → one spare wedge (0)");
  ok(Number.isFinite(layout.get("a").x), "degenerate: still finite");
  eq(computeWheelLayout([], [], { cx: 0, cy: 0, maxR: 100 }).size, 0, "degenerate: empty graph → empty map");
}

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
