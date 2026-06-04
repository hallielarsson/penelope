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
var __classPrivateFieldSet = (this && this.__classPrivateFieldSet) || function (receiver, state, value, kind, f) {
    if (kind === "m") throw new TypeError("Private method is not writable");
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
    return (kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value)), value;
};
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _TraversalView_instances, _TraversalView_svg, _TraversalView_line, _TraversalView_onDepthChange, _TraversalView_render, _TraversalView_drawAxis, _TraversalView_drawEdges, _TraversalView_drawNodes, _TraversalView_group, _TraversalView_onKey;
import { NavLine } from "./store.js";
import { fetchFocus } from "./api.js";
import { deriveShort } from "./card.js";
const CARD_W = 168;
const CARD_H = 50;
/** Read each related node's ROLE from its kind (read-at-prehension, not stored):
 *  a remainder is an ORIGIN (the past it came from); anything else it grounds on
 *  reads as a LURE (the future/ideal it aims at). */
function roleOf(kind) {
    return kind === "remainder" ? "origin" : "lure";
}
/** Deterministic placement — NO physics. Lures band near the top, origins +
 *  events near the bottom, the center in the middle; spread horizontally by index
 *  within each band. Same data -> same layout (a measurement is repeatable). */
function place(data, W, H) {
    const out = [];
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
    const leansToward = new Set();
    const grounds = new Set();
    for (const e of data.edges) {
        if (e.source === c)
            leansToward.add(e.target);
        if (e.target === c)
            grounds.add(e.source);
    }
    const dirOf = (slug, kind) => leansToward.has(slug) ? "lure"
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
    const spread = (items, role) => {
        const n = items.length;
        if (n === 0)
            return;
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
    constructor(svg, onDepthChange) {
        _TraversalView_instances.add(this);
        _TraversalView_svg.set(this, void 0);
        _TraversalView_line.set(this, new NavLine());
        _TraversalView_onDepthChange.set(this, void 0);
        __classPrivateFieldSet(this, _TraversalView_svg, svg, "f");
        __classPrivateFieldSet(this, _TraversalView_onDepthChange, onDepthChange, "f");
        // keyboard traversal at the svg level: arrows move focus across the rendered
        // nodes in reading order; Enter re-centers; Backspace re-lines.
        __classPrivateFieldGet(this, _TraversalView_svg, "f").addEventListener("keydown", (e) => __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_onKey).call(this, e));
    }
    /** Walk forward to a node (push the line) and render it as the new center. */
    async go(slug) {
        __classPrivateFieldGet(this, _TraversalView_line, "f").go(slug);
        await __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_render).call(this, slug);
    }
    /** Re-line one step back. */
    async back() {
        const head = __classPrivateFieldGet(this, _TraversalView_line, "f").back();
        if (head)
            await __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_render).call(this, head);
    }
    /** Re-line to the first node of this exploration. */
    async origin() {
        const head = __classPrivateFieldGet(this, _TraversalView_line, "f").origin();
        if (head)
            await __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_render).call(this, head);
    }
    /** End the exploration (panel closed). */
    reset() {
        __classPrivateFieldGet(this, _TraversalView_line, "f").reset();
    }
    /** All slugs currently rendered, in reading order (top->bottom, left->right).
     *  Exposed so a non-visual agent can read the view without pixels. */
    slugs() {
        return [...__classPrivateFieldGet(this, _TraversalView_svg, "f").querySelectorAll("[data-slug]")].map((el) => el.getAttribute("data-slug") ?? "");
    }
}
_TraversalView_svg = new WeakMap(), _TraversalView_line = new WeakMap(), _TraversalView_onDepthChange = new WeakMap(), _TraversalView_instances = new WeakSet(), _TraversalView_render = async function _TraversalView_render(slug) {
    const data = await fetchFocus(slug);
    const sel = d3.select(__classPrivateFieldGet(this, _TraversalView_svg, "f"));
    sel.selectAll("*").remove();
    if (!data) {
        // honest empty state, never a lie
        sel.append("text").attr("x", 20).attr("y", 30).attr("fill", "#999")
            .text(`no focus data for ${slug}`);
        __classPrivateFieldGet(this, _TraversalView_onDepthChange, "f").call(this, __classPrivateFieldGet(this, _TraversalView_line, "f").depth(), slug);
        return;
    }
    const W = Math.max(__classPrivateFieldGet(this, _TraversalView_svg, "f").clientWidth || 720, 600);
    const fn = 1 + data.grounds.length + data.events.length;
    const H = Math.max(__classPrivateFieldGet(this, _TraversalView_svg, "f").clientHeight || 480, 420 + fn * 26);
    __classPrivateFieldGet(this, _TraversalView_svg, "f").setAttribute("width", String(W));
    __classPrivateFieldGet(this, _TraversalView_svg, "f").setAttribute("height", String(H));
    __classPrivateFieldGet(this, _TraversalView_svg, "f").setAttribute("role", "tree");
    __classPrivateFieldGet(this, _TraversalView_svg, "f").setAttribute("aria-label", `Focus on ${data.center.content} — ${data.grounds.length} related, ${data.events.length} events`);
    __classPrivateFieldGet(this, _TraversalView_svg, "f").setAttribute("tabindex", "0");
    const nodes = place(data, W, H);
    __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_drawAxis).call(this, W, H);
    __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_drawEdges).call(this, data, nodes);
    __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_drawNodes).call(this, nodes);
    __classPrivateFieldGet(this, _TraversalView_onDepthChange, "f").call(this, __classPrivateFieldGet(this, _TraversalView_line, "f").depth(), slug);
}, _TraversalView_drawAxis = function _TraversalView_drawAxis(W, H) {
    const g = __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_group).call(this);
    const label = (y, t) => {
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
}, _TraversalView_drawEdges = function _TraversalView_drawEdges(data, nodes) {
    const byId = new Map(nodes.map((n) => [n.slug, n]));
    const g = __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_group).call(this);
    for (const e of data.edges) {
        const a = byId.get(e.source);
        const b = byId.get(e.target);
        if (!a || !b)
            continue;
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", String(a.x));
        line.setAttribute("y1", String(a.y));
        line.setAttribute("x2", String(b.x));
        line.setAttribute("y2", String(b.y));
        line.setAttribute("stroke", "rgba(140,140,160,.45)");
        line.setAttribute("stroke-width", "1.5");
        g.appendChild(line);
    }
}, _TraversalView_drawNodes = function _TraversalView_drawNodes(nodes) {
    const g = __classPrivateFieldGet(this, _TraversalView_instances, "m", _TraversalView_group).call(this);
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
        if (face !== n.content)
            div.title = n.content;
        fo.appendChild(div);
        if (activatable)
            fo.addEventListener("click", () => void this.go(n.slug));
        g.appendChild(fo);
    });
}, _TraversalView_group = function _TraversalView_group() {
    let g = __classPrivateFieldGet(this, _TraversalView_svg, "f").querySelector("g.tv-layer");
    if (!g) {
        g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("class", "tv-layer");
        __classPrivateFieldGet(this, _TraversalView_svg, "f").appendChild(g);
    }
    return g;
}, _TraversalView_onKey = function _TraversalView_onKey(e) {
    const items = [...__classPrivateFieldGet(this, _TraversalView_svg, "f").querySelectorAll("[role=treeitem]")];
    if (!items.length)
        return;
    const activeEl = document.activeElement;
    let idx = activeEl ? items.indexOf(activeEl) : -1;
    const focusAt = (i) => {
        const j = Math.max(0, Math.min(items.length - 1, i));
        items.forEach((el) => el.setAttribute("tabindex", "-1"));
        const el = items[j];
        if (el) {
            el.setAttribute("tabindex", "0");
            el.focus();
        }
    };
    switch (e.key) {
        case "ArrowDown":
        case "ArrowRight":
            e.preventDefault();
            focusAt(idx + 1);
            break;
        case "ArrowUp":
        case "ArrowLeft":
            e.preventDefault();
            focusAt(Math.max(0, idx - 1));
            break;
        case "Home":
            e.preventDefault();
            focusAt(0);
            break;
        case "End":
            e.preventDefault();
            focusAt(items.length - 1);
            break;
        case "Enter":
        case " ": {
            e.preventDefault();
            const slug = activeEl?.getAttribute("data-slug");
            if (slug && activeEl?.getAttribute("data-role") !== "event")
                void this.go(slug);
            break;
        }
        case "Backspace":
            e.preventDefault();
            void this.back();
            break;
        default: return;
    }
};
//# sourceMappingURL=traversal.js.map