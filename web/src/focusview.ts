// THE STRANGLED "SEE AS GRAPH" FOCUS VIEW (strangled from penelope.js — renderFocus).
//
// This is a d3-FORCE view: a faithful pull of the monolith's `renderFocus(slug)` (the
// "focus: …" modal, a force-directed SVG of the center card with its lures floating UP
// and its origins + commit-events sinking DOWN). Unlike traversal.ts (which REPLACED the
// physics with deterministic placement), this slice KEEPS the d3.forceSimulation faithful
// to the monolith — so most of it is genuinely IMPURE (force config, .attr() chains, the
// per-tick position writes, EDGE marker plumbing). That is expected and correct for a d3
// view (PHILOSOPHY: you cannot equiv-prove a force simulation headlessly).
//
// What the strangler discipline CAN pull out, and this file does, are the PURE, determin-
// istic decisions the monolith made inline — proved byte/number-identical by the equiv
// harness (web/focusview.equiv.mjs):
//   · focusCanvasSize — the virtual-canvas size calc (sized to node count so it spreads
//     + scrolls, never crushed). PURE.
//   · the SPATIAL GRAMMAR buckets: each datum's role (center/lure/origin/event), its box
//     w/h, the y-BAND it floats to (UP=lure/future, DOWN=origin+event/past, center=mid),
//     and the seed-x spread that starts the sim in-band. PURE.
//   · focusNodeHtml — the node face innerHTML (event / sublime-star / card), verbatim
//     from the monolith's `node.html(d => …)`. PURE.
// Everything d3 (force, attrs, tick, click, defs/draw) lives in the thin shell below and
// is NOT equiv-proven — that is the impure half of a pure/impure view, like traversal's
// SVG ops. penelope.js is untouched and still runs.

import { escapeHtml } from "./fit.js";

// ── the data /focus/{slug} returns (the shape this view reads) ────────────────
// Kept structurally loose (the monolith's data is dynamic JSON); we read the same
// fields the inline renderFocus read.
export interface FocusOccasion {
  readonly slug: string;
  readonly content?: string | null;
  readonly kind?: string | null;
  readonly phase?: string | null;
}
export interface FocusEvent {
  readonly commit_sha?: string | null;
  readonly rotation_tag?: string | null;
  readonly remainder?: string | null;
}
export interface FocusEdge {
  readonly source?: string;
  readonly target?: string;
  readonly subject?: string;
  readonly object?: string;
  readonly predicate: string;
}
export interface FocusResponse {
  readonly center: FocusOccasion;
  readonly lures?: ReadonlyArray<FocusOccasion> | null;
  readonly grounds?: ReadonlyArray<FocusOccasion> | null;
  readonly events: ReadonlyArray<FocusEvent>;
  readonly edges: ReadonlyArray<FocusEdge>;
}

export type FocusRole = "center" | "lure" | "origin" | "event";

/** A focus datum as the sim sees it: the source fields spread through, plus the
 *  computed role + box extent + (mutable) x/y the force simulation writes each tick.
 *  Built by `focusNodes` (pure shaping) then handed to d3 (impure). */
export interface FocusNode {
  readonly slug: string;
  readonly role: FocusRole;
  readonly w: number;
  readonly h: number;
  x: number;
  y: number;
  // carried-through source fields the html/click reads (kind/content/phase/event bits)
  readonly content?: string | null;
  readonly kind?: string | null;
  readonly phase?: string | null;
  readonly commit_sha?: string | null;
  readonly rotation_tag?: string | null;
  readonly remainder?: string | null;
}

// ── the PURE model (equiv-proven) ─────────────────────────────────────────────

/** The virtual canvas size — sized to node count so the graph spreads + scrolls,
 *  not crushed (Hallie). Verbatim from the monolith:
 *    fn = 1 + grounds + events;  W = max(clientW, 600+fn*70);  H = max(clientH, 480+fn*30).
 *  The leading 1 is the center node. PURE: same counts → same size. */
export function focusCanvasSize(
  clientW: number,
  clientH: number,
  groundsLen: number,
  eventsLen: number,
): { readonly W: number; readonly H: number } {
  const fn = 1 + groundsLen + eventsLen;
  const W = Math.max(clientW, 600 + fn * 70);
  const H = Math.max(clientH, 480 + fn * 30);
  return { W, H };
}

