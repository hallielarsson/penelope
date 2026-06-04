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
import { type Slug, asSlug, type Society, getSociety, type Phase, asPhase } from "./ontology.js";

// ── the data shapes, as the monolith hands them across ──────────────────────
// A remainder as the /remainders read delivers it. `reported_by` is the perceiving
// subject (read as a Society below); `backlog` is the defer-tier tag; `phase` is the
// occasion's inertia (read, not stored). Optional fields are honestly optional.
export interface RemainderRow {
  readonly slug: string;
  readonly content: string;
  readonly reported_by?: string | null;
  readonly backlog?: string | null;
  readonly phase?: string | null;
}

/** A remainder recognized into the ontology: its identity is a Slug, the reporter a
 *  Society (the unframed/anon reading when absent), the phase a real Phase. The view
 *  doesn't need this richer read to render, but exposing it keeps the seam honest —
 *  a non-visual agent can ask "whose miss, how settled?" in the ontology's own words. */
export interface Remainder {
  readonly slug: Slug;
  readonly content: string;
  readonly reporter: Society | null;
  readonly backlog: string | null;
  readonly phase: Phase;
}

/** Recognize a raw API row as a Remainder (the one sanctioned crossing). */
export function asRemainder(r: RemainderRow): Remainder {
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
export function metabolizedCount(
  stats: { readonly resolved?: number | null } | null | undefined,
): number | null {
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
export function groupByReporter<R extends { readonly reported_by?: string | null }>(
  rems: ReadonlyArray<R>,
): Array<[string, R[]]> {
  const byReporter: Record<string, R[]> = {};
  rems.forEach((r) => {
    const k = r.reported_by || "anon";
    (byReporter[k] ||= []).push(r);
  });
  return Object.entries(byReporter).sort((a, b) => b[1].length - a[1].length);
}

// ── the exact markup (byte-identical to renderLanes) ────────────────────────
/** The inbox header HTML. Byte-identical to the monolith's `head.innerHTML`. */
export function inboxHeadHtml(openCount: number, metabolized: number | null): string {
  return `<h2>🕯 Grief Inbox</h2>`
    + `<p>The raw misses — “this doesn’t work right.” <b>${openCount} open</b>`
    + (metabolized != null ? ` · <span class="gi-done">${metabolized} already metabolized</span>` : ``)
    + `. Promote a miss into a fix, or defer it to New Jersey. (Aims live on the <b>Board</b>.)</p>`;
}

/** The remainder-lane header HTML. Byte-identical to the monolith's `remLane.innerHTML`. */
export function laneHeadHtml(openCount: number): string {
  return `<h2><span class="dot"></span>Remainders (raw misses)<span class="count">${openCount}</span></h2>`;
}

/** A per-reporter group sub-header HTML. Byte-identical to the monolith's `sub.innerHTML`. */
export function groupHeadHtml(reporter: string, count: number): string {
  return `<span class="gi-reporter">${escapeHtml(reporter)}</span>`
    + `<span class="gi-group-count">${count}</span>`;
}

// ── the thin DOM shell ──────────────────────────────────────────────────────
// The monolith keeps ownership of composer() and remainderCard() (other agents'
// lane), so the shell takes them as callbacks. Everything ABOVE this line is pure
// and proven; below is the same append-sequence renderLanes ran, now reading its
// decisions from the typed functions.

export interface GriefInboxState {
  readonly remainders?: ReadonlyArray<RemainderRow> | null;
  readonly remainderStats?: { readonly resolved?: number | null } | null;
}

/** Render the Grief Inbox into `board`, reproducing renderLanes()'s DOM exactly.
 *  `composer` and `remainderCard` are the monolith's own builders (still its lane),
 *  passed across the seam so this module never reaches into them. */
export function renderGriefInbox(
  board: HTMLElement,
  state: GriefInboxState,
  composer: () => Node,
  remainderCard: (rem: RemainderRow) => Node,
): void {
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
  } else {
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

// ── the seam: window.PenelopeGriefInbox ─────────────────────────────────────
// The monolith's renderLanes() prefers this when present and falls back to its own
// body otherwise (so an un-wired seam never breaks the live app). Self-mounts on load.

interface GriefInboxGlobal {
  render(
    board: HTMLElement,
    state: GriefInboxState,
    composer: () => Node,
    remainderCard: (rem: RemainderRow) => Node,
  ): void;
}

declare global {
  interface Window {
    PenelopeGriefInbox?: GriefInboxGlobal;
  }
}

window.PenelopeGriefInbox = {
  render: renderGriefInbox,
};
