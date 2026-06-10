// THE STAND UP SLICE (strangled from penelope.js — sprint-strangle-the-monolith-now).
// The Trello-legible stand-up board, worked backward from the ritual: four columns
// (Done / Blocked / Doing / Next), each a COMPUTED READING of edges; cards draggable;
// a drop opens a pending BECOMING-SLOT (fill the act → commit, or cancel → snap back) so
// the drag never lies about a status. Grouped flat or by-person (swimlanes).
//
// The split is the strangler discipline (like card.ts / fit.ts): the PURE model — the
// column spec, the col-head innerHTML, the slot's field/verb/act per column, the block
// tag — lives in compiler-checked functions a node harness proves byte-identical to the
// old monolith. The DOM shell below is a thin mount that wires the impure deps (api,
// load, the shared card renderer) handed in across the seam. penelope.js keeps running;
// when it wants the stand-up it calls window.PenelopeStandup.* — neither side imports the
// other.

import { escapeHtml } from "./fit.js";

// ── the column spec (pure) ───────────────────────────────────────────────────
export interface StandupCol {
  readonly key: "done" | "blocked" | "doing" | "next";
  readonly label: string;
  readonly hint: string;
  readonly dot: string;
}
/** The four stand-up columns, in render order — verbatim from the monolith. */
export const STANDUP_COLS: ReadonlyArray<StandupCol> = [
  { key: "done", label: "Done", hint: "signed off since last", dot: "done" },
  { key: "blocked", label: "Blocked", hint: "waiting on a dep or a sign-off", dot: "blocked" },
  { key: "doing", label: "Doing", hint: "assigned, in flight", dot: "doing" },
  { key: "next", label: "Next", hint: "do-able, not started", dot: "next" },
];

/** The col-head innerHTML, byte-identical to the monolith's template. `compact` drops
 *  the hint (the per-person swimlane uses compact columns). */
export function colHeadHtml(c: StandupCol, count: number, compact: boolean): string {
  return (
    `<div class="su-col-head"><span class="su-dot su-dot-${c.dot}"></span>` +
    `${c.label}<span class="su-col-count">${count}</span>` +
    (compact ? "" : `<span class="su-col-hint">${c.hint}</span>`)
  );
}

/** The blocked-reason tag text (or null when not blocked / not a blocked column). The
 *  monolith showed this only in the Blocked column when the card carries blocked_by. */
export function blockTagText(colKey: string, blockedBy: string | null | undefined): string | null {
  if (colKey !== "blocked" || !blockedBy) return null;
  return blockedBy === "dependency" ? "⇲ waiting on a dependency" : "✋ awaiting sign-off";
}

// ── the becoming-slot model (pure) ───────────────────────────────────────────
/** A "what blocks it?" option for the Blocked slot's picker. */
export interface SlotOption { readonly value: string; readonly label: string; }

/** The pure spec of a becoming-slot for a column: the verb, the fields innerHTML, and
 *  which kind of input the commit reads. The DOM shell builds the slot from this and
 *  wires commit/cancel. `others` are the pickable stories for the Blocked column. */
export interface SlotModel {
  readonly verb: string;
  /** the fields block innerHTML (input/select/note), byte-identical to the monolith. */
  readonly fieldsHtml: string;
  /** which act the commit performs (drives the DOM shell's POST). */
  readonly act: "assign" | "unassign" | "sign-off" | "depend";
}

/** Build the slot model for a column. Mirrors openBecomingSlot's per-column branch
 *  exactly: doing→assign(who), next→unassign(note), done→sign-off(felt), blocked→
 *  depend(pick). The Blocked select is built from `others` verbatim. */
