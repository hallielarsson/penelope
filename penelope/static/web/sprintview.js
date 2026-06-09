// THE SPRINT-VIEW SLICE (strangled from penelope.js — sprint-strangle-the-monolith-now).
// The data REFRAMED into the sprint society: vertical bands, future/haze at TOP → current in
// the MIDDLE → past dimmed at the BOTTOM. Each band is a BULKHEAD — its own stories, sub-grouped
// by rerack VERDICT (do-able / concrescing-blocked / open). Two societies read side by side:
// SPRINTS (the time axis, ordered by the `prehends` chain) and VERSIONS (the perfection axis,
// each project's ladder, salt=shipped sinking to the bottom). A now-line drops between the
// current band and the past below it.
//
// Same discipline as topology.ts/aimboard.ts: the PURE strings (every innerHTML the bands build)
// + the PURE grouping/sort (bandsBySociety) live in compiler-checked functions an equiv harness
// proves byte-identical to the monolith; the thin async DOM shell does the per-band /view/sprint
// fetches, builds the bands from the pure fns, appends the cardEl dep per card, and wires the
// impure handlers (predict-date, aim, set-current dblclick) handed across the seam. Neither side
// imports the other.
import { escapeHtml } from "./fit.js";
// the version-phase sort order — faithful copy of the monolith's const PHASE_ORDER.
export const PHASE_ORDER = { volatile: 0, fluid: 1, salt: 2, locked: 3 };
// ── the pure model: grouping + sorting (bandsBySociety) ───────────────────────
/** Split STATE.sprints into the two societies and sort each by its own axis — PURE given the
 *  sprints list + the prehension edges (the monolith read both off STATE; here they're args).
 *  SPRINTS sort by the `prehends`-chain depth (deepest/newest at top), tie-broken by the
 *  original index descending. VERSIONS sort by PHASE_ORDER (in-flight above, salt/shipped to the
 *  bottom), tie-broken by index descending. Byte-faithful to the monolith's logic. */
export function bandsBySociety(all, prehensions) {
    const sprints = all.filter((s) => (s.kind || "sprint") === "sprint");
    const versions = all.filter((s) => s.kind === "version");
    const vIdx = Object.fromEntries(all.map((s, i) => [s.slug, i]));
    // SPRINT SOCIETY ordered by its OWN arrow-of-time (the `prehends` chain). Sprint-members ONLY.
    const sBySlug = Object.fromEntries(sprints.map((s) => [s.slug, s]));
    const predecessorOf = {};
    (prehensions || []).forEach((e) => {
        if (e.predicate === "prehends" && sBySlug[e.subject] && sBySlug[e.object])
            predecessorOf[e.subject] = e.object; // subject is NEWER, prehends the older
    });
    const depth = {};
    const depthOf = (slug, seen = new Set()) => {
        if (slug in depth)
            return depth[slug];
        if (seen.has(slug))
            return 0; // cycle guard
        seen.add(slug);
        const pred = predecessorOf[slug];
        depth[slug] = pred ? depthOf(pred, seen) + 1 : 0;
        return depth[slug];
    };
    sprints.forEach((s) => depthOf(s.slug));
    const sIdx = Object.fromEntries(all.map((s, i) => [s.slug, i]));
    sprints.sort((a, b) => (depth[b.slug] - depth[a.slug]) || (sIdx[b.slug] - sIdx[a.slug]));
    // VERSIONS: in-flight (volatile/fluid) above, shipped (salt) sinks to the bottom as past.
    versions.sort((a, b) => (PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase]) || (vIdx[b.slug] - vIdx[a.slug]));
    return { sprints, versions };
}
// ── the pure model: the band strings (equiv-provable innerHTML) ───────────────
/** The .sv-society-head innerHTML (title + sub, both escaped) — verbatim from the monolith. */
export function societyHeaderHtml(title, sub) {
    return `<span class="sv-society-title">${escapeHtml(title)}</span>`
        + `<span class="sv-society-sub">${escapeHtml(sub)}</span>`;
}
/** The .sv-band class string — base + current + society-{kind} + shipped + past, in the
 *  monolith's exact order (note the leading space before `society-${kind}`). */
export function bandClassName(sprint, isShipped, isPast) {
    const kind = sprint.kind || "sprint";
    return "sv-band"
        + (sprint.is_current ? " current" : "")
        + (` society-${kind}`)
        + (isShipped ? " shipped" : "")
        + (isPast ? " past" : "");
}
/** The .sv-head innerHTML: name + is_current tag + shipped tag + grieve candle + predicted dates
 *  + count — exactly as the monolith builds it. The predict/aim buttons are appended by the DOM
 *  shell (they carry handlers), so they are NOT part of this pure innerHTML. */
