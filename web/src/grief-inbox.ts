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
//
// `resolved_into` is the LINEAGE read (PHILOSOPHY.md §5: a hamartia's Remainder is
// "what the successor divides into — generative, not a closed loss"). NULL/absent =
// the miss is still OPEN (in the active triage pile). Non-null = the miss was
// METABOLIZED: the slug (or short name) of the story/bugfix it BECAME. We READ this
// at prehension and render the lineage — "✓ became <resolver>" — so a rested miss is
// legible as a transformed thing, not an erased one. The view never STAMPS it.
export interface RemainderRow {
  readonly slug: string;
  readonly content: string;
  readonly reported_by?: string | null;
  readonly backlog?: string | null;
  readonly phase?: string | null;
  readonly resolved_into?: string | null;
  /** `confirmed_by` (read live from hit.confirms, never stored): the slug of the most
   *  recent HIT that confirms this miss landed. A non-null value on an OPEN miss means
   *  "confirmed by a hit — READY TO REST", NOT resolved. The miss stays open until a
   *  HUMAN declares what it became (rem-panel-newcomer-hallie-substance-process-2): a
   *  read is not a write, and the machine never rests a human's grief for her. */
  readonly confirmed_by?: string | null;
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
  /** The successor this miss DIVIDED INTO — a Slug when metabolized, null when open.
   *  Read as an occasion-identity (the resolver is itself a node in the graph), so a
   *  non-visual agent can walk "this miss → that fix" in the ontology's own words. */
  readonly resolvedInto: Slug | null;
}

/** Recognize a raw API row as a Remainder (the one sanctioned crossing). */
export function asRemainder(r: RemainderRow): Remainder {
  return {
    slug: asSlug(r.slug),
    content: r.content,
    reporter: getSociety(r.reported_by),
    backlog: r.backlog ?? null,
    phase: asPhase(r.phase),
    resolvedInto: r.resolved_into ? asSlug(r.resolved_into) : null,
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

// ── the lineage read: open misses vs metabolized (rested) ones ──────────────
/** Is this miss RESTED? A non-empty `resolved_into` means it was metabolized — it
 *  divided into a successor. Empty/null/whitespace = still OPEN (the real inbox).
 *  Pure, total, read-only. */
export function isRested<R extends { readonly resolved_into?: string | null }>(
  r: R,
): boolean {
  return typeof r.resolved_into === "string" && r.resolved_into.trim().length > 0;
}

/** Split the misses into [open, rested] WITHOUT reordering within each side (the
 *  open list stays in input order so groupByReporter is fed exactly as before, and
 *  the equiv harness's faithfulness is untouched). The OPEN misses lead; the rested
 *  ones settle into a secondary section. Pure. */
export function partitionByRest<R extends { readonly resolved_into?: string | null }>(
  rems: ReadonlyArray<R>,
): { open: R[]; rested: R[] } {
  const open: R[] = [];
  const rested: R[] = [];
  rems.forEach((r) => (isRested(r) ? rested : open).push(r));
  return { open, rested };
}

/** The resolver's SHORT name for the "became X" lineage. The backend hands us a slug
 *  (or already-short name); we trim a leading kind-prefix ("story:Foo" → "Foo") and an
 *  em/en-dash gloss tail ("Foo — the long gloss" → "Foo") so the lineage reads as a
 *  name, not a sentence. Mirrors the spirit of sprintShortName but stays self-contained
 *  (the monolith's helper isn't across the seam). Pure. */
export function resolverShortName(resolvedInto: string): string {
  let s = resolvedInto.trim();
  const colon = s.indexOf(":");
  if (colon > 0 && colon < 16) s = s.slice(colon + 1);     // drop a "kind:" prefix
  const dash = s.search(/\s[—–-]\s/);
  if (dash > 0) s = s.slice(0, dash);                       // drop a " — gloss" tail
  s = s.trim();
  return s.length > 0 ? s : resolvedInto.trim();
}

// ── the rested-section markup (NEW; additive, not on the equiv-proven path) ──
/** The rested-section header HTML. Collapsible <details>/<summary> so the OPEN misses
 *  lead and the metabolized ones settle, present-but-folded — grief made legible as a
 *  becoming, not erased. Reuses the .gi-done salt color for the "metabolized" voice. */
export function restedSectionHeadHtml(restedCount: number): string {
  return `<h2><span class="dot"></span>Rested (metabolized misses)`
    + `<span class="count">${restedCount}</span></h2>`
    + `<p class="gi-rested-note">These misses didn't vanish — each <b>became</b> its `
    + `successor. Read the lineage; don't bury it.</p>`;
}

/** One rested miss, rendered SETTLED: dimmed + struck content, a ✓ marker, and the
 *  "became <resolver>" lineage. Inline styling carries the rested treatment so it
 *  reads as settled even without a CSS edit (this module may not touch the stylesheet).
 *  The resolver name is escaped; `resolvedInto` is assumed non-empty (gate with
 *  isRested upstream). Byte-stable so the test can pin it. */
export function restedRemainderHtml(rem: RemainderRow): string {
  const resolver = resolverShortName(rem.resolved_into ?? "");
  return `<div class="gi-rested" style="opacity:.62;padding:6px 2px;border-bottom:1px solid rgba(9,30,66,.06)">`
    + `<span class="gi-rested-mark" style="color:var(--phase-salt,#5e6c84);font-weight:700" title="metabolized">✓</span> `
    + `<span class="gi-rested-content" style="text-decoration:line-through;color:#5e6c84">${escapeHtml(rem.content)}</span> `
    + `<span class="gi-became" style="color:var(--phase-salt,#5e6c84);font-weight:600">became ${escapeHtml(resolver)}</span>`
    + `</div>`;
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

  // The seam may hand us OPEN-only remainders (legacy) or the full list including the
  // metabolized ones (once /remainders threads resolved_into). Partition by the lineage
  // read so the OPEN misses lead the active triage pile, and the RESTED ones settle into
  // a secondary, collapsed section — read-at-prehension, never restamped.
  const rems = state.remainders || [];
  const { open, rested } = partitionByRest(rems);
  const openCount = open.length;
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

  if (!open.length) {
    const e = document.createElement("div");
    e.className = "empty";
    e.textContent = "— no open misses —";
    cardsWrap.appendChild(e);
  } else {
    groupByReporter(open).forEach(([reporter, group]) => {
      const sub = document.createElement("div");
      sub.className = "gi-group-head";
      sub.innerHTML = groupHeadHtml(reporter, group.length);
      cardsWrap.appendChild(sub);
      group.forEach((rem) => cardsWrap.appendChild(remainderCard(rem)));
    });
  }

  remLane.appendChild(cardsWrap);
  board.appendChild(remLane);

  // ── the RESTED section: metabolized misses, present-but-settled, after the open
  //    pile so the real inbox leads. Collapsed <details> — the lineage is there to
  //    read ("✓ became X"), not buried. Only mounts when there's a rested miss to show.
  if (rested.length) {
    const restedLane = document.createElement("details");
    restedLane.className = "lane lane-remainder gi-rested-section";
    const summary = document.createElement("summary");
    summary.innerHTML = restedSectionHeadHtml(rested.length);
    restedLane.appendChild(summary);
    const restedWrap = document.createElement("div");
    restedWrap.className = "cards gi-rested-cards";
    rested.forEach((rem) => {
      const card = document.createElement("div");
      card.innerHTML = restedRemainderHtml(rem);
      restedWrap.appendChild(card.firstElementChild ?? card);
    });
    restedLane.appendChild(restedWrap);
    board.appendChild(restedLane);
  }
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
