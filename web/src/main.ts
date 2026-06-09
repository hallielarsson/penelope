// Bootstrap for the TS strangler slice. Mounts the TraversalView into its own
// container and exposes a tiny global so the OLD penelope.js can hand off to it
// (window.PenelopeTraversal.open(slug)) WITHOUT either side importing the other.
// This is the strangler seam: the monolith keeps running; when it wants the new
// traversal view it calls across this seam. Nothing in penelope.js is modified
// except (later) one line that prefers this when present.

import { TraversalView } from "./traversal.js";
// Importing the field-filter module mounts window.PenelopeFieldFilter (its own seam):
// the monolith's renderField reads its filter decision across that seam, and falls
// back to its inline predicate when absent. Side-effect import — no symbols needed
// here, the mount happens on load (guarded by typeof window).
import "./field-filter.js";
import {
  renderCard,
  renderRemainderCard,
  cardModel,
  remainderModel,
  type CardInput,
  type RemainderInput,
  type CardDeps,
} from "./card.js";
import {
  standupColumns,
  openBecomingSlot,
  STANDUP_COLS,
  type StandupDeps,
} from "./standup.js";
import {
  renderTopologyHeader,
  type TopologyRead,
  type TopologyDeps,
} from "./topology.js";
import {
  renderSprintBar,
  setLensButtons,
  type Sprint,
  type Lens,
  type SprintBarDeps,
} from "./sprintbar.js";
import {
  openMoveMenu,
  openAimMenu,
  openDependsMenu,
  type MenuRow,
  type MenuDeps,
} from "./menus.js";
import {
  renderAimBoard,
  type AimBoardColumns,
  type AimBoardDeps,
} from "./aimboard.js";
import {
  renderSpikeView,
  type SpikeViewDeps,
} from "./spikeview.js";
import {
  renderSprintView,
  type Band,
  type PrehensionEdge,
  type SprintViewDeps,
  type SprintViewExtras,
} from "./sprintview.js";
import {
  renderFocus,
  type FocusViewDeps,
} from "./focusview.js";
import {
  renderField,
  type FieldViewDeps,
} from "./fieldview.js";

interface TraversalGlobal {
  open(slug: string): void;
  back(): void;
  origin(): void;
  close(): void;
  /** DOM-queryable read for a non-visual agent: the slugs currently shown. */
  slugs(): string[];
}

/** The card seam: the monolith hands in its data + its impure deps (api/load/
 *  openDrawer) and gets back a typed-model-rendered element. If this global is
 *  absent the monolith falls back to its own cardEl/remainderCard — no dark period.
 *  `model`/`remainderModel` expose the PURE model for read-only consumers (a
 *  non-visual agent, or a test) without touching the DOM. */
interface CardGlobal {
  /** Render a story/aim card from rerack/board data + STATE reads, wiring deps. */
  cardEl(input: CardInput, deps: CardDeps): HTMLDivElement;
  /** Render a raw-miss triage card (promote/defer), wiring deps. */
  remainderCard(rem: RemainderInput, deps: CardDeps): HTMLDivElement;
  /** The pure card model (classes/text/short-long), no DOM. */
  model(input: CardInput): ReturnType<typeof cardModel>;
  /** The pure remainder model (innerHTML/short-long), no DOM. */
  remainderModel(rem: RemainderInput): ReturnType<typeof remainderModel>;
}

/** The stand-up seam: the monolith hands in its impure deps (api/load/aimCard + STATE
 *  reads) and gets back the rendered 4-column strip / a becoming-slot. The pure column +
 *  slot models ride along for read-only/test consumers. Absent → the monolith falls back
 *  to its own renderStandup (no dark period during the strangle). */
interface StandupGlobal {
  columns(colMap: unknown, deps: StandupDeps, compact?: boolean): HTMLDivElement;
  openSlot(colCardsEl: HTMLElement, slug: string, colKey: string, deps: StandupDeps): void;
  cols: typeof STANDUP_COLS;
}

/** The topology-header seam: the monolith hands in /topology data + its impure deps and gets
 *  the receding-sublimes header (with the precipitate control) appended to the Sprints view. */
