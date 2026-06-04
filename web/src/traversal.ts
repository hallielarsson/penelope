// THE STRANGLED VIEW: graph traversal. The first slice the TS layer takes from
// penelope.js. Goals (Hallie's north star — "use this WITHOUT you to plan"):
//   * USABLE for traversing the graph: click a node OR keyboard-walk it; every
//     node is DOM-queryable ([data-slug]) so a non-visual agent can traverse too.
//   * REVERSIBLE: a Back/Origin line (re-lining), so you never get stranded.
//   * NO legacy physics: deterministic up/down placement (up=lure/future,
//     down=origin+events/past), not d3.forceSimulation. Position reads the story.
//
// d3 is used ONLY for the SVG plumbing it's good at (the vendored global `d3`);
// the layout + reactivity are ours. penelope.js is untouched and still runs.

import type { FocusData, PlacedNode, Role } from "./types.js";
import { NavLine } from "./store.js";
import { fetchFocus } from "./api.js";
import { deriveShort } from "./card.js";

// the vendored d3 global (no bundler import — same dependency-light story as the
// monolith). We only touch selection + a couple attrs; declare the slice we use.
declare const d3: {
  select(sel: string | Element): D3Sel;
};
interface D3Sel {
  selectAll(sel: string): D3Sel;
  remove(): void;
  append(tag: string): D3Sel;
  attr(name: string, value: string | number): D3Sel;
  text(value: string): D3Sel;
}

const CARD_W = 168;
const CARD_H = 50;

/** Read each related node's ROLE from its kind (read-at-prehension, not stored):
 *  a remainder is an ORIGIN (the past it came from); anything else it grounds on
 *  reads as a LURE (the future/ideal it aims at). */
function roleOf(kind: string | null): Exclude<Role, "center" | "event"> {
  return kind === "remainder" ? "origin" : "lure";
}

/** Deterministic placement — NO physics. Lures band near the top, origins +
 *  events near the bottom, the center in the middle; spread horizontally by index
 *  within each band. Same data -> same layout (a measurement is repeatable). */
function place(data: FocusData, W: number, H: number): PlacedNode[] {
  const out: PlacedNode[] = [];
  out.push({
    slug: data.center.slug, content: data.center.content, kind: data.center.kind,
    phase: data.center.phase, role: "center", x: W / 2, y: H * 0.5, w: 180, h: 56,
  });

  // DIRECTION FROM THE EDGE, not the kind (Hallie: "directions are not consistent").
  // The grammar is the standing up=future/down=past axis, read at the prehension:
  //   center is the SUBJECT of an edge (center → it)  ⇒ center LEANS TOWARD it ⇒ lure (UP)
  //   center is the OBJECT  of an edge (it → center)  ⇒ it GROUNDS the center  ⇒ origin (DOWN)
  // A ground with no edge (shouldn't happen) falls back to kind so it still places.
  const c = data.center.slug;
  const leansToward = new Set<string>();
  const grounds = new Set<string>();
  for (const e of data.edges) {
    if (e.source === c) leansToward.add(e.target);
    if (e.target === c) grounds.add(e.source);
  }
  const dirOf = (slug: string, kind: string | null): "lure" | "origin" =>
    leansToward.has(slug) ? "lure"
    : grounds.has(slug) ? "origin"
    : roleOf(kind); // fallback for an unedged ground

  const lures = data.grounds.filter((g) => dirOf(g.slug, g.kind) === "lure");
  const origins = data.grounds.filter((g) => dirOf(g.slug, g.kind) === "origin");

  // STRATIFIED placement (Hallie: "placement is odd looking"). The old layout put
  // every lure on ONE row and every origin on ONE row — with many grounds that piles
  // them edge-to-edge across the width. Instead wrap each band into rows that fit the
  // width, growing AWAY from the center (lures up, origins down) so density reads as
  // depth, not overlap. Deterministic: same data → same layout.
  const COL = CARD_W + 16;
  const ROW = CARD_H + 14;
  const spread = (
    items: ReadonlyArray<{ slug: string; content: string; kind: string | null; phase: string | null }>,
    role: "lure" | "origin",
  ): void => {
    const n = items.length;
    if (n === 0) return;
    const perRow = Math.max(1, Math.min(n, Math.floor((W - 24) / COL)));
    const rows = Math.ceil(n / perRow);
    items.forEach((it, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const idx = i % perRow;
      const x = (W * (idx + 1)) / (inRow + 1);
      // lures stack UPWARD from just above center; origins stack DOWNWARD from below.
      const bandTop = H * 0.5;
      const y = role === "lure"
        ? bandTop - ROW * 1.4 - (rows - 1 - row) * ROW
        : bandTop + ROW * 1.4 + row * ROW;
      out.push({ slug: it.slug, content: it.content, kind: it.kind, phase: it.phase, role, x, y, w: CARD_W, h: CARD_H });
    });
  };
  spread(lures, "lure");
  spread(origins, "origin");

  // commit-events sit along the bottom too (past actual occasions), keyed by sha
  const ev = data.events;
  ev.forEach((e, i) => {
    const n = ev.length;
    const x = n === 1 ? W / 2 : (W * (i + 1)) / (n + 1);
    out.push({
      slug: `event:${e.commit_sha.slice(0, 8)}`,
      content: `◆ ${e.commit_sha.slice(0, 8)} ${e.rotation_tag ?? "(untagged)"}` +
        (e.remainder ? ` — ${e.remainder.slice(0, 60)}` : ""),
      kind: "event", phase: null, role: "event", x, y: H * 0.9, w: CARD_W, h: CARD_H,
    });
  });
  return out;
}

