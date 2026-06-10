// THE WHEEL — the radial mode of the gravity field (Donovan's cut, Hallie co-signed).
//
// "The sin on the outside, the elden ring in the center." Same occasions, same filter,
// same edges as the ribbon (fieldview.ts) — but laid on polar coordinates so RADIUS IS
// RECESSION-TOWARD-THE-LURE MADE GEOMETRIC. Work migrates inward as it metabolizes:
//
//   r0 (center) : the event-horizon — the apophatic bound every wedge points at.
//   r1          : the elden ring — the sublimes, evenly spaced, each owning a WEDGE.
//   r2          : sprints.
//   r3          : grounded work — stories, bugfixes, hits (and metabolized remainders,
//                 which have MOVED INWARD off the rim: resolution is migration).
//   r4 (rim)    : OPEN remainders — the hamartia, held at the edge until metabolized.
//
// ANGLE is sublime affinity: every non-sublime occasion sits in the wedge of the sublime
// that lures its lineage (nearest by prehension hops), so a sprint and the stories it
// plans land at nearby angles and trees read as wedges. No affinity → the spare wedge.
//
//   PURE (equiv-proven, web/wheelview.equiv.mjs):
//     · wheelRing          — kind (+ open/resolved for remainders) → ring index.
//     · sublimeAffinity    — multi-source BFS from the sublimes over TOWARD edges.
//     · computeWheelLayout — the ENTIRE polar placement (sectors, laps, rows, x/y).
//     · wheelRadius        — the content-fitted maxR (each ring's arc must hold its count).
//
//   IMPURE (the thin shell below — a DOM view, same seam shape as renderField):
//     · renderWheel        — d3/SVG plumbing via the SAME FieldViewDeps the ribbon takes;
//                            EDGE.defs/draw/tick reused, survives() reused via the seam,
//                            click → deps.openDrawer. One truth, two projections.
//     · loadFieldMode/saveFieldMode/ensureModeToggle — the ⊙/☰ control + persistence.

import { escapeHtml } from "./fit.js";
import {
  buildBuckets,
  liveSprintPlans,
  dropSprint,
  isPastSaltInline,
  fuzzOf,
  fuzzOpacity,
  fuzzFilter,
  fieldAriaLabel,
  hiddenSubtree,
  clip,
  KIND_LABEL,
  fieldNodes,
  fieldNodeHtml,
  sprintStratifiedLayout,
  litLineage,
} from "./fieldview.js";
import type { FieldProp, FieldEdge, FieldViewDeps, FieldNode } from "./fieldview.js";

// ── the PURE polar model (equiv-proven) ───────────────────────────────────────

/** Ring radii as fractions of maxR, center outward. r0 sits AT the center (0). */
export const RING_FRACTION = [0, 0.26, 0.48, 0.7, 0.92] as const;
/** Arc-length budget per node, per ring (matches the face sizes the shell renders:
 *  sublime star 64w, sprint chip 96w, work/miss dots 14w). */
const RING_SPACING = [0, 72, 104, 18, 18] as const;
/** Radial step between stacked laps when one lap of a wedge overflows. */
const RING_ROWSTEP = [0, 0, 30, 22, 20] as const;

/** The slice of a prop the polar model reads. */
export type WheelProp = Pick<FieldProp, "slug" | "kind" | "resolved_into">;

export interface WheelOpts {
  readonly cx: number;
  readonly cy: number;
  readonly maxR: number;
  /** The FULL prop list to read sublime affinity through (defaults to `nodes`). The
   *  filter prunes what RENDERS, but lineage through a perished/filtered node is still
   *  lineage — perishing is frame-relative, and a hit landing on a salted story still
   *  belongs to that story's wedge. */
  readonly lineage?: ReadonlyArray<Pick<FieldProp, "slug" | "kind">>;
}
export interface WheelPoint {
  readonly x: number;
  readonly y: number;
  readonly ring: number;
  /** wedge index: 0..nSublimes−1 = that sublime's wedge, nSublimes = the spare wedge,
   *  −1 = the center (the horizon belongs to every wedge). */
  readonly sector: number;
}