export function slotModel(colKey: string, others: ReadonlyArray<SlotOption> = []): SlotModel {
  if (colKey === "doing") {
    return { verb: "assign", act: "assign",
      fieldsHtml: `<input class="su-slot-who" type="text" placeholder="assign to (name)…">` };
  }
  if (colKey === "next") {
    return { verb: "send to Next", act: "unassign",
      fieldsHtml: `<div class="su-slot-note">unassign — drop this story back to the open pool</div>` };
  }
  if (colKey === "done") {
    return { verb: "sign off", act: "sign-off",
      fieldsHtml: `<input class="su-slot-felt" type="text" placeholder="what you felt (Done = a sign-off, needs your read)…">` };
  }
  // blocked
  const opts = `<option value="">— what blocks it? pick a story —</option>` +
    others.map((o) => `<option value="${o.value}">${escapeHtml(o.label.slice(0, 50))}</option>`).join("");
  return { verb: "mark blocked", act: "depend",
    fieldsHtml: `<select class="su-slot-dep">${opts}</select>` };
}

// ── the impure deps handed in across the seam ────────────────────────────────
export interface StandupDeps {
  readonly api: (path: string, opts?: RequestInit) => Promise<unknown>;
  readonly load: () => void;
  /** the shared card renderer (the monolith's aimCard) — cards are identical everywhere. */
  readonly aimCard: (card: any) => HTMLElement;
  /** STATE.props[slug]?.content for the slot's title; falls back to the slug. */
  readonly contentOf: (slug: string) => string;
  /** STATE.assignees[slug] (frame-prefixed) for the unassign-all commit. */
  readonly assigneesOf: (slug: string) => string[];
  /** the pickable other-stories for a Blocked slot (already excludes the dragged one). */
  readonly otherStories: (excludeSlug: string) => SlotOption[];
}

// ── the DOM shell (thin, impure) ─────────────────────────────────────────────

/** Mount one card into a column: the shared aimCard + the blocked tag + draggable wiring
 *  (the drag carries {slug, from}; the card never leaves its column — a drop opens a slot). */
export function standupCardEl(card: any, colKey: string, deps: StandupDeps): HTMLElement {
  const el = deps.aimCard(card);
  const tag = blockTagText(colKey, card.blocked_by);
  if (tag) {
    const t = document.createElement("div");
    t.className = "su-block-why";
    t.textContent = tag;
    el.insertBefore(t, el.firstChild);
  }
  el.setAttribute("draggable", "true");
  el.addEventListener("dragstart", (ev) => {
    ev.stopPropagation();
    (ev as DragEvent).dataTransfer?.setData("text/plain", JSON.stringify({ slug: card.slug, from: colKey }));
    if ((ev as DragEvent).dataTransfer) (ev as DragEvent).dataTransfer!.effectAllowed = "move";
    el.classList.add("su-dragging");
  });
  el.addEventListener("dragend", () => el.classList.remove("su-dragging"));
  return el;
}

/** Render the 4-column strip from a {done,blocked,doing,next} card-map (flat or one lane).
 *  Each column is a drop target; a drop (from a different column) opens a becoming-slot. */
export function standupColumns(colMap: any, deps: StandupDeps, compact = false): HTMLDivElement {
  const cols = document.createElement("div");
  cols.className = "su-cols" + (compact ? " su-cols-compact" : "");
  STANDUP_COLS.forEach((c) => {
    const list: any[] = (colMap && colMap[c.key]) || [];
    const col = document.createElement("div");
    col.className = `su-col su-col-${c.key}`;
    col.innerHTML = colHeadHtml(c, list.length, compact);
    const cards = document.createElement("div");
    cards.className = "su-col-cards";
    if (!list.length) {
      const e = document.createElement("div");
      e.className = "su-empty";
      e.textContent = "—";
      cards.appendChild(e);
    } else {
      list.forEach((card) => cards.appendChild(standupCardEl(card, c.key, deps)));
    }
    col.appendChild(cards);
    col.addEventListener("dragover", (ev) => { ev.preventDefault(); col.classList.add("su-drop-over"); });
    col.addEventListener("dragleave", (ev) => {
      if (!col.contains((ev as DragEvent).relatedTarget as Node)) col.classList.remove("su-drop-over");
    });
    col.addEventListener("drop", (ev) => {
      ev.preventDefault();
      col.classList.remove("su-drop-over");
      let payload: { slug?: string; from?: string };
      try { payload = JSON.parse((ev as DragEvent).dataTransfer?.getData("text/plain") || "{}"); }
      catch { return; }
      if (!payload || !payload.slug) return;
      if (payload.from === c.key) return; // dropped back where it was — no act
      openBecomingSlot(cards, payload.slug, c.key, deps);
    });
    cols.appendChild(col);
  });
  return cols;
}

