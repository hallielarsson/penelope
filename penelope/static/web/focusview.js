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
// ── the PURE model (equiv-proven) ─────────────────────────────────────────────
/** The virtual canvas size — sized to node count so the graph spreads + scrolls,
 *  not crushed (Hallie). Verbatim from the monolith:
 *    fn = 1 + grounds + events;  W = max(clientW, 600+fn*70);  H = max(clientH, 480+fn*30).
 *  The leading 1 is the center node. PURE: same counts → same size. */
export function focusCanvasSize(clientW, clientH, groundsLen, eventsLen) {
    const fn = 1 + groundsLen + eventsLen;
    const W = Math.max(clientW, 600 + fn * 70);
    const H = Math.max(clientH, 480 + fn * 30);
    return { W, H };
}
/** The box extent (w×h) the monolith assigned each role inline:
 *    center 180×52, lure 168×46, origin 168×46, event 168×50. PURE. */
export function focusBoxFor(role) {
    switch (role) {
        case "center": return { w: 180, h: 52 };
        case "event": return { w: 168, h: 50 };
        default: return { w: 168, h: 46 }; // lure + origin
    }
}
/** THE Y-BAND (standing spatial grammar): UP = lure (future/ideal), DOWN = origin +
 *  event (past/actual), center = mid. Verbatim from the monolith's `yFor`. PURE. */
export function focusYBand(role, H) {
    return role === "lure"
        ? H * 0.16
        : role === "origin" || role === "event"
            ? H * 0.84
            : H * 0.5;
}
/** The seed-x spread: nodes start fanned around the centerline so the sim begins
 *  in-band instead of migrating from (0,0) and stalling (rem-garmonbozia collapse).
 *  Verbatim from the monolith: x = W/2 + (i%2 ? +1 : -1) * (40 + (i%5)*30). PURE. */
export function focusSeedX(i, W) {
    return W / 2 + (i % 2 ? 1 : -1) * (40 + (i % 5) * 30);
}
/** Shape the raw /focus data into the role-tagged, boxed, seeded node list the sim
 *  consumes — center, then lures (UP), then grounds-as-origins (DOWN), then events
 *  (DOWN). Order is preserved (it feeds the seed-x index). Each node is seeded at its
 *  y-band + spread x, exactly as the monolith did before starting the force. PURE
 *  given (data, W, H): same input → same node list (positions and all). */
export function focusNodes(data, W, H) {
    const center = {
        ...data.center,
        slug: data.center.slug,
        role: "center",
        ...focusBoxFor("center"),
        x: 0,
        y: 0,
    };
    const lures = (data.lures ?? []).map((l) => ({
        ...l, slug: l.slug, role: "lure", ...focusBoxFor("lure"), x: 0, y: 0,
    }));
    const origins = (data.grounds ?? []).map((g) => ({
        ...g, slug: g.slug, role: "origin", ...focusBoxFor("origin"), x: 0, y: 0,
    }));
    const events = data.events.map((e) => ({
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
export function focusNodeHtml(d) {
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
export async function renderFocus(modal, svgEl, slug, deps, titleEl) {
    modal.classList.add("open");
    if (titleEl)
        titleEl.textContent = `focus: ${slug}`;
    const data = await deps.api(`/focus/${slug}`).catch(() => null);
    const svg = deps.d3.select(svgEl);
    svg.selectAll("*").remove();
    if (!data)
        return slug;
    // PURE: size the virtual canvas to the node count.
    const { W, H } = focusCanvasSize(svgEl.clientWidth, svgEl.clientHeight, data.grounds?.length ?? 0, data.events.length);
    svg.attr("width", W).attr("height", H);
    // PURE: role-tag, box, seed every node at its y-band + x-fan.
    const nodes = focusNodes(data, W, H);
    const byId = {};
    for (const n of nodes)
        byId[n.slug] = n;
    // edges via the ONE shared renderer (EDGE.flip) — same rule as the field. (impure)
    const links = data.edges
        .filter((e) => byId[(e.source ?? e.subject)] && byId[(e.target ?? e.object)])
        .map((e) => deps.EDGE.flip(e));
    // ── the d3 FORCE SIMULATION (impure — faithful to the monolith, not proven) ──
    const yFor = (d) => focusYBand(d.role, H);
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
    const nodeAny = node;
    nodeAny
        .attr("width", (d) => d.w).attr("height", (d) => d.h)
        .style("overflow", () => "visible")
        .style("cursor", (d) => (d.role === "event" ? "default" : "pointer"))
        .on("click", (_e, d) => { if (d.role !== "event")
        deps.recenter(d.slug); })
        .html((d) => focusNodeHtml(d)); // PURE face
    sim.on("tick", () => {
        deps.EDGE.tick(link);
        nodeAny.attr("x", (d) => d.x - d.w / 2).attr("y", (d) => d.y - d.h / 2);
    });
    return slug;
}
//# sourceMappingURL=focusview.js.map