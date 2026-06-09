// THE SPRINT-BAR SLICE (strangled from penelope.js — sprint-strangle-the-monolith-now).
// The lens chips at the top of the board: each sprint is a lure, and clicking one picks
// the lens to read the board by. Same shape as topology.ts/card.ts: the PURE strings
// (the chip className, the chip innerHTML, the short-name derivation) live in
// compiler-checked functions an equiv harness proves byte-identical to the monolith; the
// thin DOM shell wires the impure click/dblclick handlers (setLens/api/load) handed across
// the seam. Neither side imports the other.

import { escapeHtml } from "./fit.js";

// ── the data a chip reads ─────────────────────────────────────────────────────
export interface Sprint {
  readonly slug: string;
  readonly content?: string;
  readonly is_current?: boolean;
  readonly grieving?: number;
}

/** The {mode, sprint} lens the board is read by. `sprint` is the active slug when mode==="sprint". */
export interface Lens {
  readonly mode: string;
  readonly sprint?: string;
}

// ── the pure model (the equiv-provable part) ──────────────────────────────────

/** Short chip name: drop the "Sprint: " prefix and the "— gloss" tail, so a chip reads
 *  "The Graph Reads True" not the full sentence. Verbatim from the monolith (r36). */
export function sprintShortName(content: string): string {
  let s = (content || "").replace(/^Sprint:\s*/i, "");
  const dash = s.search(/\s[—–-]\s/);
  if (dash > 0) s = s.slice(0, dash);
  return s.trim().slice(0, 28) || content;
}

/** A sprint chip's className — byte-identical to the monolith: base + current + active.
 *  Active when the lens is in sprint-mode AND its slug matches this chip. */
export function sprintChipClass(s: Sprint, lens: Lens): string {
  return "sb-sprint" + (s.is_current ? " current" : "")
    + (lens.mode === "sprint" && lens.sprint === s.slug ? " active" : "");
}

/** A sprint chip's innerHTML — the escaped short name + optional grieve candle, verbatim. */
export function sprintChipHtml(s: Sprint): string {
  return escapeHtml(sprintShortName(s.content || s.slug))
    + (s.grieving && s.grieving > 0 ? `<span class="grieve" title="grieving · requires reflow">🕯</span>` : "");
}

// ── the impure deps handed in across the seam ─────────────────────────────────
export interface SprintBarDeps {
  readonly api: (path: string, opts?: RequestInit) => Promise<unknown>;
  readonly load: () => void;
  /** pick the sprint lens: what `LENS = {mode:'sprint',sprint:slug}; setLensButtons(); load()` did. */
  readonly setLens: (slug: string) => void;
  /** toggle the .sb-lens / .sb-sprint active classes to match the lens (what setLensButtons did). */
  readonly refreshLensButtons: () => void;
}

// ── the DOM shell (thin, impure) ──────────────────────────────────────────────

/** Render the sprint bar into `wrap`. Builds a chip per sprint using the pure fns and wires
 *  the click (pick lens) / dblclick (make current) handlers via deps. Mirrors the monolith's
 *  renderSprintBar exactly except it takes wrap + data + deps instead of reading globals. */
export function renderSprintBar(
  wrap: HTMLElement,
  sprints: ReadonlyArray<Sprint>,
  lens: Lens,
  deps: SprintBarDeps,
): void {
  wrap.innerHTML = "";
  sprints.forEach((s) => {
    const b = document.createElement("button");
    b.className = sprintChipClass(s, lens);
    b.title = s.content || s.slug;
    b.innerHTML = sprintChipHtml(s);
    b.onclick = (): void => { deps.setLens(s.slug); };
    b.ondblclick = async (e): Promise<void> => {
      e.stopPropagation();
      await deps.api(`/sprints/${s.slug}/current`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
      deps.load();
    };
    wrap.appendChild(b);
  });
}

/** Toggle the lens/sprint button active classes to match `lens` — the monolith's setLensButtons.
 *  Pure-ish DOM toggling, no model; exported so main.ts can mount it as deps.refreshLensButtons. */
export function setLensButtons(lens: Lens): void {
  document.querySelectorAll<HTMLElement>(".sb-lens").forEach((b) =>
    b.classList.toggle("active", b.dataset.lens === lens.mode));
  document.querySelectorAll<HTMLElement>(".sb-sprint").forEach((b) => b.classList.remove("active"));
}
