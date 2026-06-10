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
  readonly act: "assign" | "unassign" | "sign-off" | "depend" | "require-signoff";
}

/** Build the slot model for a column. doing→assign(who), next→unassign(note), done→
 *  sign-off(felt+verdict toggles), blocked→depend(pick story or owed-signoff). */
export function slotModel(colKey: string, others: ReadonlyArray<SlotOption> = [], users: ReadonlyArray<string> = []): SlotModel {
  if (colKey === "doing") {
    const userBtns = users.map((u) =>
      `<button type="button" class="su-who-pick" data-who="${escapeHtml(u)}">${escapeHtml(u)}</button>`
    ).join("");
    return { verb: "assign", act: "assign",
      fieldsHtml:
        `<input class="su-slot-who" type="text" placeholder="assign to (name)…">` +
        (userBtns ? `<div class="su-who-picks">${userBtns}</div>` : "") };
  }
  if (colKey === "next") {
    return { verb: "send to Next", act: "unassign",
      fieldsHtml: `<div class="su-slot-note">unassign — drop this story back to the open pool</div>` };
  }
  if (colKey === "done") {
    // Full sign-off form: verdict toggles + felt text (mirrors aimCard's signoff-form)
    return { verb: "sign off", act: "sign-off",
      fieldsHtml:
        `<div class="su-verdict-row">` +
          `<button type="button" class="su-verdict" data-land="hit" aria-pressed="false">✓ landed</button>` +
          `<button type="button" class="su-verdict" data-land="miss" aria-pressed="false">✗ didn't</button>` +
        `</div>` +
        `<input class="su-slot-felt" type="text" placeholder="what you felt — your read…">` +
        `<input class="su-slot-rem" type="text" placeholder="remainder (anything else you noticed)">` };
  }
  // blocked — two sub-modes: depends-on a story, or owed a sign-off
  const signerOpts = `<option value="">— owed sign-off from whom? —</option>` +
    users.map((u) => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join("");
  return { verb: "mark blocked", act: "depend",
    fieldsHtml:
      `<div class="su-block-mode-row">` +
        `<button type="button" class="su-block-mode active" data-mode="dep">⇲ depends on story</button>` +
        `<button type="button" class="su-block-mode" data-mode="sig">✋ owed sign-off</button>` +
      `</div>` +
      `<div class="su-pick-wrap" data-block-select="dep">` +
        `<input class="su-pick-input" type="text" placeholder="type to filter stories…" autocomplete="off">` +
        `<input class="su-slot-dep" type="hidden" value="">` +
        `<div class="su-pick-list"></div>` +
      `</div>` +
      `<select class="su-slot-signer" data-block-select="sig" style="display:none">${signerOpts}</select>` };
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
  /** require identity before sign-off — returns signer name or null if cancelled. */
  readonly requireSigner: () => Promise<string | null>;
  /** known users for pickers (doing/blocked-signer). */
  readonly users: () => string[];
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

/** Show an error inside the slot — visible to the user, not swallowed. */
function slotError(slot: HTMLElement, msg: string): void {
  let errEl = slot.querySelector<HTMLElement>(".su-slot-err");
  if (!errEl) {
    errEl = document.createElement("div");
    errEl.className = "su-slot-err";
    slot.appendChild(errEl);
  }
  errEl.textContent = msg;
}

/** Animate the slot settling (commit succeeded): fade-green flash, then remove. */
function slotSettle(slot: HTMLElement, load: () => void): void {
  slot.classList.add("su-slot-settled");
  setTimeout(() => { slot.remove(); load(); }, 600);
}

/** Open a pending becoming-slot at the top of a column: fill the act → Commit (POSTs the
 *  real edge, then deps.load() re-reads and the card moves for real) or Cancel (slot
 *  perishes, nothing moved). The card never lied — the slot is the becoming made visible. */
export function openBecomingSlot(colCardsEl: HTMLElement, slug: string, colKey: string, deps: StandupDeps): void {
  colCardsEl.querySelectorAll(".su-slot").forEach((s) => s.remove()); // one slot per column
  const name = deps.contentOf(slug) || slug;
  const others = colKey === "blocked" ? deps.otherStories(slug) : [];
  const knownUsers = deps.users();
  const m = slotModel(colKey, others, knownUsers);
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
  const dep = slot.querySelector<HTMLInputElement>(".su-slot-dep"); // hidden value holder
  const depInput = slot.querySelector<HTMLInputElement>(".su-pick-input");
  const depList = slot.querySelector<HTMLElement>(".su-pick-list");
  const signerSel = slot.querySelector<HTMLSelectElement>(".su-slot-signer");

  // Done: verdict toggle wiring
  slot.querySelectorAll<HTMLButtonElement>(".su-verdict").forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const isPressed = btn.getAttribute("aria-pressed") === "true";
      // toggle off siblings, then toggle self
      slot.querySelectorAll<HTMLButtonElement>(".su-verdict").forEach((b) => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", String(!isPressed));
    };
  });

  // Blocked: mode-switch wiring (dep story ↔ owed signoff)
  slot.querySelectorAll<HTMLButtonElement>(".su-block-mode").forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      slot.querySelectorAll<HTMLButtonElement>(".su-block-mode").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const mode = btn.dataset["mode"];
      if (dep) dep.style.display = mode === "dep" ? "" : "none";
      if (signerSel) signerSel.style.display = mode === "sig" ? "" : "none";
    };
  });

  // Blocked: type-to-filter story picker
  if (depInput && depList && dep) {
    const MAX_ROWS = 12;
    /** A glance label: short_name if the option carries one, else clipped content. */
    const glanceLabel = (o: SlotOption): string => {
      // SlotOption.label may be "short_name :: content" if the caller joins them,
      // otherwise it's just the content. We just clip to ~60 chars for the glance.
      return o.label.length > 60 ? o.label.slice(0, 57) + "…" : o.label;
    };
    let activeIdx = -1;
    const renderList = (query: string) => {
      const q = query.trim().toLowerCase();
      const matched = q
        ? others.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
        : others;
      const rows = matched.slice(0, MAX_ROWS);
      activeIdx = -1;
      if (rows.length === 0) {
        depList.innerHTML = `<div class="su-pick-empty">no story matches — keep typing</div>`;
      } else {
        depList.innerHTML = rows.map((o, i) =>
          `<div class="su-pick-row" data-value="${escapeHtml(o.value)}" data-idx="${i}">${escapeHtml(glanceLabel(o))}</div>`
        ).join("");
        depList.querySelectorAll<HTMLElement>(".su-pick-row").forEach((row) => {
          row.addEventListener("mousedown", (e) => {
            e.preventDefault(); // don't blur input
            pickStory(row.dataset["value"] || "", row.textContent || "");
          });
        });
      }
      depList.style.display = "";
    };
    const pickStory = (value: string, label: string) => {
      if (dep) dep.value = value;
      depInput.value = label;
      depList.style.display = "none";
      depInput.dataset["picked"] = "1";
    };
    const moveCursor = (delta: number) => {
      const rows = depList.querySelectorAll<HTMLElement>(".su-pick-row");
      if (!rows.length) return;
      rows[activeIdx]?.classList.remove("su-pick-active");
      activeIdx = Math.max(0, Math.min(rows.length - 1, activeIdx + delta));
      rows[activeIdx]?.classList.add("su-pick-active");
      rows[activeIdx]?.scrollIntoView({ block: "nearest" });
    };
    depInput.addEventListener("input", () => {
      if (dep) dep.value = ""; // clear prior pick when typing again
      delete depInput.dataset["picked"];
      renderList(depInput.value);
    });
    depInput.addEventListener("focus", () => { if (!depInput.dataset["picked"]) renderList(depInput.value); });
    depInput.addEventListener("blur", () => { setTimeout(() => { depList.style.display = "none"; }, 150); });
    depInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); moveCursor(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); moveCursor(-1); }
      else if (e.key === "Enter") {
        e.preventDefault();
        const active = depList.querySelector<HTMLElement>(".su-pick-active");
        if (active) pickStory(active.dataset["value"] || "", active.textContent || "");
        else depList.style.display = "none";
      } else if (e.key === "Escape") { depList.style.display = "none"; }
    });
    // show the first batch immediately so it never reads as a void
    renderList("");
  }

  // Doing: user-picker quick-fill buttons
  slot.querySelectorAll<HTMLButtonElement>(".su-who-pick").forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      if (who) { who.value = btn.dataset["who"] || ""; who.focus(); }
    };
  });

  (slot.querySelector(".su-cancel") as HTMLElement).onclick = (e) => {
    e.stopPropagation();
    slot.classList.add("su-slot-cancelled");
    setTimeout(() => slot.remove(), 250);
  };
  if (felt) felt.focus();
  else if (who) who.focus();
  else if (depInput) depInput.focus();

  const post = (path: string, body: unknown) =>
    deps.api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  (slot.querySelector(".su-commit") as HTMLElement).onclick = async (e) => {
    e.stopPropagation();
    // clear any previous error
    const prev = slot.querySelector(".su-slot-err"); if (prev) prev.remove();
    try {
      if (m.act === "assign") {
        const person = (who?.value || "").trim();
        if (!person) { who?.focus(); slotError(slot, "assign to someone — name required"); return; }
        await post(`/stories/${slug}/assign`, { person });
      } else if (m.act === "unassign") {
        const holders = deps.assigneesOf(slug).map((a) => a.replace(/^frame-/, ""));
        for (const p of holders) await post(`/stories/${slug}/unassign`, { person: p });
        if (!holders.length) await post(`/stories/${slug}/unassign`, { person: "" });
      } else if (m.act === "sign-off") {
        const pressed = slot.querySelector<HTMLButtonElement>('.su-verdict[aria-pressed="true"]');
        const verdict = pressed ? (pressed.dataset["land"] as "hit" | "miss") : null;
        const f = (felt?.value || "").trim();
        const rem = (slot.querySelector<HTMLInputElement>(".su-slot-rem")?.value || "").trim() || null;
        if (verdict && !f) { felt?.focus(); slotError(slot, "a verdict needs your felt — what happened?"); return; }
        if (!verdict && !f && !rem) { felt?.focus(); slotError(slot, "at least a note or a verdict — this is a sign-off"); return; }
        // require identity — the human signature cannot be forged
        const signer = await deps.requireSigner();
        if (!signer) { slotError(slot, "sign-off needs your identity — set who signs first"); return; }
        await post(`/stories/${slug}/sign-off`, { by: signer, verdict, felt: f || null, remainder: rem });
      } else if (m.act === "depend") {
        const activeMode = slot.querySelector<HTMLButtonElement>(".su-block-mode.active")?.dataset["mode"];
        if (activeMode === "sig") {
          const signerVal = (signerSel?.value || "").trim();
          if (!signerVal) { signerSel?.focus(); slotError(slot, "pick who owes the sign-off"); return; }
          await post(`/stories/${slug}/require-signoff`, { from: signerVal });
        } else {
          const d = dep?.value || "";
          if (!d) { depInput?.focus(); slotError(slot, "pick the story this depends on"); return; }
          await post(`/stories/depend`, { dependent: slug, dependency: d });
        }
      }
      slotSettle(slot, deps.load);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      slotError(slot, `commit failed — ${msg}`);
    }
  };
}