interface TopologyGlobal {
  renderHeader(root: HTMLElement, topo: TopologyRead, deps: TopologyDeps): void;
}

/** The sprint-bar seam: the monolith hands in its sprints + lens + deps; the slice renders
 *  the chips (the LENS global + setLensButtons stay in the monolith, wired via deps). */
interface SprintBarGlobal {
  render(wrap: HTMLElement, sprints: ReadonlyArray<Sprint>, lens: Lens, deps: SprintBarDeps): void;
  setLensButtons(lens: Lens): void;
}

/** The menus seam: the monolith computes the STATE-derived data (sprints/pool/others/planning)
 *  and hands it in; the slice builds + wires the menu. */
interface MenusGlobal {
  openMove(cardEl: HTMLElement, slug: string, sprints: ReadonlyArray<MenuRow>, planning: ReadonlySet<string>, deps: MenuDeps): void;
  openAim(anchorEl: HTMLElement, sprintSlug: string, sprintName: string, pool: ReadonlyArray<MenuRow>, deps: MenuDeps): void;
  openDepends(cardEl: HTMLElement, slug: string, others: ReadonlyArray<MenuRow>, deps: MenuDeps): Promise<void>;
}

/** The aim-board seam: the monolith hands in the #aimboard element + the columns map + deps
 *  (incl the still-monolith aimCard); the slice builds the columns + drag-aim wiring. */
interface AimBoardGlobal {
  render(board: HTMLElement, columns: AimBoardColumns, deps: AimBoardDeps): void;
}

/** The spike-view seam: the monolith hands in the #spikeview root + the current observer +
 *  deps + a setObserver callback (which updates the monolith's SPIKE_OBSERVER + re-renders). */
interface SpikeViewGlobal {
  render(root: HTMLElement, observer: string, deps: SpikeViewDeps, setObserver: (obs: string) => void): Promise<void>;
}

/** The sprint-view seam: the monolith hands in its sprints + prehensions + deps (incl the
 *  already-strangled topology header + cardEl); the slice renders the society bands. */
interface SprintViewGlobal {
  render(root: HTMLElement, sprints: ReadonlyArray<Band>, prehensions: ReadonlyArray<PrehensionEdge>, deps: SprintViewDeps, extras?: SprintViewExtras): Promise<void>;
}

/** The focus-view seam (the "See as graph" d3 modal): the monolith hands in the modal/svg +
 *  slug + deps (d3, EDGE, rectCollide, recenter); the slice does the force-sim. Returns the slug. */
interface FocusViewGlobal {
  render(modal: HTMLElement, svgEl: SVGSVGElement, slug: string, deps: FocusViewDeps, titleEl?: HTMLElement | null): Promise<string>;
}

/** The gravity-field seam: the monolith hands in the #field svg + deps (state, FIELD_FILTER,
 *  the field-filter predicate seam, d3, EDGE, openDrawer, rerender); the slice renders the
 *  deterministic stratified field. The last render fn — when this delegates, penelope.js
 *  holds 0 live render logic. */
interface FieldViewGlobal {
  render(svgEl: SVGSVGElement, deps: FieldViewDeps): void;
}

declare global {
  interface Window {
    PenelopeTraversal?: TraversalGlobal;
    PenelopeCard?: CardGlobal;
    PenelopeStandup?: StandupGlobal;
    PenelopeTopology?: TopologyGlobal;
    PenelopeSprintBar?: SprintBarGlobal;
    PenelopeMenus?: MenusGlobal;
    PenelopeAimBoard?: AimBoardGlobal;
    PenelopeSpikeView?: SpikeViewGlobal;
    PenelopeSprintView?: SprintViewGlobal;
    PenelopeFocus?: FocusViewGlobal;
    PenelopeField?: FieldViewGlobal;
  }
}

