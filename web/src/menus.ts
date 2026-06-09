// THE MOVE-MENU SLICE (strangled from penelope.js — sprint-strangle-the-monolith-now).
// The three "move-menu" doors that hang off a card / sprint band: Move (a story picks a
// sprint to plan it), Aim (a sprint picks an unaimed story to pull in), Depends (a story
// picks ANOTHER story it leans on). All three share the .move-menu DOM shape — a head,
// a column of .mm-item buttons (✓ when already-laid, a "current" chip on the current
// sprint), an optional .mm-empty line — plus the same dismiss-on-outside-click + Escape
// + focus-first-item wiring.
//
// The split is the strangler discipline (like card.ts / fit.ts / standup.ts): the PURE
// model — the head-HTML builders, the item-HTML builder, the empty-state string — lives
// in compiler-checked functions a node harness proves byte-identical to the monolith. The
// DOM shells below are thin mounts that wire the impure deps (api, load, the STATE reads)
// handed in across the seam. penelope.js keeps running; when it wants a menu it calls
// window.PenelopeMenus.* — neither side imports the other. The /topology fetch the depends
// menu needs is IMPURE and stays in the shell.

import { escapeHtml } from "./fit.js";

// ── the pure model (equiv-provable strings) ──────────────────────────────────

/** The Move menu's head innerHTML: `Move "<slug clipped to 28>" into a sprint`. */
export function moveMenuHeadHtml(slug: string): string {
  return `<div class="mm-head">Move “${escapeHtml((slug || "").slice(0, 28))}” into a sprint</div>`;
}

/** The Aim menu's head innerHTML: `Aim a story into "<sprint short name>"`. The caller
 *  derives the short name (sprintShortName) and hands it in. */
export function aimMenuHeadHtml(sprintName: string): string {
  return `<div class="mm-head">Aim a story into “${escapeHtml(sprintName)}”</div>`;
}

/** The Depends menu's head innerHTML: `"<slug clipped to 24>" depends on…`. */
export function dependsMenuHeadHtml(slug: string): string {
  return `<div class="mm-head">“${escapeHtml((slug || "").slice(0, 24))}” depends on…</div>`;
}

/** A single .mm-item's innerHTML. `checked` prepends the "✓ " tick (already-laid);
 *  `currentChip` appends the " <span class=\"mm-cur\">current</span>" chip (the current
 *  sprint, in the Move menu). The label is HTML-escaped here, so callers pass it raw. */
export function menuItemHtml(
  label: string,
  opts: { checked?: boolean; currentChip?: boolean } = {},
): string {
  const tick = opts.checked ? "✓ " : "";
  const chip = opts.currentChip ? ` <span class="mm-cur">current</span>` : "";
  return `${tick}${escapeHtml(label)}${chip}`;
}

/** The Aim menu's item innerHTML — the one item shape that pre-clips its label to 70
 *  chars and carries no tick/chip (the pool is always unaimed). Kept distinct so the
 *  oracle can prove the clip boundary. */
export function aimItemHtml(label: string): string {
  return escapeHtml((label || "").slice(0, 70));
}

/** The .mm-empty line for a given menu. The two menus that can be empty use different
 *  copy; pass the exact text. */
export function menuEmptyHtml(text: string): string {
  return `<div class="mm-empty">${text}</div>`;
}

/** The exact empty-state copy, named so callers (and the oracle) share one source. */
export const AIM_EMPTY_TEXT = "no unaimed stories — the backlog is empty";
export const DEPENDS_EMPTY_TEXT = "no other stories to depend on";

// ── the data each menu reads (shapes handed across the seam) ──────────────────

/** A pickable story/sprint row — the board columns and STATE.sprints both quack like this. */
export interface MenuRow {
  readonly slug: string;
  readonly content?: string;
  readonly is_current?: boolean;
  readonly kind?: string;
}

/** A prehension edge (sprint --plans--> story), as STATE.prehensions carries them. */
export interface PrehensionEdge {
  readonly predicate: string;
  readonly subject: string;
  readonly object: string;
}

/** A dependency edge from /topology (dependent --depends-on--> dependency). */
export interface DepEdge {
  readonly dependent: string;
  readonly dependency: string;
}

/** The impure deps every menu needs, handed in across the seam. */
export interface MenuDeps {
  readonly api: (path: string, opts?: RequestInit) => Promise<any>;
  readonly load: () => void;
}

// ── the shared shell (private) ───────────────────────────────────────────────

/** Build a bare .move-menu element with its head, mount it, and wire the shared
 *  dismiss-on-outside-click + Escape + focus-first-item behaviour. Items are appended
 *  by the caller before/after — the wiring reads them at the end. Returns the menu el. */
function buildMoveMenu(anchorEl: HTMLElement, headHtml: string): HTMLDivElement {
  document.querySelectorAll(".move-menu").forEach((m) => m.remove()); // one at a time
  const menu = document.createElement("div");
  menu.className = "move-menu";
  menu.setAttribute("role", "menu");
  menu.innerHTML = headHtml;
  return menu;
}

/** Mount the menu under its anchor and wire dismiss/Escape/focus. Call AFTER items are
 *  appended so focus-first sees them. */