/** The box extent (w×h) the monolith assigned each role inline:
 *    center 180×52, lure 168×46, origin 168×46, event 168×50. PURE. */
export function focusBoxFor(role: FocusRole): { readonly w: number; readonly h: number } {
  switch (role) {
    case "center": return { w: 180, h: 52 };
    case "event": return { w: 168, h: 50 };
    default: return { w: 168, h: 46 }; // lure + origin
  }
}

/** THE Y-BAND (standing spatial grammar): UP = lure (future/ideal), DOWN = origin +
 *  event (past/actual), center = mid. Verbatim from the monolith's `yFor`. PURE. */
export function focusYBand(role: FocusRole, H: number): number {
  return role === "lure"
    ? H * 0.16
    : role === "origin" || role === "event"
      ? H * 0.84
      : H * 0.5;
}

/** The seed-x spread: nodes start fanned around the centerline so the sim begins
 *  in-band instead of migrating from (0,0) and stalling (rem-garmonbozia collapse).
 *  Verbatim from the monolith: x = W/2 + (i%2 ? +1 : -1) * (40 + (i%5)*30). PURE. */
export function focusSeedX(i: number, W: number): number {
  return W / 2 + (i % 2 ? 1 : -1) * (40 + (i % 5) * 30);
}

/** Shape the raw /focus data into the role-tagged, boxed, seeded node list the sim
 *  consumes — center, then lures (UP), then grounds-as-origins (DOWN), then events
 *  (DOWN). Order is preserved (it feeds the seed-x index). Each node is seeded at its
 *  y-band + spread x, exactly as the monolith did before starting the force. PURE
 *  given (data, W, H): same input → same node list (positions and all). */
export function focusNodes(data: FocusResponse, W: number, H: number): FocusNode[] {
  const center: FocusNode = {
    ...data.center,
    slug: data.center.slug,
    role: "center",
    ...focusBoxFor("center"),
    x: 0,
    y: 0,
  };
  const lures: FocusNode[] = (data.lures ?? []).map((l) => ({
    ...l, slug: l.slug, role: "lure", ...focusBoxFor("lure"), x: 0, y: 0,
  }));
  const origins: FocusNode[] = (data.grounds ?? []).map((g) => ({
    ...g, slug: g.slug, role: "origin", ...focusBoxFor("origin"), x: 0, y: 0,
  }));
  const events: FocusNode[] = data.events.map((e) => ({
    ...e,
    // events have no slug in the source; the monolith left them slug-less. Key by sha
    // so byId/edges that reference them (if any) can still resolve, harmlessly.
    slug: `event:${(e.commit_sha ?? "").slice(0, 8)}`,
    role: "event",
    ...focusBoxFor("event"),
    x: 0,
    y: 0,
  }));
  const nodes = [center, ...lures, ...origins, ...events];
  // seed each at its band + fan across x (the monolith's `nodes.forEach`).
  nodes.forEach((d, i) => {
    d.y = focusYBand(d.role, H);
    d.x = focusSeedX(i, W);
  });
  return nodes;
}

/** A node's face innerHTML — verbatim from the monolith's `node.html(d => …)`. Three
 *  faces: an event (sha + tag + optional remainder), a sublime green-star, or a card
 *  (kind + title, with a center ring). PURE: same datum → same string. */
export function focusNodeHtml(d: FocusNode): string {
  if (d.role === "event") {
    return `<div class="evt-node">
          <div class="evt-sha">◆ ${(d.commit_sha || "").slice(0, 8)}</div>
          <div class="evt-tag">${d.rotation_tag || "(untagged)"}</div>
          ${d.remainder ? `<div class="evt-rem">remainder: ${escapeHtml(d.remainder.slice(0, 70))}</div>` : ""}
        </div>`;
  }
  if (d.kind === "sublime") {
    return `<div class="fld-greenstar" title="a Sublime conception — a green light that recedes">
        <span class="gs-star">✦</span>
        <span class="gs-title">${escapeHtml((d.content || d.slug).slice(0, 56))}</span></div>`;
  }
  const ring = d.role === "center" ? "box-shadow:0 0 0 2px #fff,0 0 18px rgba(255,255,255,.5);" : "";
  return `<div class="fld-card" data-phase="${d.phase}" style="${ring}">
        <div class="fld-kind">${d.kind || "proposition"}</div>
        <div class="fld-title">${escapeHtml((d.content || d.slug).slice(0, 56))}</div>
      </div>`;
}