/** The traversal panel. Owns its DOM container; renders a focus view; re-centers
 *  on node activation; walks a reversible NavLine. Keyboard + DOM navigable. */
export class TraversalView {
  readonly #svg: SVGSVGElement;
  readonly #line = new NavLine<string>();
  readonly #onDepthChange: (depth: number, current: string | null) => void;

  constructor(svg: SVGSVGElement, onDepthChange: (depth: number, current: string | null) => void) {
    this.#svg = svg;
    this.#onDepthChange = onDepthChange;
    // keyboard traversal at the svg level: arrows move focus across the rendered
    // nodes in reading order; Enter re-centers; Backspace re-lines.
    this.#svg.addEventListener("keydown", (e) => this.#onKey(e));
  }

  /** Walk forward to a node (push the line) and render it as the new center. */
  async go(slug: string): Promise<void> {
    this.#line.go(slug);
    await this.#render(slug);
  }

  /** Re-line one step back. */
  async back(): Promise<void> {
    const head = this.#line.back();
    if (head) await this.#render(head);
  }

  /** Re-line to the first node of this exploration. */
  async origin(): Promise<void> {
    const head = this.#line.origin();
    if (head) await this.#render(head);
  }

  /** End the exploration (panel closed). */
  reset(): void {
    this.#line.reset();
  }

  /** All slugs currently rendered, in reading order (top->bottom, left->right).
   *  Exposed so a non-visual agent can read the view without pixels. */
  slugs(): string[] {
    return [...this.#svg.querySelectorAll<SVGElement>("[data-slug]")].map(
      (el) => el.getAttribute("data-slug") ?? "",
    );
  }

  async #render(slug: string): Promise<void> {
    const data = await fetchFocus(slug);
    const sel = d3.select(this.#svg);
    sel.selectAll("*").remove();
    if (!data) {
      // honest empty state, never a lie
      sel.append("text").attr("x", 20).attr("y", 30).attr("fill", "#999")
        .text(`no focus data for ${slug}`);
      this.#onDepthChange(this.#line.depth(), slug);
      return;
    }
    const W = Math.max(this.#svg.clientWidth || 720, 600);
    const fn = 1 + data.grounds.length + data.events.length;
    const H = Math.max(this.#svg.clientHeight || 480, 420 + fn * 26);
    this.#svg.setAttribute("width", String(W));
    this.#svg.setAttribute("height", String(H));
    this.#svg.setAttribute("role", "tree");
    this.#svg.setAttribute("aria-label", `Focus on ${data.center.content} — ${data.grounds.length} related, ${data.events.length} events`);
    this.#svg.setAttribute("tabindex", "0");

    const nodes = place(data, W, H);
    this.#drawAxis(W, H);
    this.#drawEdges(data, nodes);
    this.#drawNodes(nodes);
    this.#onDepthChange(this.#line.depth(), slug);
  }

  #drawAxis(W: number, H: number): void {
    const g = this.#group();
    const label = (y: number, t: string): void => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", "text");
      el.setAttribute("x", String(W / 2));
      el.setAttribute("y", String(y));
      el.setAttribute("text-anchor", "middle");
      el.setAttribute("fill", "rgba(120,120,140,.8)");
      el.setAttribute("font-size", "11");
      el.setAttribute("font-style", "italic");
      el.textContent = t;
      g.appendChild(el);
    };
    label(16, "↑ future · ideal · the lure");
    label(H - 8, "↓ origin · past · the actual (what it came from)");
  }