/** Which ring an occasion lives on. The ONE judgment call worth naming: a RESOLVED
 *  remainder leaves the rim for r3 — metabolizing a miss IS moving inward. PURE. */
export function wheelRing(p: WheelProp): number {
  if (p.kind === "event-horizon") return 0;
  if (p.kind === "sublime") return 1;
  if (p.kind === "sprint") return 2;
  const hamartia = p.kind === "remainder" || p.kind === "hamartia";
  if (hamartia && !p.resolved_into) return 4; // the open miss holds the rim
  return 3; // grounded work — and the metabolized miss, migrated inward
}

/** Edges that are a FRAME'S VIEW of the graph, not lineage — they never carry wedge
 *  affinity (a frame hiding a sublime is a reading, not a prehension of work). */
const NON_LINEAGE_PREDICATES = new Set(["hides"]);

/** Which sublime lures each occasion's lineage: multi-source BFS from the sublimes over
 *  the prehension graph walked BOTH ways. Both ways because the graph points toward the
 *  lure (story --lures--> sublime) AND downhill from it (sprint --plans--> story);
 *  affinity is "nearest sublime through the lineage" regardless of which side of an edge
 *  you stand on. EVERY predicate carries affinity except a frame's view-edges (hides) —
 *  angle is a generous reading of lineage, and TOWARD_PREDICATES alone strands most of a
 *  live graph in the spare wedge (felt-miss, lands-on, serves are lineage too).
 *  Level-synchronous so NEAREST wins; sublimes seed in slug order so ties land
 *  deterministically. Two hubs never become thoroughfares: the event-horizon (every
 *  sublime touches the center — threading through it pours the wheel into one wedge)
 *  and user-frames (a person touches many trees; claimable, but the walk stops there). PURE. */