export function bandHeadHtml(sprint, isShipped, dates, count) {
    return `<span class="sv-name">${escapeHtml(sprint.content || sprint.slug)}</span>`
        + (sprint.is_current ? `<span class="sv-tag now">▸ standing here now</span>` : "")
        + (isShipped ? `<span class="sv-tag shipped-tag">✓ shipped</span>` : "")
        + ((sprint.grieving ?? 0) > 0 ? `<span class="grieve" title="grieving · requires reflow">🕯 reflow owed</span>` : "")
        + dates.map((d) => `<span class="sv-date" title="a predicted date (projection) — re-predict if it slips">📅 ${escapeHtml(d.when || d.date)}</span>`).join("")
        + `<span class="sv-count">${count}</span>`;
}
/** A band's empty-body innerHTML — shipped vs "lures toward nothing yet", verbatim. */
export function emptyBandHtml(kind, isShipped) {
    return isShipped
        ? `<div class="sv-empty">shipped — its stories perished into it</div>`
        : `<div class="sv-empty">this ${kind} lures toward nothing yet — aim a story at it</div>`;
}
/** A sub-group head's innerHTML (.sv-sub-head: dot + label + count) — verbatim from the monolith. */
export function subGroupHeadHtml(key, label, count) {
    return `<div class="sv-sub-head"><span class="dot dot-${key}"></span>${label}<span class="sv-sub-count">${count}</span></div>`;
}
/** The now-line label innerHTML — verbatim. */
export function nowLineHtml() {
    return `<span class="sv-nowline-label">▾ the present · below is the past ▾</span>`;
}
/** The empty-past-region innerHTML, rendered when nothing has perished below the now-line. */
export function pastVoidHtml() {
    return `<span>no sprint has perished yet — the past is empty.<br>`
        + `as sprints salt and drop off, they'll settle here, beneath now.</span>`;
}
// ── the DOM shell (thin, impure) ──────────────────────────────────────────────
/** Render the sprint view into `root`. `sprints` is STATE.sprints; `prehensions` is the edge
 *  list bandsBySociety needs. Does the per-band /view/sprint fetches + /topology, builds bands
 *  from the pure fns, appends deps.cardEl per card, wires the impure handlers, and drops the
 *  now-line after the current band. Faithful to the monolith's renderSprintView. */