/** Open a pending becoming-slot at the top of a column: fill the act → Commit (POSTs the
 *  real edge, then deps.load() re-reads and the card moves for real) or Cancel (slot
 *  perishes, nothing moved). The card never lied — the slot is the becoming made visible. */
export function openBecomingSlot(colCardsEl: HTMLElement, slug: string, colKey: string, deps: StandupDeps): void {
  colCardsEl.querySelectorAll(".su-slot").forEach((s) => s.remove()); // one slot per column
  const name = deps.contentOf(slug) || slug;
  const others = colKey === "blocked" ? deps.otherStories(slug) : [];
  const m = slotModel(colKey, others);
  const slot = document.createElement("div");
  slot.className = `su-slot su-slot-${colKey}`;
  slot.innerHTML =
    `<div class="su-slot-card">${escapeHtml(name.slice(0, 70))}</div>` +
    `<div class="su-slot-fields">${m.fieldsHtml}</div>` +
    `<div class="su-slot-acts"><button class="su-commit">✓ commit</button>` +
    `<button class="su-cancel">cancel</button></div>`;
  colCardsEl.insertBefore(slot, colCardsEl.firstChild);
  const felt = slot.querySelector<HTMLInputElement>(".su-slot-felt");
  const who = slot.querySelector<HTMLInputElement>(".su-slot-who");
  const dep = slot.querySelector<HTMLSelectElement>(".su-slot-dep");
  (slot.querySelector(".su-cancel") as HTMLElement).onclick = (e) => { e.stopPropagation(); slot.remove(); };
  if (felt) felt.focus();
  if (who) who.focus();
  const post = (path: string, body: unknown) =>
    deps.api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  (slot.querySelector(".su-commit") as HTMLElement).onclick = async (e) => {
    e.stopPropagation();
    try {
      if (m.act === "assign") {
        const person = (who?.value || "").trim();
        if (!person) { who?.focus(); return; }
        await post(`/stories/${slug}/assign`, { person });
      } else if (m.act === "unassign") {
        const holders = deps.assigneesOf(slug).map((a) => a.replace(/^frame-/, ""));
        for (const p of holders) await post(`/stories/${slug}/unassign`, { person: p });
      } else if (m.act === "sign-off") {
        const f = (felt?.value || "").trim();
        if (!f) { felt?.focus(); return; } // Done needs your read — no silent done
        await post(`/stories/${slug}/sign-off`, { by: "hallie", verdict: "hit", felt: f });
      } else if (m.act === "depend") {
        const d = dep?.value || "";
        if (!d) { dep?.focus(); return; }
        await post(`/stories/depend`, { dependent: slug, dependency: d });
      }
      deps.load(); // re-read: the committed edge moves the card for real
    } catch (err: any) {
      console.error("commit failed", err);
      const row = slot.querySelector<HTMLElement>(".su-slot-acts") ?? slot;
      if (row) {
        let errEl = row.querySelector<HTMLElement>(".slot-error");
        if (!errEl) { errEl = document.createElement("div"); errEl.className = "slot-error"; row.appendChild(errEl); }
        errEl.textContent = `couldn't save: ${err?.message || String(err)}`;
      }
    }
  };
}