  #drawEdges(data: FocusData, nodes: PlacedNode[]): void {
    const byId = new Map(nodes.map((n) => [n.slug, n]));
    const g = this.#group();
    for (const e of data.edges) {
      const a = byId.get(e.source);
      const b = byId.get(e.target);
      if (!a || !b) continue;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(a.x));
      line.setAttribute("y1", String(a.y));
      line.setAttribute("x2", String(b.x));
      line.setAttribute("y2", String(b.y));
      line.setAttribute("stroke", "rgba(140,140,160,.45)");
      line.setAttribute("stroke-width", "1.5");
      g.appendChild(line);
    }
  }

  #drawNodes(nodes: PlacedNode[]): void {
    const g = this.#group();
    // reading order: top->bottom, then left->right (matches the field's a11y tree)
    const ordered = [...nodes].sort((p, q) => (p.y - q.y) || (p.x - q.x));
    ordered.forEach((n, i) => {
      const fo = document.createElementNS("http://www.w3.org/2000/svg", "foreignObject");
      fo.setAttribute("x", String(n.x - n.w / 2));
      fo.setAttribute("y", String(n.y - n.h / 2));
      fo.setAttribute("width", String(n.w));
      fo.setAttribute("height", String(n.h));
      fo.setAttribute("data-slug", n.slug);
      fo.setAttribute("data-role", n.role);
      fo.setAttribute("data-kind", n.kind ?? "note");
      fo.setAttribute("role", "treeitem");
      fo.setAttribute("aria-level", n.role === "lure" ? "1" : n.role === "center" ? "2" : "3");
      fo.setAttribute("aria-setsize", String(ordered.length));
      fo.setAttribute("aria-posinset", String(i + 1));
      fo.setAttribute("tabindex", i === 0 ? "0" : "-1");
      fo.setAttribute("aria-label", `${n.kind ?? "note"} (${n.role}): ${n.content}`);
      const activatable = n.role !== "event";
      fo.style.cursor = activatable ? "pointer" : "default";
      const div = document.createElement("div");
      div.className = `tv-node tv-${n.role}`;
      div.setAttribute("data-phase", n.phase ?? "");
      // SHORT FACE (Hallie: "names are too long to use"). A node face is a glance,
      // not a paragraph — render the derived short form (events already carry their
      // own short label). Full content rides in title + aria-label, never lost.
      const face = n.role === "event" ? n.content : deriveShort(n.content);
      div.textContent = face;
      if (face !== n.content) div.title = n.content;
      fo.appendChild(div);
      if (activatable) fo.addEventListener("click", () => void this.go(n.slug));
      g.appendChild(fo);
    });
  }

  #group(): SVGGElement {
    let g = this.#svg.querySelector<SVGGElement>("g.tv-layer");
    if (!g) {
      g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "tv-layer");
      this.#svg.appendChild(g);
    }
    return g;
  }

  #onKey(e: KeyboardEvent): void {
    const items = [...this.#svg.querySelectorAll<SVGElement>("[role=treeitem]")];
    if (!items.length) return;
    const activeEl = document.activeElement as SVGElement | null;
    let idx = activeEl ? items.indexOf(activeEl) : -1;
    const focusAt = (i: number): void => {
      const j = Math.max(0, Math.min(items.length - 1, i));
      items.forEach((el) => el.setAttribute("tabindex", "-1"));
      const el = items[j];
      if (el) { el.setAttribute("tabindex", "0"); el.focus(); }
    };
    switch (e.key) {
      case "ArrowDown": case "ArrowRight": e.preventDefault(); focusAt(idx + 1); break;
      case "ArrowUp": case "ArrowLeft": e.preventDefault(); focusAt(Math.max(0, idx - 1)); break;
      case "Home": e.preventDefault(); focusAt(0); break;
      case "End": e.preventDefault(); focusAt(items.length - 1); break;
      case "Enter": case " ": {
        e.preventDefault();
        const slug = activeEl?.getAttribute("data-slug");
        if (slug && activeEl?.getAttribute("data-role") !== "event") void this.go(slug);
        break;
      }
      case "Backspace": e.preventDefault(); void this.back(); break;
      default: return;
    }
  }
}
