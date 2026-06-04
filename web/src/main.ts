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

interface TraversalGlobal {
  open(slug: string): void;
  back(): void;
  origin(): void;
  close(): void;
  /** DOM-queryable read for a non-visual agent: the slugs currently shown. */
  slugs(): string[];
}

declare global {
  interface Window {
    PenelopeTraversal?: TraversalGlobal;
  }
}

function mount(): void {
  const modal = document.getElementById("tv-modal");
  const svg = document.getElementById("tv-svg") as SVGSVGElement | null;
  const backBtn = document.getElementById("tv-back");
  const originBtn = document.getElementById("tv-origin");
  const closeBtn = document.getElementById("tv-close");
  const crumb = document.getElementById("tv-crumb");
  if (!modal || !svg) return; // host page didn't include the strangler container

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
