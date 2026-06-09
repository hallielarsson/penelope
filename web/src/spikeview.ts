// THE SPIKE-VIEW SLICE (strangled from penelope.js — sprint-strangle-the-monolith-now).
// The "⊹ One-table grammar" muslin view: every occasion in ONE table, modality READ at the
// prehension and never stored. Rows fetched from /spike/board are grouped by role (read live
// off edges, contested first) and laid into lanes of per-occasion cards whose chips (phase,
// yield, contested, landings, openmiss, density) are all computed readings, not columns.
//
// The split is the strangler discipline (like standup.ts / topology.ts): the PURE string
// builders — the head block, a role lane, the observer buttons, the empty/error states — live
// in compiler-checked functions a node harness proves byte-identical to the old monolith. The
// thin DOM shell wires the impure deps (api fetch, openDrawer) and the observer-toggle (which
// re-reads the SAME board through a different line via setObserver). SPIKE_OBSERVER itself is
// mutable state that stays in the monolith and is handed in as `observer`; the slice never
// owns it. Neither side imports the other — penelope.js calls window.PenelopeSpikeView.*.

import { escapeHtml } from "./fit.js";

// ── pure config (the slice owns these — they never mutate) ────────────────────
/** The observers a board can be read AS, in button order — verbatim from the monolith. */
export const SPIKE_OBSERVERS: ReadonlyArray<string> = ["hallie", "claude", "newcomer"];

/** The role lanes, in render order (contested first — it glows) — verbatim. */
export const SPIKE_ROLE_ORDER: ReadonlyArray<string> = ["contested", "miss", "landing", "lure", "held"];

/** The per-role gloss shown in each lane header — verbatim from the monolith. */
export const SPIKE_ROLE_GLOSS: Readonly<Record<string, string>> = {
  contested: "landed-on AND still felt as a miss — the contest the old grammar laundered into a calm 'landing'. It glows here.",
  miss: "an open felt-miss — grief still live, not yet divided into a successor.",
  landing: "a hit lands on it — including, now, landing on a remainder (Hit-on-a-miss, unsayable in the old schema).",
  lure: "prehended-toward — a live aim reaches for it.",
  held: "merely held alive — no stronger relation reads off its edges yet.",
};

// ── the row shape the view reads (the /spike/board occasion) ──────────────────
export interface SpikeRow {
  role: string;
  slug: string;
  content?: string;
  phase?: string;
  yield_score?: number;
  contested?: boolean;
  landings?: number;
  open_misses?: number;
  density?: number;
}

// ── pure model: grouping (read live off rows) ─────────────────────────────────
/** Group rows by their (live-read) role. Mirrors the monolith's `rows.forEach(r =>
 *  (byRole[r.role] ||= []).push(r))` exactly — insertion order preserved per role. */
export function groupByRole(rows: ReadonlyArray<SpikeRow>): Record<string, SpikeRow[]> {
  const byRole: Record<string, SpikeRow[]> = {};
  rows.forEach((r) => { (byRole[r.role] ||= []).push(r); });
  return byRole;
}

/** The " contested:N · miss:N · …" counts string, in SPIKE_ROLE_ORDER — verbatim. */
export function roleCountsStr(byRole: Record<string, SpikeRow[]>): string {
  return SPIKE_ROLE_ORDER.map((k) => `${k}:${(byRole[k] || []).length}`).join(" · ");
}

// ── pure model: the head block ────────────────────────────────────────────────
/** The observer buttons innerHTML (one per SPIKE_OBSERVERS, active = current) — verbatim. */
export function observerButtonsHtml(observer: string): string {
  return SPIKE_OBSERVERS.map((o) =>
    `<button class="sv-obs${o === observer ? " active" : ""}" data-obs="${o}">${o}</button>`).join("");
}

/** The `.grief-inbox-head.spikeview-head` block: the h2, the prose, the observer buttons, and
 *  the contested flag (present-tense ⚠ when contestedN>0, the muted "none" line otherwise).
 *  `roleCounts` is the precomputed counts string. Transcribed verbatim from the monolith. */