export function sublimeAffinity(
  nodes: ReadonlyArray<Pick<FieldProp, "slug" | "kind">>,
  prehensions: ReadonlyArray<FieldEdge>,
): Map<string, string | null> {
  const present = new Set(nodes.map((n) => n.slug));
  const horizon = new Set(nodes.filter((n) => n.kind === "event-horizon").map((n) => n.slug));
  const terminal = new Set(nodes.filter((n) => n.kind === "user-frame").map((n) => n.slug));
  const sublimes = nodes.filter((n) => n.kind === "sublime").map((n) => n.slug).sort();
  const adj = new Map<string, string[]>();
  const link = (a: string, b: string): void => {
    (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
  };
  for (const e of prehensions) {
    if (NON_LINEAGE_PREDICATES.has(e.predicate)) continue;
    if (!present.has(e.subject) || !present.has(e.object)) continue;
    if (horizon.has(e.subject) || horizon.has(e.object)) continue; // no path through the center
    link(e.subject, e.object);
    link(e.object, e.subject);
  }
  const claim = new Map<string, string | null>();
  for (const n of nodes) claim.set(n.slug, null);
  let frontier: string[] = [];
  const seen = new Set<string>(horizon);
  for (const s of sublimes) {
    claim.set(s, s);
    seen.add(s);
    frontier.push(s);
  }
  while (frontier.length) {
    const next: string[] = [];
    for (const cur of frontier) {
      for (const nb of adj.get(cur) ?? []) {
        if (seen.has(nb)) continue;
        seen.add(nb);
        claim.set(nb, claim.get(cur) ?? null);
        if (!terminal.has(nb)) next.push(nb); // claim a person, never walk THROUGH one
      }
    }
    frontier = next;
  }
  return claim;
}

/** The content-fitted wheel radius: each ring's circumference (× its lap budget) must
 *  hold its node count at that ring's spacing. 1.35 slack on rings 2–4 because wedge
 *  quantization wastes arc (a crowded wedge can't borrow a quiet one's). PURE. */
export function wheelRadius(nodes: ReadonlyArray<WheelProp>): number {
  const counts = [0, 0, 0, 0, 0];
  for (const n of nodes) counts[wheelRing(n)]! += 1;
  const LAPS = [1, 1, 3, 6, 6];
  const SLACK = [1, 1, 1.35, 1.35, 1.35];
  let r = 420;
  for (let ring = 1; ring <= 4; ring++) {
    if (!counts[ring]) continue;
    r = Math.max(
      r,
      (counts[ring]! * RING_SPACING[ring]! * SLACK[ring]!) /
        (2 * Math.PI * RING_FRACTION[ring]! * LAPS[ring]!),
    );
  }
  return Math.ceil(r);
}

/** The ENTIRE polar placement: ring from kind, wedge from sublime affinity, then each
 *  (ring, wedge) group lapped along its arc — overflow laps stack radially (the rim
 *  stacks INWARD so the sin never leaves the wheel; inner rings breathe symmetrically
 *  around their radius). Wedge spans are POPULATION-PROPORTIONAL (with a floor so a
 *  quiet sublime keeps a visible sliver): a live graph pools its unlined haze in the
 *  spare wedge, and the wheel must open that wedge wide rather than burrow it inward.
 *  Deterministic: same nodes+edges+opts → same map, slug-sorted within a group (a
 *  substance-free tiebreak — no clock, no insertion order). PURE. */
export function computeWheelLayout(
  nodes: ReadonlyArray<WheelProp>,
  prehensions: ReadonlyArray<FieldEdge>,
  opts: WheelOpts,
): Map<string, WheelPoint> {
  const { cx, cy, maxR } = opts;
  const placed = new Map<string, WheelPoint>();
  const sublimes = nodes.filter((n) => n.kind === "sublime").map((n) => n.slug).sort();
  const nSectors = sublimes.length + 1; // each sublime's wedge + the spare for the unlured
  const affinity = sublimeAffinity(opts.lineage ?? nodes, prehensions);
  const sectorOf = (slug: string): number => {
    const lure = affinity.get(slug);
    const i = lure ? sublimes.indexOf(lure) : -1;
    return i >= 0 ? i : sublimes.length; // no lured lineage → the spare wedge
  };

  // count each wedge's working population (rings 2–4) to weight its span.
  const pop = new Array<number>(nSectors).fill(0);
  for (const n of nodes) {
    const ring = wheelRing(n);
    if (ring >= 2) pop[sectorOf(n.slug)]! += 1;
  }
  const FLOOR = 6; // a quiet wedge still gets a readable sliver
  const weights = pop.map((p) => Math.max(p, FLOOR));
  const total = weights.reduce((s, w) => s + w, 0);
  const spans = weights.map((w) => (2 * Math.PI * w) / total);
  const starts: number[] = [];
  let acc = -Math.PI / 2; // wedge 0 opens at noon, clockwise
  for (const s of spans) {
    starts.push(acc);
    acc += s;
  }
  const sectorCenter = (sector: number): number => starts[sector]! + spans[sector]! / 2;

  // rings 0–1 place directly; rings 2–4 group by (ring, wedge) and lap the arc.
  const groups = new Map<string, string[]>();
  for (const n of nodes) {
    const ring = wheelRing(n);
    if (ring === 0) {
      placed.set(n.slug, { x: cx, y: cy, ring: 0, sector: -1 });
      continue;
    }
    if (ring === 1) {
      const sector = sectorOf(n.slug); // a sublime claims itself → its own wedge center
      const a = sectorCenter(sector);
      const r = RING_FRACTION[1] * maxR;
      placed.set(n.slug, {
        x: cx + r * Math.cos(a),
        y: cy + r * Math.sin(a),
        ring: 1,
        sector,
      });
      continue;
    }
    const key = `${ring}:${sectorOf(n.slug)}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(n.slug);
  }

  for (const [key, slugs] of groups) {
    slugs.sort();
    const [ring, sector] = key.split(":").map(Number) as [number, number];
    const baseR = RING_FRACTION[ring]! * maxR;
    const usable = spans[sector]! * 0.88; // breathing gap between wedges
    const perLap = Math.max(1, Math.floor((usable * baseR) / RING_SPACING[ring]!));
    const laps = Math.ceil(slugs.length / perLap);
    const step = RING_ROWSTEP[ring]!;
    slugs.forEach((slug, i) => {
      const lap = Math.floor(i / perLap);
      const col = i % perLap;
      const inLap = Math.min(perLap, slugs.length - lap * perLap);
      const a = sectorCenter(sector) + (col - (inLap - 1) / 2) * (usable / perLap);
      let r = ring === 4 ? baseR - lap * step : baseR + (lap - (laps - 1) / 2) * step;
      r = Math.max(maxR * 0.08, Math.min(maxR, r)); // hold every lap inside the wheel
      placed.set(slug, { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), ring, sector });
    });
  }
  return placed;
}

// ── view-mode persistence + the ⊙/☰ control ──────────────────────────────────

const MODE_STORAGE_KEY = "penelope.fieldmode";
export type FieldMode = "ribbon" | "wheel";

/** The persisted field view mode; ribbon is home. */
export function loadFieldMode(): FieldMode {
  try {
    if (typeof localStorage !== "undefined" && localStorage.getItem(MODE_STORAGE_KEY) === "wheel")
      return "wheel";
  } catch {
    // storage unavailable → ribbon
  }
  return "ribbon";
}
export function saveFieldMode(mode: FieldMode): void {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // session-only if storage unavailable
  }
}

/** The wheel ⊙ / ribbon ☰ toggle, pinned with the field's other floating controls.
 *  Created once (id "field-viewmode"), restyled every render; flipping persists the
 *  mode then asks the dispatcher to re-render. */
export function ensureModeToggle(doc: Document, mode: FieldMode, rerender: () => void): void {
  let b = doc.getElementById("field-viewmode") as HTMLButtonElement | null;
  if (!b) {
    b = doc.createElement("button");
    b.id = "field-viewmode";
    doc.body.appendChild(b);
  }
  b.className = "field-filter field-viewmode" + (mode === "wheel" ? " mode-wheel" : "");
  b.textContent = mode === "wheel" ? "☰ ribbon" : "⊙ wheel";
  b.title =
    mode === "wheel"
      ? "switch to the ribbon (top=future, bottom=past)"
      : "switch to the wheel (the sin at the rim, the lure at the center)";
  b.onclick = () => {
    saveFieldMode(mode === "wheel" ? "ribbon" : "wheel");
    // a fresh mode entry re-centers once; re-renders within a mode never yank the view.
    doc.getElementById("field")?.removeAttribute("data-wheel-entered");
    rerender();
  };
}

// ── node faces ────────────────────────────────────────────────────────────────

/** Face box per ring: fig newton / sublime star / sprint chip / work dot / miss dot. */
function faceSize(ring: number): readonly [number, number] {
  return ([
    [150, 72],
    [64, 46],
    [96, 24],
    [14, 14],
    [14, 14],
  ] as const)[ring]!;
}

/** A sublime's short name for the tiny ring label (same cut the ribbon's panel makes):
 *  strip leading ornament, keep what's before the " — " gloss. */
function sublimeShortName(text: string): string {
  const t = text.replace(/^[^A-Za-z0-9]*/, "");
  const dash = t.search(/\s[—–-]\s/);
  return (dash > 0 ? t.slice(0, dash) : t).trim().slice(0, 26);
}

interface WheelDatum {
  readonly slug: string;
  readonly content?: string | null | undefined;
  readonly phase?: string | null | undefined;
  readonly kind?: string | null | undefined;
  readonly is_current?: boolean | null | undefined;
  readonly fuzz: number;
  readonly ring: number;
  readonly sector: number;
  readonly w: number;
  readonly h: number;
  readonly x: number;
  readonly y: number;
}

/** A wheel node's face innerHTML. The horizon is a LEGALLY DISTINCT fig newton: tan
 *  biscuit, soft corners, the darker fig seam showing at its lower edge — no trade
 *  dress, just "biscuit with fig showing", dark ink so the label stays readable. */
export function wheelNodeHtml(d: {
  readonly slug: string;
  readonly content?: string | null | undefined;
  readonly phase?: string | null | undefined;
  readonly kind?: string | null | undefined;
  readonly is_current?: boolean | null | undefined;
  readonly ring: number;
}): string {
  const text = d.content || d.slug;
  if (d.ring === 0) {
    return `<div class="whl-fig" title="${escapeHtml(text)} — the apophatic bound at the wheel's center; everything migrates toward it and it recedes">
        <div class="whl-fig-seam"></div>
        <div class="whl-fig-label">✦ The Event Horizon ✦</div>
      </div>`;
  }
  if (d.ring === 1) {
    return `<div class="whl-sublime" title="${escapeHtml(text)} — a guiding goal; this wedge of the wheel is its lineage">
        <span class="whl-star">✦</span>
        <span class="whl-sub-name">${escapeHtml(sublimeShortName(text))}</span>
      </div>`;
  }
  if (d.ring === 2) {
    const name = clip((d.content || d.slug).replace(/^Sprint:\s*/i, ""), 20);
    return `<div class="whl-sprint${d.is_current ? " whl-current" : ""}" data-phase="${d.phase}" title="${escapeHtml(text)}">⟳ ${escapeHtml(name)}</div>`;
  }
  // rings 3/4: a dot — kind-colored grounded work inward, garmonbozia-red open miss at the rim.
  const label = KIND_LABEL[d.kind as string] || d.kind || "note";
  const cls = `whl-dot whl-k-${d.kind || "note"}${d.ring === 4 ? " whl-miss" : ""}`;
  return `<div class="${cls}" data-phase="${d.phase}" title="${escapeHtml(label)}: ${escapeHtml(text)}"></div>`;
}

// ── PASS 2 — THE CARDS ON POLAR (Hallie's cut, 6/10) ─────────────────────────
// "We'd want it to still be the cards — we did a lot of work on them. And we don't
// wanna do force graph — maybe just polar projection of the thing now?" So pass 2
// renders the RIBBON'S OWN PIPELINE (fieldNodes → sprintStratifiedLayout → the same
// card faces) and bends the result into a circle: each laid-out LINE of cards becomes
// a RING. y → radius, x-order → angle. No new layout invention; the layout she
// already trusts, projected. The dot-ring model above stays exported (equiv-proven,
// and the dots may yet earn a zoomed-out mode); the shell now renders the cards.

/** Ring gap between card rings, beyond the cards' own heights. */
const CARD_RING_GAP = 26;
/** Arc gap between neighboring cards on a ring. */
const CARD_ARC_GAP = 28;

export interface PolarLineOpts {
  readonly cx: number;
  readonly cy: number;
  /** Optional per-slug sort key applied WITHIN a line before projection — the wheel
   *  uses it to seat each open miss near its gatherer's bearing ("where is the lure?"
   *  made visible). null/undefined keys keep their layout order and sort AFTER all
   *  keyed nodes — the unclaimed pool at the tail of the ring. */
  readonly sortKey?: (slug: string) => number | null;
}

/** Bend ribbon-laid-out nodes into rings — PURE, deterministic, no force.
 *  Nodes sharing a laid-out y are one LINE; lines become concentric rings in y order.
 *  Each ring's radius is the outermost of: its y-proportional radius, the radius whose
 *  circumference fits the line's total card width (cards never overlap in arc), and
 *  the previous ring plus both rings' half-heights (rings never collide radially).
 *  Cards are spaced by width-proportional arc share, so a wide card gets a wide arc.
 *  A single-node first line (the horizon) sits AT the center. Mutates x/y in place;
 *  returns the ring radii for the guide circles. */
export function polarProjectLines(nodes: FieldNode[], opts: PolarLineOpts): number[] {
  const byY = new Map<number, FieldNode[]>();
  nodes.forEach((n) => {
    const row = byY.get(n.y);
    if (row) row.push(n);
    else byY.set(n.y, [n]);
  });
  const ys = [...byY.keys()].sort((a, b) => a - b);
  const yMin = ys[0] ?? 0;
  const ySpan = Math.max((ys[ys.length - 1] ?? 0) - yMin, 1);

  const radii: number[] = [];
  let prevR = 0;
  let prevHalfH = 0;
  ys.forEach((y, i) => {
    const line = byY.get(y)!;
    if (opts.sortKey) {
      // stable: keyed nodes by key, unkeyed after them in their existing order.
      const keyed = line.map((n, idx) => ({ n, idx, k: opts.sortKey!(n.slug) }));
      keyed.sort((a, b) =>
        a.k == null && b.k == null ? a.idx - b.idx
        : a.k == null ? 1
        : b.k == null ? -1
        : a.k - b.k || a.idx - b.idx,
      );
      line.splice(0, line.length, ...keyed.map((e) => e.n));
    }
    const halfH = Math.max(...line.map((n) => n.h)) / 2;
    // the horizon's line: one node, dead center — the fig at the middle of everything.
    if (i === 0 && line.length === 1) {
      line[0]!.x = opts.cx;
      line[0]!.y = opts.cy;
      radii.push(0);
      prevR = 0;
      prevHalfH = Math.max(halfH, 40);
      return;
    }
    const total = line.reduce((s, n) => s + n.w + CARD_ARC_GAP, 0);
    const r = Math.max(
      ((y - yMin) / ySpan) * 900,            // y → radius, proportionally
      total / (2 * Math.PI),                 // arc must hold every card
      prevR + prevHalfH + halfH + CARD_RING_GAP, // rings never collide
    );
    // width-proportional arc shares; each line starts at a staggered bearing so
    // sparse rings don't stack their cards on one radial spoke.
    const start = i * 0.61;
    let cum = 0;
    line.forEach((n) => {
      const theta = start + 2 * Math.PI * ((cum + (n.w + CARD_ARC_GAP) / 2) / total);
      n.x = opts.cx + r * Math.sin(theta);
      n.y = opts.cy - r * Math.cos(theta);
      cum += n.w + CARD_ARC_GAP;
    });
    radii.push(r);
    prevR = r;
    prevHalfH = halfH;
  });
  return radii;
}

/** "When a sin is recorded, where is the lure?" — the gather-bearing for an open miss:
 *  the ribbon x of the live story/bugfix/sprint that prehends (or divides-into) it,
 *  so the projected miss rides the rim NEAR what gathers it. An unclaimed miss returns
 *  null — it pools in the unclaimed arc at the ring's tail, visibly waiting. PURE. */
export function missGatherBearing(
  prehensions: ReadonlyArray<FieldEdge>,
  xOf: ReadonlyMap<string, number>,
): (slug: string) => number | null {
  const gatherer = new Map<string, number>();
  prehensions.forEach((e) => {
    if (e.predicate !== "prehends" && e.predicate !== "divides-into") return;
    if (!/^(story|bugfix|sprint)-/.test(e.subject)) return;
    const x = xOf.get(e.subject);
    if (x !== undefined && !gatherer.has(e.object)) gatherer.set(e.object, x);
  });
  return (slug) => gatherer.get(slug) ?? null;
}

// ── the thin DOM/d3 shell (impure — same seam shape as renderField) ───────────

/**
 * Render the wheel into the #field svg. Same FieldViewDeps as renderField, same filter
 * (survives() via deps.fieldFilter with the same inline past-salt fallback), same
 * declutter (dropSprint) and per-frame hidden subtrees, same EDGE renderer, same
 * openDrawer click. Per-card folds are deliberately NOT applied: the wheel's wedges
 * already gather a tree into one angle, so folding is a ribbon affordance.
 */
export function renderWheel(svgEl: SVGSVGElement, deps: FieldViewDeps): void {
  const doc = deps.doc ?? document;
  const FIELD_FILTER = deps.filter;
  const STATE = deps.state;
  const svg = deps.d3.select(svgEl);
  svg.selectAll("*").remove();

  // ── the same filter the ribbon runs — one truth, two projections ──
  const bucketOf = buildBuckets(STATE.rerack);
  const livePlans = liveSprintPlans(STATE);
  const FF = deps.fieldFilter;
  const filtered = (p: FieldProp): boolean =>
    FF
      ? FF.survives(
          {
            phase: p.phase ?? null,
            kind: p.kind ?? null,
            fuzz: fuzzOf(p, bucketOf[p.slug]),
            resolved_into: p.resolved_into ?? null,
          },
          FIELD_FILTER,
        )
      : FIELD_FILTER.showPast || !isPastSaltInline(p); // graceful fallback if seam absent
  const allSublimes = Object.values(STATE.props)
    .filter((p) => p.kind === "sublime")
    .map((p) => p.slug);
  const sublimeSet = new Set(allSublimes);
  const hiddenNonSublimes = (deps.hiddenSublimes ?? []).filter((s) => !sublimeSet.has(s));
  const dropHidden = hiddenSubtree(STATE.prehensions || [], hiddenNonSublimes, allSublimes);
  const props = Object.values(STATE.props).filter(
    (p) => !dropSprint(p, livePlans) && filtered(p) && !dropHidden.has(p.slug),
  );

  // ── the PURE polar model ──
  // PASS 2 NOTE (Hallie 6/10): the destination is CARDS on a polar projection of the
  // ribbon's own layout — polarProjectLines/missGatherBearing above are that future,
  // pure and ready. Rendered live at full haze they made a 42,499px canvas (measured),
  // so the cards wait on the HYPERBOLIC rim compression (rem-design-hallie-6-10-
  // completing-the) in the legibility sprint. Until then the shell keeps v1's dots —
  // small enough to see whole, honest about the same data.
  const maxR = wheelRadius(props);
  const margin = 90;
  const D = 2 * (maxR + margin);
  const cx = maxR + margin;
  const cy = maxR + margin;
  // lineage reads through the FULL graph: a filtered-out (perished, salted) node still
  // carries its neighbors' wedge affinity — perishing is frame-relative.
  const layout = computeWheelLayout(props, STATE.prehensions || [], {
    cx,
    cy,
    maxR,
    lineage: Object.values(STATE.props),
  });

  const nodes: WheelDatum[] = props.map((p) => {
    const pt = layout.get(p.slug)!;
    const [w, h] = faceSize(pt.ring);
    return {
      slug: p.slug,
      content: p.content,
      phase: p.phase,
      kind: p.kind,
      is_current: p.is_current,
      fuzz: fuzzOf(p, bucketOf[p.slug]),
      ring: pt.ring,
      sector: pt.sector,
      x: pt.x,
      y: pt.y,
      w,
      h,
    };
  });
  const byslug: Record<string, WheelDatum> = {};
  for (const n of nodes) byslug[n.slug] = n;

  svg
    .attr("width", D)
    .attr("height", D)
    .attr("viewBox", null)
    .attr("role", "group")
    .attr(
      "aria-label",
      `The Wheel — ${nodes.length} occasions; open misses at the rim, sublimes and the event horizon at the center`,
    )
    .attr("tabindex", "0");

  // faint ring guides so the bands read at a glance.
  const guides = svg.append("g");
  for (let ring = 1; ring <= 4; ring++) {
    guides
      .append("circle")
      .attr("cx", cx)
      .attr("cy", cy)
      .attr("r", RING_FRACTION[ring]! * maxR)
      .attr("fill", "none")
      .attr("stroke", "rgba(255,255,255,.06)")
      .attr("stroke-width", 1);
  }

  // ── the floating controls (same ids as the ribbon → one set across both modes) ──
  let fc = doc.getElementById("field-filter") as HTMLButtonElement | null;
  if (!fc) {
    fc = doc.createElement("button");
    fc.id = "field-filter";
    doc.body.appendChild(fc);
  }
  fc.onclick = () => {
    FIELD_FILTER.showPast = !FIELD_FILTER.showPast;
    deps.rerender();
  };
  fc.className = "field-filter" + (FIELD_FILTER.showPast ? " showing-past" : "");
  fc.textContent = FIELD_FILTER.showPast ? "✓ showing shipped past" : "◌ hiding shipped past";
  fc.title = FIELD_FILTER.showPast
    ? "click to hide perished/shipped (salt) nodes for a live birds-eye"
    : "click to reveal the shipped/perished past (the full history)";
  if (FF) {
    let sc = doc.getElementById("field-structure") as HTMLButtonElement | null;
    if (!sc) {
      sc = doc.createElement("button");
      sc.id = "field-structure";
      doc.body.appendChild(sc);
    }
    sc.onclick = () => {
      FIELD_FILTER.structureOnly = !FIELD_FILTER.structureOnly;
      deps.rerender();
    };
    sc.className =
      "field-filter field-structure" + (FIELD_FILTER.structureOnly ? " showing-structure" : "");
    sc.textContent = FIELD_FILTER.structureOnly ? "✦ skeleton only" : "◌ show full haze";
    sc.title = FIELD_FILTER.structureOnly
      ? "click to reveal the volatile haze (raw remainders + unpromoted stories) — the full field"
      : "click to collapse the volatile haze to the live skeleton (sprints/versions/lures/grounded work)";
  }

  // ── edges through the ONE shared renderer, exactly as the ribbon draws them ──
  deps.EDGE.defs(svg);
  const g = svg.append("g");
  const links = (STATE.prehensions || [])
    .filter((e) => byslug[e.subject] && byslug[e.object])
    .map((e) => deps.EDGE.flip(e))
    .map((l) => ({ source: byslug[l.source], target: byslug[l.target], predicate: l.predicate }));
  const link = deps.EDGE.draw(g, links);

  const node = g.append("g").selectAll("foreignObject").data(nodes as never[]).join("foreignObject");
  const nodeAny = node as unknown as {
    attr(name: string, fn: ((d: WheelDatum) => number | string) | string): typeof nodeAny;
    style(name: string, fn: (d: WheelDatum) => string | null): typeof nodeAny;
    on(ev: string, fn: (e: Event, d: WheelDatum) => void): typeof nodeAny;
    html(fn: (d: WheelDatum) => string): typeof nodeAny;
  };
  nodeAny
    .attr("width", (d) => d.w)
    .attr("height", (d) => d.h)
    .style("overflow", () => "visible")
    .style("cursor", () => "pointer")
    .attr("x", (d) => d.x - d.w / 2)
    .attr("y", (d) => d.y - d.h / 2)
    .attr("data-fuzz", (d) => d.fuzz.toFixed(2))
    .attr("data-slug", (d) => d.slug)
    .attr("data-kind", (d) => d.kind || "note")
    .attr("data-ring", (d) => d.ring)
    .attr("data-sector", (d) => d.sector)
    .style("opacity", (d) => fuzzOpacity(d.fuzz))
    .style("filter", (d) => fuzzFilter(d.fuzz))
    .attr("role", "button")
    .attr("tabindex", "-1")
    .attr("aria-label", (d) => fieldAriaLabel(d as never))
    .on("click", (_e, d) => deps.openDrawer(d.slug))
    .on("keydown", (e, d) => {
      const ke = e as KeyboardEvent;
      if (ke.key === "Enter" || ke.key === " ") {
        ke.preventDefault();
        deps.openDrawer(d.slug);
      }
    })
    // TUFTIFICATION: same hover-lit lineage as the ribbon — one behavior, two projections.
    .on("mouseenter", (_e, d) => litLineage(svgEl, d.slug, true))
    .on("mouseleave", (_e, d) => litLineage(svgEl, d.slug, false))
    .on("focus", (_e, d) => litLineage(svgEl, d.slug, true))
    .on("blur", (_e, d) => litLineage(svgEl, d.slug, false))
    .html((d) => wheelNodeHtml(d));

  // positions are fixed by the pure layout — draw the edges once.
  deps.EDGE.tick(link);

  // land arriving eyes on the fig ONCE, on mode entry — never on re-renders (the
  // yank-back-to-center on every refresh was her recorded flicker hamartia).
  if (svgEl.getAttribute("data-wheel-entered") !== "1") {
    svgEl.setAttribute("data-wheel-entered", "1");
    requestAnimationFrame(() => {
      const fig = svgEl.querySelector(`[data-ring="0"]`) as HTMLElement | null;
      if (fig && fig.scrollIntoView) fig.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });
    });
  }
}
