// THE GRIEF INBOX, strangled out of penelope.js renderLanes(). The by-state view's
// real, UNIQUE job (judged via the stakeholder panel → option a): NOT a second Board,
// but the raw remainder-misses made triageable — "this doesn't work right," with a
// place to act (promote → fix, or defer → New Jersey). Grief made legible.
//
// What leaves the monolith here is the PURE decision logic — what counts as open, how
// many are already metabolized, how the misses GROUP (by reporter, most-misses-first),
// and the exact head/group-head markup. Those are byte-identical to the original (proven
// by an old-vs-new harness, see grief-inbox.equiv test). The DOM-append shell stays thin
// and the monolith hands off across the seam (window.PenelopeGriefInbox), exactly like
// the traversal slice (window.PenelopeTraversal) — neither side imports the other.
//
// Ontology grounding (ontology.ts): a remainder is an OCCASION, named by a Slug. A
// reporter is a SOCIETY — a distinct perceiving subject / observer-line; grouping by
// reporter is reading the misses THROUGH each frame. A remainder's phase is a Phase.
import { escapeHtml } from "./fit.js";
import { asSlug, getSociety, asPhase } from "./ontology.js";
/** Recognize a raw API row as a Remainder (the one sanctioned crossing). */
export function asRemainder(r) {
    return {
        slug: asSlug(r.slug),
        content: r.content,
        reporter: getSociety(r.reported_by),
        backlog: r.backlog ?? null,
        phase: asPhase(r.phase),
    };
}
/** The metabolized-count read off remainderStats. Mirrors the monolith exactly:
 *  `(STATE.remainderStats && STATE.remainderStats.resolved) || null` — a 0 reads as
 *  null too (falsy), so the "already metabolized" line is shown only when there is
 *  real work done to show. Pure. */
export function metabolizedCount(stats) {
    return (stats && stats.resolved) || null;
}
// ── grouping: the de-walling read (most-misses-first, by perceiving subject) ──
/** Group the open misses by REPORTER — each is a distinct perceiving subject. This
 *  de-walls the flat backlog list and surfaces the hygiene seam (whose misses are
 *  work vs reflection) WITHOUT judging which are noise — that reclassify stays a
 *  taste call. Returned as ordered [reporter, group] pairs, most misses first.
 *
 *  Faithful to the monolith: anon-key is `r.reported_by || "anon"` (empty string
 *  folds to "anon"); the sort is a stable descending-by-count (b.length - a.length),
 *  and within a group the misses keep their input order (insertion). Pure. */
export function groupByReporter(rems) {
    const byReporter = {};
    rems.forEach((r) => {
        const k = r.reported_by || "anon";
        (byReporter[k] || (byReporter[k] = [])).push(r);
    });
    return Object.entries(byReporter).sort((a, b) => b[1].length - a[1].length);
}
// ── the exact markup (byte-identical to renderLanes) ────────────────────────
/** The inbox header HTML. Byte-identical to the monolith's `head.innerHTML`. */
export function inboxHeadHtml(openCount, metabolized) {
    return `<h2>🕯 Grief Inbox</h2>`
        + `<p>The raw misses — “this doesn’t work right.” <b>${openCount} open</b>`
        + (metabolized != null ? ` · <span class="gi-done">${metabolized} already metabolized</span>` : ``)
        + `. Promote a miss into a fix, or defer it to New Jersey. (Aims live on the <b>Board</b>.)</p>`;
}
/** The remainder-lane header HTML. Byte-identical to the monolith's `remLane.innerHTML`. */
export function laneHeadHtml(openCount) {
    return `<h2><span class="dot"></span>Remainders (raw misses)<span class="count">${openCount}</span></h2>`;
}
/** A per-reporter group sub-header HTML. Byte-identical to the monolith's `sub.innerHTML`. */
export function groupHeadHtml(reporter, count) {
    return `<span class="gi-reporter">${escapeHtml(reporter)}</span>`
        + `<span class="gi-group-count">${count}</span>`;
}
/** Render the Grief Inbox into `board`, reproducing renderLanes()'s DOM exactly.
 *  `composer` and `remainderCard` are the monolith's own builders (still its lane),
 *  passed across the seam so this module never reaches into them. */
export function renderGriefInbox(board, state, composer, remainderCard) {
    board.innerHTML = "";
    const rems = state.remainders || [];
    const openCount = rems.length;
    const metabolized = metabolizedCount(state.remainderStats);
    const head = document.createElement("div");
    head.className = "grief-inbox-head";
    head.innerHTML = inboxHeadHtml(openCount, metabolized);
    board.appendChild(head);
    const remLane = document.createElement("div");
    remLane.className = "lane lane-remainder";
    remLane.innerHTML = laneHeadHtml(openCount);
    const cardsWrap = document.createElement("div");
    cardsWrap.className = "cards";
    // composer FIRST — recording a fresh miss shouldn't mean scrolling past every old
    // one. The place to ACT sits at the top, where the eye lands.
    cardsWrap.appendChild(composer());
    if (!rems.length) {
        const e = document.createElement("div");
        e.className = "empty";
        e.textContent = "— no open misses —";
        cardsWrap.appendChild(e);
    }
    else {
        groupByReporter(rems).forEach(([reporter, group]) => {
            const sub = document.createElement("div");
            sub.className = "gi-group-head";
            sub.innerHTML = groupHeadHtml(reporter, group.length);
            cardsWrap.appendChild(sub);
            group.forEach((rem) => cardsWrap.appendChild(remainderCard(rem)));
        });
    }
    remLane.appendChild(cardsWrap);
    board.appendChild(remLane);
}
window.PenelopeGriefInbox = {
    render: renderGriefInbox,
};
//# sourceMappingURL=grief-inbox.js.map