// ── the impure deps handed across the seam (NOT proven) ───────────────────────

/** A d3 selection — only the slice renderFocus touches. Datum-keyed setters take a
 *  function in real d3; the slice reaches through `nodeAny` (below) for those, so the
 *  declared surface here is the scalar/chaining one used by the axis/marker plumbing. */
interface D3Sel {
  node(): { clientWidth: number; clientHeight: number } | null;
  selectAll(sel: string): D3Sel;
  remove(): void;
  attr(name: string, value: string | number): D3Sel;
  append(tag: string): D3Sel;
  html(fn: (d: FocusNode) => string): D3Sel;
  data(d: ReadonlyArray<FocusNode>): D3Sel;
  join(tag: string): D3Sel;
  style(name: string, value: string | ((d: FocusNode) => string)): D3Sel;
  on(ev: string, fn: (e: unknown, d: FocusNode) => void): D3Sel;
  text(value: string): D3Sel;
}

/** The shared edge/force/collision helpers the monolith owns (EDGE, rectCollide) and
 *  the d3 force factory bits — handed in whole, kept impure. Typed loosely on purpose:
 *  the slice doesn't reimplement them, it calls the monolith's. */
export interface FocusViewDeps {
  /** GET /focus/{slug}; resolves the FocusResponse or null on failure. */
  readonly api: (path: string) => Promise<FocusResponse | null>;
  /** the vendored d3 global (select + forceSimulation + force* + forceLink). */
  // deliberately `any`-ish: this is the impure boundary, not modelled.
  readonly d3: {
    select(sel: string | Element): D3Sel;
    forceSimulation(nodes: ReadonlyArray<FocusNode>): ForceSim;
    forceLink(links: ReadonlyArray<unknown>): ForceLink;
    forceManyBody(): ForceManyBody;
    forceX(x: number): ForceWithStrength;
    forceY(fn: (d: FocusNode) => number): ForceWithStrength;
  };
  /** the shared EDGE renderer (defs/flip/draw/tick) from the monolith. */
  readonly EDGE: {
    flip(e: FocusEdge): { source: string; target: string; predicate: string };
    defs(svg: D3Sel): unknown;
    draw(g: D3Sel, links: ReadonlyArray<unknown>): unknown;
    tick(link: unknown): void;
  };
  /** the shared rect-collision force factory from the monolith. */
  readonly rectCollide: (pad: number) => unknown;
  /** re-center callback: clicking a non-event card re-runs the focus on that slug.
   *  In the monolith this is `renderFocus(d.slug)` itself; the parent wires it. */
  readonly recenter: (slug: string) => void;
}

interface ForceWithStrength { strength(s: number): ForceWithStrength; }
interface ForceManyBody extends ForceWithStrength {
  strength(s: number): ForceManyBody;
  distanceMax(d: number): ForceManyBody;
}
interface ForceLink extends ForceWithStrength {
  id(fn: (d: FocusNode) => string): ForceLink;
  distance(d: number): ForceLink;
}
interface ForceSim {
  force(name: string, f: unknown): ForceSim;
  alpha(a: number): ForceSim;
  alphaDecay(a: number): ForceSim;
  on(ev: string, fn: () => void): ForceSim;
}

// ── the thin DOM/d3 shell (impure — NOT equiv-proven) ─────────────────────────

/**
 * Render the focus graph into the modal + svg, faithfully to the monolith's
 * renderFocus. Pure decisions (size/roles/bands/seed/html) come from the functions
 * above; the force sim + SVG plumbing is built here from the handed-in d3/EDGE/
 * rectCollide. Returns the slug it centered on (the monolith's FOCUS_SLUG global is
 * the parent's to hold — this returns the value so the parent can assign it).
 *
 * @param modal the #focus-modal element (opened + titled here)
 * @param svgEl the #focus-svg element (cleared + drawn into)
 * @param slug  the occasion to center
 * @param deps  the impure seam (api, d3, EDGE, rectCollide, recenter)
 */
