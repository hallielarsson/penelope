// THE AIM-BOARD SLICE (strangled from penelope.js — sprint-strangle-the-monolith-now).
// The kanban-ish aim board: AIM_COLS columns (Backlog / Up Next / In Progress) where each
// column is an AIM a story leans toward, and dragging a card across columns re-aims it.
// Same discipline as topology.ts: the PURE innerHTML string (the column head + gloss, with
// gloss/why escaped exactly as the monolith did) lives in a compiler-checked function an
// equiv harness proves byte-identical; the thin DOM shell wires the impure handlers (why
// toggle, dragover/leave, drop → POST /stories/{slug}/aim) and the aimCard dep handed across
// the seam. AIM_COLS is pure config, copied faithfully. Neither side imports the other.

import { escapeHtml } from "./fit.js";

// ── the column config (faithful copy of the monolith's const AIM_COLS) ────────
export interface AimCol {
  readonly key: string;
  readonly label: string;
  readonly gloss: string;
  readonly why: string;
}

export const AIM_COLS: ReadonlyArray<AimCol> = [
  { key: "backlog",     label: "Backlog",
    gloss: "Not aimed at any sprint yet. Drag a card onto a sprint to aim it.",
    why: "This isn't a status — it's stories no sprint is luring toward yet." },
  { key: "up_next",     label: "Up Next",
    gloss: "Aimed at a future sprint (on deck).",
    why: "‘Up Next’ = a card the next sprint plans. Dragging it here re-aims it — a real move, not a label." },
  { key: "in_progress", label: "In Progress",
    gloss: "Aimed at the current sprint (the active lure).",
    why: "Columns are AIMS, not statuses. ‘In Progress’ = planned by the current sprint. Active/Blocked/Done are computed from what each card leans on — you can’t drag a card to ‘Done’; Done is earned when a commit perishes for it." },
];

// ── the pure model ───────────────────────────────────────────────────────────

/** A column's head innerHTML — the `<h2>` (label + count + why-button) followed by the
 *  `.col-gloss` div (gloss + `<em>why</em>`, both escaped). Byte-identical to the monolith's
 *  inline template; the count is the card count for the column. */
export function aimColHeadHtml(col: AimCol, count: number): string {
  return `<h2>${col.label}<span class="count">${count}</span>`
    + `<button class="why" title="why?">?</button></h2>`
    + `<div class="col-gloss">${escapeHtml(col.gloss)} <em>${escapeHtml(col.why)}</em></div>`;
}

// ── the data the board reads (the /board columns shape) ───────────────────────
export type AimBoardColumns = Record<string, ReadonlyArray<unknown>>;

/** The impure deps the board needs, handed in across the seam. */
export interface AimBoardDeps {
  readonly api: (path: string, opts?: RequestInit) => Promise<unknown>;
  readonly load: () => void;
  /** the BIG monolith card builder — stays in the monolith, handed in here. */
  readonly aimCard: (card: unknown) => HTMLElement;
}

// ── the DOM shell (thin, impure) ─────────────────────────────────────────────

/** Render the aim board into `board`, one `.aimcol` per AIM_COLS entry. `columns` is the
 *  /board columns map (key → cards). Clears `board` first, same as the monolith. */
export function renderAimBoard(board: HTMLElement, columns: AimBoardColumns, deps: AimBoardDeps): void {
  board.innerHTML = "";
  AIM_COLS.forEach((col) => {
    const cards = columns[col.key] || [];
    const el = document.createElement("div");
    el.className = "aimcol";
    el.dataset["col"] = col.key;
    el.innerHTML = aimColHeadHtml(col, cards.length);
    const cardsWrap = document.createElement("div");
    cardsWrap.className = "cards";
    cards.forEach((c) => cardsWrap.appendChild(deps.aimCard(c)));
    el.appendChild(cardsWrap);
    const whyBtn = el.querySelector(".why");
    if (whyBtn) {
      (whyBtn as HTMLElement).onclick = (e): void => {
        e.stopPropagation();
        el.classList.toggle("show-why");
      };
    }
    el.ondragover = (e): void => {
      e.preventDefault();
      el.classList.add("dragover");
    };
    el.ondragleave = (): void => {
      el.classList.remove("dragover");
    };
    el.ondrop = async (e): Promise<void> => {
      e.preventDefault();
      el.classList.remove("dragover");
      const slug = e.dataTransfer?.getData("text/plain");
      if (!slug) return;
      await deps
        .api(`/stories/${slug}/aim`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ column: col.key }),
        })
        .catch((err: Error) => alert("Can't aim there: " + err.message));
      deps.load();
    };
    board.appendChild(el);
  });
}
