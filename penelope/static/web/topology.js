// THE TOPOLOGY-HEADER SLICE (strangled from penelope.js — sprint-strangle-the-monolith-now).
// The receding-sublimes header at the top of the Sprints view: NJ/CT as green lights that
// LURE the cuts below, with a ✛ precipitate control on the near haze (CT). Worked the same
// way as card.ts/standup.ts: the PURE strings (wrap/head HTML, the sublime-card innerHTML,
// the sprint-slug derivation) live in compiler-checked functions an equiv harness proves
// byte-identical to the monolith; the thin DOM shell wires the impure precipitate handler
// (prompt/api/load) handed across the seam. Neither side imports the other.
// ── the pure model ───────────────────────────────────────────────────────────
/** The topology-header wrap's head innerHTML — byte-identical to the monolith. */
export function topoHeadHtml() {
    return (`<div class="sv-topo-head">⌖ the receding horizons` +
        `<span class="sv-topo-sub">sublimes that LURE the cuts below — aim the projection here</span></div>`);
}
/** A sublime card's innerHTML (name + hint + precipitated-count), verbatim from the monolith.
 *  `n` is how many sprints this sublime has precipitated. The precipitate button is added by
 *  the DOM shell (it carries a handler), so it is NOT part of this pure innerHTML. */
export function sublimeCardHtml(label, hint, n) {
    return (`<span class="sv-sublime-name">${label}</span>` +
        `<span class="sv-sublime-hint">${hint}</span>` +
        `<span class="sv-sublime-count" title="sprints precipitated from here">${n} precipitated</span>`);
}
/** Derive a sprint slug from the cut's free-text name — the same transform the monolith's
 *  precipitate button used: lowercase, non-alnum → '-', trim dashes, clip 50, 'sprint-' prefix. */
export function sprintSlugFromContent(content) {
    return "sprint-" + content.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
}
/** How many sprints a sublime has precipitated, from the topology read. */
export function precipitatedCount(topo, sublimeSlug) {
    return (topo.precipitated || []).filter((p) => p.sublime === sublimeSlug).length;
}
// ── the DOM shell (thin, impure) ─────────────────────────────────────────────
/** Render the topology header into `root` (the Sprints view). Returns nothing when the
 *  topology isn't laid yet (no NJ/CT) — same early-out as the monolith. */
export function renderTopologyHeader(root, topo, deps) {
    const near = (topo.sublimes || []).find((s) => s.slug === "sublime-ct-near-future");
    const far = (topo.sublimes || []).find((s) => s.slug === "sublime-the-shadow-below-the-horizon")
        || (topo.sublimes || []).find((s) => s.slug === "sublime-nj-all-future");
    if (!near && !far)
        return; // topology not laid yet — nothing to head
    const wrap = document.createElement("div");
    wrap.className = "sv-topology";
    wrap.innerHTML = topoHeadHtml();
    const lights = document.createElement("div");
    lights.className = "sv-sublimes";
    const sublimeCard = (s, label, hint, canPrecip) => {
        if (!s)
            return null;
        const el = document.createElement("div");
        el.className = "sv-sublime";
        el.innerHTML = sublimeCardHtml(label, hint, precipitatedCount(topo, s.slug));
        if (canPrecip) {
            const b = document.createElement("button");
            b.className = "sv-precip-btn";
            b.textContent = "✛ precipitate a sprint";
            b.title = "pull a concrete cut out of this near-haze — a sprint born already-lured";
            b.onclick = async (e) => {
                e.stopPropagation();
                const ask = deps.prompt ?? ((msg) => window.prompt(msg));
                const content = ask("Precipitate a sprint from CT — what's the cut? (its name/aim)");
                if (!content || !content.trim())
                    return;
                await deps.api("/sprints/precipitate", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ slug: sprintSlugFromContent(content), content: content.trim(), from_sublime: s.slug }),
                });
                deps.load();
            };
            el.appendChild(b);
        }
        return el;
    };
    const ctCard = sublimeCard(near, "🌫 Connecticut", "Near Future — cuts coalesce here", true);
    const njCard = sublimeCard(far, "🌙 The Shadow Realm", "below the horizon — not now", false);
    if (ctCard)
        lights.appendChild(ctCard);
    if (njCard)
        lights.appendChild(njCard);
    wrap.appendChild(lights);
    root.appendChild(wrap);
}
//# sourceMappingURL=topology.js.map