export async function renderFocus(
  modal: HTMLElement,
  svgEl: SVGSVGElement,
  slug: string,
  deps: FocusViewDeps,
  titleEl?: HTMLElement | null,
): Promise<string> {
  modal.classList.add("open");
  if (titleEl) titleEl.textContent = `focus: ${slug}`;

  const data = await deps.api(`/focus/${slug}`).catch(() => null);
  const svg = deps.d3.select(svgEl);
  svg.selectAll("*").remove();
  if (!data) return slug;

  // PURE: size the virtual canvas to the node count.
  const { W, H } = focusCanvasSize(
    svgEl.clientWidth,
    svgEl.clientHeight,
    data.grounds?.length ?? 0,
    data.events.length,
  );
  svg.attr("width", W).attr("height", H);

  // PURE: role-tag, box, seed every node at its y-band + x-fan.
  const nodes = focusNodes(data, W, H);
  const byId: Record<string, FocusNode> = {};
  for (const n of nodes) byId[n.slug] = n;

  // edges via the ONE shared renderer (EDGE.flip) — same rule as the field. (impure)
  const links = data.edges
    .filter((e) => byId[(e.source ?? e.subject) as string] && byId[(e.target ?? e.object) as string])
    .map((e) => deps.EDGE.flip(e));

  // ── the d3 FORCE SIMULATION (impure — faithful to the monolith, not proven) ──
  const yFor = (d: FocusNode): number => focusYBand(d.role, H);
  const sim = deps.d3
    .forceSimulation(nodes)
    .force("link", deps.d3.forceLink(links).id((d) => d.slug).distance(130).strength(0.3))
    .force("charge", deps.d3.forceManyBody().strength(-120).distanceMax(240))
    .force("x", deps.d3.forceX(W / 2).strength(0.15))
    .force("y", deps.d3.forceY(yFor).strength(0.45))
    .force("rect", deps.rectCollide(16))
    .alpha(1)
    .alphaDecay(0.025);

  deps.EDGE.defs(svg);
  const g = svg.append("g");
  // axis labels — the standing convention, so position is self-explaining (impure DOM)
  g.append("text").attr("x", W / 2).attr("y", 16).attr("text-anchor", "middle")
    .attr("fill", "rgba(255,255,255,.5)").attr("font-size", 11).attr("font-style", "italic")
    .text("↑ future · ideal · the lure");
  g.append("text").attr("x", W / 2).attr("y", H - 8).attr("text-anchor", "middle")
    .attr("fill", "rgba(255,255,255,.5)").attr("font-size", 11).attr("font-style", "italic")
    .text("↓ origin · past · the actual (what it came from)");

  const link = deps.EDGE.draw(g, links);

  const node = g.append("g").selectAll("foreignObject").data(nodes).join("foreignObject");
  // d3 per-datum attrs/styles take a FUNCTION of the datum; the shared D3Sel.attr is
  // scalar-typed for the pure axis labels above, so reach through the impure boundary
  // (this cast) for the datum-keyed sets — the d3 runtime accepts both forms.
  const nodeAny = node as unknown as {
    attr(name: string, fn: (d: FocusNode) => number | string): typeof nodeAny;
    style(name: string, fn: (d: FocusNode) => string): typeof nodeAny;
    on(ev: string, fn: (e: unknown, d: FocusNode) => void): typeof nodeAny;
    html(fn: (d: FocusNode) => string): typeof nodeAny;
  };
  nodeAny
    .attr("width", (d) => d.w).attr("height", (d) => d.h)
    .style("overflow", () => "visible")
    .style("cursor", (d) => (d.role === "event" ? "default" : "pointer"))
    .on("click", (_e, d) => { if (d.role !== "event") deps.recenter(d.slug); })
    .html((d) => focusNodeHtml(d)); // PURE face

  sim.on("tick", () => {
    deps.EDGE.tick(link);
    nodeAny.attr("x", (d) => d.x - d.w / 2).attr("y", (d) => d.y - d.h / 2);
  });

  return slug;
}