export function spikeHeadHtml(observer: string, roleCounts: string, contestedN: number): string {
  const obsBtns = observerButtonsHtml(observer);
  return `<div class="grief-inbox-head spikeview-head">`
    + `<h2>⊹ One-table grammar <span class="spikeview-sub">— every occasion in one table; modality READ at the prehension, never stored</span></h2>`
    + `<p>The same plan as the Board, said in the new grammar: a story, a miss, and a hit are all <b>occasions</b> (the FK wall is gone). `
    + `Role, phase, yield, contested — all <b>read live from the edges</b>, not columns. <span class="spikeview-counts">${escapeHtml(roleCounts)}</span></p>`
    + `<div class="sv-observer"><span class="sv-obs-label">read this board as:</span> ${obsBtns}`
    + ` <span class="sv-obs-note">phase is frame-relative — the same occasion reads a different phase to a different line. (One stored phase column could never.)</span></div>`
    + (contestedN
        ? `<p class="spikeview-contested-flag">⚠ <b>${contestedN} contested</b> — a fix landed AND it is still felt as a miss. The old grammar laundered this into a serene 'landing'. Here it glows.</p>`
        : `<p class="spikeview-contested-flag none">no contested nodes in the current plan — but the grammar can say it (see the acceptance test).</p>`)
    + `</div>`;
}

// ── pure model: a role lane ───────────────────────────────────────────────────
/** The truncation limit for a role's lane (held → 40, every other role → 200) — verbatim. */
export function laneLimit(role: string): number {
  return role === "held" ? 40 : 200;
}

/** One occasion card's innerHTML (the `.sv-occ` div with all its chips: phase, yield,
 *  contested, landings, openmiss, density). The chip conditionals are transcribed exactly —
 *  including the yield truthiness `(yield_score === 0 || yield_score) ? yield_score : "—"`
 *  (0 stays 0, a number stays itself, missing/null/NaN → "—"). */
export function occCardHtml(role: string, r: SpikeRow): string {
  const phase = escapeHtml(r.phase || "—");
  const yld = (r.yield_score === 0 || r.yield_score) ? r.yield_score : "—";
  return `<div class="sv-occ sv-occ-${role}" data-slug="${escapeHtml(r.slug)}" tabindex="0" role="listitem"`
    + ` aria-label="${escapeHtml(role)}: ${escapeHtml((r.content || r.slug).slice(0, 80))} — phase ${phase}, yield ${yld}">`
    + `<span class="sv-occ-content">${escapeHtml((r.content || r.slug).slice(0, 110))}</span>`
    + `<span class="sv-occ-meta">`
    + `<span class="sv-chip sv-phase-${phase}">${phase}</span>`
    + `<span class="sv-chip sv-yield" title="yield (computed, never stored)">yield ${yld}</span>`
    + (r.contested ? `<span class="sv-chip sv-contested-chip" title="landings=${r.landings} open_misses=${r.open_misses}">⚠ contested</span>` : ``)
    + (r.landings ? `<span class="sv-chip sv-landings">▲${r.landings}</span>` : ``)
    + (r.open_misses ? `<span class="sv-chip sv-openmiss">▽${r.open_misses}</span>` : ``)
    + `<span class="sv-chip sv-density" title="live prehensions holding it">·${r.density}</span>`
    + `</span></div>`;
}

/** The `.lane.sv-role-lane` block for one role: header (dot + role + count + gloss) plus the
 *  per-occasion cards (clipped to the lane limit) and a "… +N more" line when truncated.
 *  Returns "" when the group is empty/absent — the monolith's early `return`. Verbatim. */
export function roleLaneHtml(role: string, group: ReadonlyArray<SpikeRow> | undefined): string {
  if (!group || !group.length) return "";
  const limit = laneLimit(role);
  let html = `<div class="lane sv-role-lane sv-role-${role}">`
    + `<h2><span class="dot"></span>${role}<span class="count">${group.length}</span>`
    + `<span class="sv-role-gloss">${escapeHtml(SPIKE_ROLE_GLOSS[role] || "")}</span></h2>`
    + `<div class="cards sv-occ-cards">`;
  group.slice(0, limit).forEach((r) => { html += occCardHtml(role, r); });
  if (group.length > limit)
    html += `<div class="sv-more">… +${group.length - limit} more ${escapeHtml(role)} (truncated for legibility)</div>`;
  html += `</div></div>`;
  return html;
}