function mount(): void {
  // The card seam binds UNCONDITIONALLY — it owns no container, so it must be
  // available even on pages without the traversal modal (and before the early
  // return below). The monolith prefers it when present, else uses its own cardEl.
  window.PenelopeCard = {
    cardEl: (input, deps) => renderCard(input, deps),
    remainderCard: (rem, deps) => renderRemainderCard(rem, deps),
    model: (input) => cardModel(input),
    remainderModel: (rem) => remainderModel(rem),
  };

  // The stand-up seam — also unconditional (owns no container; the monolith's
  // renderStandup prefers it when present, else uses its own inline render).
  window.PenelopeStandup = {
    columns: (colMap, deps, compact) => standupColumns(colMap, deps, compact),
    openSlot: (el, slug, colKey, deps) => openBecomingSlot(el, slug, colKey, deps),
    cols: STANDUP_COLS,
  };

  // The topology-header seam (the Sprints view's receding-sublimes header).
  window.PenelopeTopology = {
    renderHeader: (root, topo, deps) => renderTopologyHeader(root, topo, deps),
  };

  // The sprint-bar seam (the lens chips) + the menus seam (move/aim/depends pickers).
  window.PenelopeSprintBar = {
    render: (wrap, sprints, lens, deps) => renderSprintBar(wrap, sprints, lens, deps),
    setLensButtons: (lens) => setLensButtons(lens),
  };
  window.PenelopeMenus = {
    openMove: (cardEl, slug, sprints, planning, deps) => openMoveMenu(cardEl, slug, sprints, planning, deps),
    openAim: (anchorEl, sprintSlug, sprintName, pool, deps) => openAimMenu(anchorEl, sprintSlug, sprintName, pool, deps),
    openDepends: (cardEl, slug, others, deps) => openDependsMenu(cardEl, slug, others, deps),
  };

  // The aim-board seam (the Board columns + drag-aim) + the spike-view seam (one-table muslin).
  window.PenelopeAimBoard = {
    render: (board, columns, deps) => renderAimBoard(board, columns, deps),
  };
  window.PenelopeSpikeView = {
    render: (root, observer, deps, setObserver) => renderSpikeView(root, observer, deps, setObserver),
  };

  // The sprint-view seam (the society bands) + the focus-view seam (the d3 "See as graph" modal).
  window.PenelopeSprintView = {
    render: (root, sprints, prehensions, deps, extras) => renderSprintView(root, sprints, prehensions, deps, extras),
  };
  window.PenelopeFocus = {
    render: (modal, svgEl, slug, deps, titleEl) => renderFocus(modal, svgEl, slug, deps, titleEl),
  };

  // The gravity-field seam (the LAST render fn — when the monolith delegates this, it holds
  // 0 live render logic and the strangle emergency can lift).
  window.PenelopeField = {
    render: (svgEl, deps) => renderField(svgEl, deps),
  };

  const modal = document.getElementById("tv-modal");
  const svg = document.getElementById("tv-svg") as SVGSVGElement | null;
  const backBtn = document.getElementById("tv-back");
  const originBtn = document.getElementById("tv-origin");
  const closeBtn = document.getElementById("tv-close");
  const crumb = document.getElementById("tv-crumb");
  if (!modal || !svg) return; // host page didn't include the traversal container

  const view = new TraversalView(svg, (depth, current) => {
    if (crumb) {
      crumb.textContent = depth <= 0 ? "" : depth === 1 ? "1 back" : `${depth} back`;
    }
    if (backBtn) (backBtn as HTMLButtonElement).disabled = depth < 1;
    if (originBtn) (originBtn as HTMLButtonElement).disabled = depth < 1;
    void current;
  });

  backBtn?.addEventListener("click", () => void view.back());
  originBtn?.addEventListener("click", () => void view.origin());
  closeBtn?.addEventListener("click", () => {
    modal.classList.remove("open");
    view.reset();
  });

  window.PenelopeTraversal = {
    open(slug: string): void {
      modal.classList.add("open");
      void view.go(slug);
    },
    back(): void { void view.back(); },
    origin(): void { void view.origin(); },
    close(): void { modal.classList.remove("open"); view.reset(); },
    slugs(): string[] { return view.slugs(); },
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount);
} else {
  mount();
}