export async function renderSprintView(root, sprintsState, prehensions, deps, extras = {}) {
    root.innerHTML = "<div class='sv-loading'>reading the society…</div>";
    const { sprints, versions } = bandsBySociety(sprintsState, prehensions);
    const bands = [...sprints, ...versions];
    // fetch each band's planned stories (small N) + the topology
    const [planned, topo] = await Promise.all([
        Promise.all(bands.map((s) => deps.api(`/view/sprint/${s.slug}`).then((v) => v.stories || []).catch(() => []))),
        deps.api("/topology").catch(() => ({ sublimes: [], precipitated: [], dates: [], deps: [] })),
    ]);
    // index dates by sprint so each band can show its by-when (a projected prehension)
    const datesBySprint = {};
    (topo.dates || []).forEach((d) => (datesBySprint[d.sprint] = datesBySprint[d.sprint] || []).push(d));
    root.innerHTML = "";
    deps.renderTopologyHeader(root, topo); // the receding sublimes + precipitate control, up top
    const curIdx = bands.findIndex((s) => s.is_current);
    const firstVersionIdx = sprints.length; // where the version-society begins
    bands.forEach((sprint, i) => {
        // society section headers — make the two axes legible (sprint!=version)
        if (i === 0)
            root.appendChild(societyHeader("⏱ Sprints", "the time axis — calendar windows we stand in"));
        if (i === firstVersionIdx)
            root.appendChild(societyHeader("✦ Versions", "the perfection axis — each project's ladder toward its horizon"));
        const stories = planned[i];
        const kind = sprint.kind || "sprint";
        // a SHIPPED version (salt) is past — the perished rung the ladder is built from
        const isShipped = kind === "version" && sprint.phase === "salt";
        const isPast = isShipped || (kind === "sprint" && curIdx >= 0 && i > curIdx);
        const band = document.createElement("section");
        band.className = bandClassName(sprint, isShipped, isPast);
        // band header — the sprint as a lure, with its grieving candle + predicted dates
        const myDates = datesBySprint[sprint.slug] || [];
        const head = document.createElement("div");
        head.className = "sv-head";
        head.innerHTML = bandHeadHtml(sprint, isShipped, myDates, stories.length);
        // a predict-date control on real sprint bands (time lives in a Date, not the shape)
        if (kind === "sprint" && !isShipped) {
            const pd = document.createElement("button");
            pd.className = "sv-predict-btn";
            pd.textContent = "📅 by…";
            pd.title = "give this sprint a by-when — a Date that predicts it (a projection, not its shape)";
            pd.onclick = async (e) => {
                e.stopPropagation();
                const ask = extras.prompt ?? ((msg) => window.prompt(msg));
                const when = ask("By when? (e.g. 2026-W27, end of June) — a projected date, revisable");
                if (!when || !when.trim())
                    return;
                await deps.api("/sprints/predict-date", {
                    method: "POST", headers: { "content-type": "application/json" },
                    body: JSON.stringify({ sprint: sprint.slug, when: when.trim() }),
                });
                deps.load();
            };
            head.appendChild(pd);
            // aim a story INTO this cut — the reverse of the card's move-menu (plan_story).
            const aim = document.createElement("button");
            aim.className = "sv-aim-btn";
            aim.textContent = "✛ aim a story here";
            aim.title = "pull an unaimed story into this cut — the sprint lures it (plan)";
            aim.onclick = (e) => { e.stopPropagation(); extras.openAimMenu?.(head, sprint.slug); };
            head.appendChild(aim);
        }
        // double-click the band header to make it the current lure (parity with the bar)
        head.ondblclick = async () => {
            await deps.api(`/sprints/${sprint.slug}/current`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
            deps.load();
        };
        band.appendChild(head);
        // bulkhead body: sub-group this sprint's stories by their rerack VERDICT
        const buckets = { doable: [], concrescing: [], blocked: [], open: [] };
        stories.forEach((st) => {
            // carry assignees so the card factory shows seats (monolith STATE write)
            extras.carryAssignees?.(st);
            const s = deps.stateOf(st.slug);
            if (s.kind === "doable")
                buckets.doable.push(st);
            else if (s.kind === "blocked")
                buckets.blocked.push({ ...st, _waiting: s.waiting });
            else
                buckets.open.push(st);
        });
        const body = document.createElement("div");
        body.className = "sv-body";
        if (!stories.length) {
            body.innerHTML = emptyBandHtml(kind, isShipped);
        }
        else {
            const sub = (key, label, list, extra) => {
                if (!list.length)
                    return;
                const g = document.createElement("div");
                g.className = `sv-sub sv-sub-${key}`;
                g.innerHTML = subGroupHeadHtml(key, label, list.length);
                const cards = document.createElement("div");
                cards.className = "sv-cards";
                list.forEach((st) => cards.appendChild(deps.cardEl(st, extra ? extra(st) : "")));
                g.appendChild(cards);
                body.appendChild(g);
            };
            sub("doable", "Do-able now", buckets.doable);
            sub("blocked", "Concrescing · blocked", buckets.blocked, (st) => st._waiting && st._waiting.length
                ? `<span class="dissolved">waiting on ${escapeHtml(deps.humanizeGrounds(st._waiting).join(", ") || "grounds")}</span>` : "");
            sub("open", "Not yet aimed / open", buckets.open);
        }
        band.appendChild(body);
        root.appendChild(band);
        // ── the NOW-line: right after the current band, drop the horizon between future (above)
        // and past (below). If nothing has perished yet, render an empty past-region so CURRENT
        // pivots to the visual middle instead of sinking to the floor.
        if (sprint.is_current) {
            // only sprint-society members count as past time-windows below the now-line
            const pastBands = sprints.slice(i + 1);
            const line = document.createElement("div");
            line.className = "sv-nowline";
            line.innerHTML = nowLineHtml();
            root.appendChild(line);
            if (!pastBands.length) {
                const empty = document.createElement("div");
                empty.className = "sv-pastvoid";
                empty.innerHTML = pastVoidHtml();
                root.appendChild(empty);
            }
        }
    });
    // ── the society section header (.sv-society-head) — built from the pure innerHTML ──
    function societyHeader(title, sub) {
        const h = document.createElement("div");
        h.className = "sv-society-head";
        h.innerHTML = societyHeaderHtml(title, sub);
        return h;
    }
}
//# sourceMappingURL=sprintview.js.map