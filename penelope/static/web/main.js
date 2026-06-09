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
import { renderCard, renderRemainderCard, cardModel, remainderModel, } from "./card.js";
import { standupColumns, openBecomingSlot, STANDUP_COLS, } from "./standup.js";
import { renderTopologyHeader, } from "./topology.js";
import { renderSprintBar, setLensButtons, } from "./sprintbar.js";
import { openMoveMenu, openAimMenu, openDependsMenu, } from "./menus.js";
import { renderAimBoard, } from "./aimboard.js";
import { renderSpikeView, } from "./spikeview.js";
import { renderSprintView, } from "./sprintview.js";
import { renderFocus, } from "./focusview.js";
import { renderField, } from "./fieldview.js";
function mount() {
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
    const svg = document.getElementById("tv-svg");
    const backBtn = document.getElementById("tv-back");
    const originBtn = document.getElementById("tv-origin");
    const closeBtn = document.getElementById("tv-close");
    const crumb = document.getElementById("tv-crumb");
    if (!modal || !svg)
        return; // host page didn't include the traversal container
    const view = new TraversalView(svg, (depth, current) => {
        if (crumb) {
            crumb.textContent = depth <= 0 ? "" : depth === 1 ? "1 back" : `${depth} back`;
        }
        if (backBtn)
            backBtn.disabled = depth < 1;
        if (originBtn)
            originBtn.disabled = depth < 1;
        void current;
    });
    backBtn?.addEventListener("click", () => void view.back());
    originBtn?.addEventListener("click", () => void view.origin());
    closeBtn?.addEventListener("click", () => {
        modal.classList.remove("open");
        view.reset();
    });
    window.PenelopeTraversal = {
        open(slug) {
            modal.classList.add("open");
            void view.go(slug);
        },
        back() { void view.back(); },
        origin() { void view.origin(); },
        close() { modal.classList.remove("open"); view.reset(); },
        slugs() { return view.slugs(); },
    };
}
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
}
else {
    mount();
}
//# sourceMappingURL=main.js.map