function wireMoveMenu(anchorEl: HTMLElement, menu: HTMLElement): void {
  anchorEl.appendChild(menu);
  const onAway = (ev: MouseEvent): void => {
    if (!menu.contains(ev.target as Node)) {
      menu.remove();
      document.removeEventListener("mousedown", onAway);
    }
  };
  setTimeout(() => document.addEventListener("mousedown", onAway), 0);
  menu.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") menu.remove();
  });
  const first = menu.querySelector<HTMLElement>(".mm-item");
  if (first) first.focus();
}

/** Make one .mm-item button with its innerHTML, the optional mm-here class, and a click
 *  handler. The handler is responsible for any POST + removing the menu + load(). */
function makeItem(
  innerHtml: string,
  here: boolean,
  onClick: (ev: MouseEvent) => void | Promise<void>,
  target?: string,
): HTMLButtonElement {
  const item = document.createElement("button");
  item.className = "mm-item" + (here ? " mm-here" : "");
  item.setAttribute("role", "menuitem");
  if (target !== undefined) item.dataset.target = target;
  item.innerHTML = innerHtml;
  item.onclick = onClick as (ev: MouseEvent) => void;
  return item;
}

// ── the DOM shells (thin, impure) ─────────────────────────────────────────────

/** MOVE menu: a story (`slug`) picks a sprint to plan it. `sprints` is STATE.sprints;
 *  `planning` is the set of sprint slugs already planning this story (from STATE.prehensions
 *  via sprintsPlanning). Picking a not-yet-planning sprint POSTs /sprints/{s}/plan. */
export function openMoveMenu(
  cardEl: HTMLElement,
  slug: string,
  sprints: ReadonlyArray<MenuRow>,
  planning: ReadonlySet<string>,
  deps: MenuDeps,
): void {
  const menu = buildMoveMenu(cardEl, moveMenuHeadHtml(slug));
  (sprints || []).forEach((s) => {
    const here = planning.has(s.slug);
    const item = makeItem(
      menuItemHtml(s.content || s.slug, { checked: here, currentChip: !!s.is_current }),
      here,
      async (ev) => {
        ev.stopPropagation();
        if (here) {
          menu.remove();
          return; // already planned here — no-op
        }
        await deps.api(`/sprints/${s.slug}/plan`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ story_slug: slug }),
        });
        menu.remove();
        deps.load();
      },
      s.slug,
    );
    menu.appendChild(item);
  });
  wireMoveMenu(cardEl, menu);
}

/** AIM menu: a sprint (`sprintSlug`) picks an unaimed story from the pool to pull in.
 *  `sprintName` is the already-derived short name for the head; `pool` is the unaimed
 *  backlog+up_next rows. Picking one POSTs /sprints/{sprintSlug}/plan. */
export function openAimMenu(
  anchorEl: HTMLElement,
  sprintSlug: string,
  sprintName: string,
  pool: ReadonlyArray<MenuRow>,
  deps: MenuDeps,
): void {
  const menu = buildMoveMenu(anchorEl, aimMenuHeadHtml(sprintName));
  if (!pool.length) {
    menu.innerHTML += menuEmptyHtml(AIM_EMPTY_TEXT);
  }
  pool.slice(0, 60).forEach((c) => {
    const item = makeItem(aimItemHtml(c.content || c.slug), false, async (ev) => {
      ev.stopPropagation();
      await deps.api(`/sprints/${sprintSlug}/plan`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ story_slug: c.slug }),
      });
      menu.remove();
      deps.load();
    });
    menu.appendChild(item);
  });
  wireMoveMenu(anchorEl, menu);
}

/** DEPENDS menu: a story (`slug`) picks ANOTHER board story it leans on. `others` is the
 *  in_progress+up_next+backlog rows excluding `slug`. The current deps are read IMPURELY
 *  from /topology here in the shell (it's a fetch), then ✓'d. Clicking toggles the dep:
 *  POST /stories/undepend when already laid, /stories/depend otherwise. */
export async function openDependsMenu(
  cardEl: HTMLElement,
  slug: string,
  others: ReadonlyArray<MenuRow>,
  deps: MenuDeps,
): Promise<void> {
  // current deps for this story (✓ the ones already laid) — IMPURE fetch, stays in shell
  const topo = (await deps.api("/topology").catch(() => ({ deps: [] }))) as { deps?: DepEdge[] };
  const already = new Set((topo.deps || []).filter((d) => d.dependent === slug).map((d) => d.dependency));
  const menu = buildMoveMenu(cardEl, dependsMenuHeadHtml(slug));
  if (!others.length) {
    menu.innerHTML += menuEmptyHtml(DEPENDS_EMPTY_TEXT);
  }
  (others || []).forEach((c) => {
    const here = already.has(c.slug);
    const item = makeItem(menuItemHtml(c.content || c.slug, { checked: here }), here, async (ev) => {
      ev.stopPropagation();
      if (here) {
        // toggle off — drop the dep
        await deps.api("/stories/undepend", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ dependent: slug, dependency: c.slug }),
        });
      } else {
        await deps.api("/stories/depend", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ dependent: slug, dependency: c.slug }),
        });
      }
      menu.remove();
      deps.load();
    });
    menu.appendChild(item);
  });
  wireMoveMenu(cardEl, menu);
}