// ── pure model: the honest-empty + error states ───────────────────────────────
/** The loading placeholder the shell shows before the fetch — verbatim. */
export function loadingHtml(): string {
  return `<div class="sv-loading">reading the one-table grammar…</div>`;
}

/** The error state when /spike/board is unreachable (honest empty, not a crash) — verbatim. */
export function unreachableHtml(err: unknown): string {
  return `<div class="empty">the spike grammar is not reachable (honest empty). ${escapeHtml(String(err))}</div>`;
}

/** The honest-empty state when the schema is absent/empty for this role — verbatim. */
export function emptyHtml(): string {
  return `<div class="grief-inbox-head"><h2>⊹ One-table grammar</h2>`
    + `<p>The spike schema is absent or empty from this role — <b>honest empty</b>, not an error. The live tool is unaffected.</p></div>`;
}

/** The full board innerHTML (head + every non-empty role lane), assembled from the pure
 *  builders. The shell sets root.innerHTML to this; the equiv harness proves it byte-identical. */
export function boardHtml(rows: ReadonlyArray<SpikeRow>, observer: string): string {
  const byRole = groupByRole(rows);
  const roleCounts = roleCountsStr(byRole);
  const contestedN = (byRole.contested || []).length;
  let html = spikeHeadHtml(observer, roleCounts, contestedN);
  SPIKE_ROLE_ORDER.forEach((role) => { html += roleLaneHtml(role, byRole[role]); });
  return html;
}

// ── the impure deps handed in across the seam ─────────────────────────────────
export interface SpikeViewDeps {
  /** the monolith's api() — fetches /spike/board. */
  readonly api: (path: string, opts?: RequestInit) => Promise<unknown>;
  /** the monolith's openDrawer(slug) — clicking an occasion opens the shared drawer. */
  readonly openDrawer: (slug: string) => void;
}

// ── the DOM shell (thin, impure) ──────────────────────────────────────────────
/** Render the spike view into `root`. `observer` is the current SPIKE_OBSERVER (mutable state
 *  that lives in the monolith); `setObserver(newObs)` is the monolith's hook that updates that
 *  state and re-renders. The shell fetches, builds the html from the pure fns, sets innerHTML,
 *  and wires the observer-toggle (→ setObserver) and the occasion click (→ deps.openDrawer). */
export async function renderSpikeView(
  root: HTMLElement,
  observer: string,
  deps: SpikeViewDeps,
  setObserver: (obs: string) => void,
): Promise<void> {
  root.innerHTML = loadingHtml();
  let rows: unknown;
  try {
    // plan_only: keep the muslin to the live plan; the spike_test fixtures (ct-*/nv-*/
    // h*/c*) are the acceptance test's society, not the plan's — they stay in spike but
    // aren't this view's subject (rem-spike-view-fixture-pollution).
    rows = await deps.api(`/spike/board?observer=${encodeURIComponent(observer)}&plan_only=true`);
  } catch (e) {
    root.innerHTML = unreachableHtml(e);
    return;
  }
  if (!Array.isArray(rows) || !rows.length) {
    root.innerHTML = emptyHtml();
    return;
  }

  root.innerHTML = boardHtml(rows as SpikeRow[], observer);
  // observer toggle: re-read the SAME board through a different line.
  root.querySelectorAll<HTMLElement>(".sv-obs").forEach((b) => {
    b.onclick = (): void => { setObserver(b.dataset.obs as string); };
  });
  // clicking an occasion opens the existing drawer (the slug is shared across grammars).
  root.querySelectorAll<HTMLElement>(".sv-occ").forEach((c) => {
    c.onclick = (): void => deps.openDrawer(c.dataset.slug as string);
  });
}
