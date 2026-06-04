// LEAF SLICE (strangled from penelope.js, the first PURE functions to leave the
// monolith). These take content + kind and return spatial EXTENT — a card's size
// is a prehension of its Direction (content) into the field's space. Pure: no DOM,
// no STATE, deterministic, so they unit-test trivially and the char-budget
// arithmetic (which silently clipped titles before — "…the never-reachable
// horizon of ma") is now compiler-checked.
//
// Behavior is preserved EXACTLY from penelope.js (r34/r35 tuning); only the types
// are new. The monolith calls these across the strangler seam (window.PenelopeFit)
// so nothing in penelope.js changes except (later) preferring this when present.

import { type Kind, isLure } from "./ontology.js";

// ── text → wrapped extent ───────────────────────────────────────────────────

/** Card height that FITS the wrapped title (r34). The old mass-derived height
 *  clipped long titles; estimate wrapped lines from the (90-char-capped) content
 *  at the card's text width so the box grows to hold it. */
export function cardFitHeight(text: string, _kind?: Kind | string | null): number {
  const shown = (text || "").slice(0, 90);
  const charsPerLine = 23; // ~152px text area at 11px font
  const lines = Math.max(1, Math.min(5, Math.ceil(shown.length / charsPerLine)));
  const KIND_BAR = 15;
  const FOOT = 18;
  const TITLE_LINE = 14;
  const PAD = 6;
  return KIND_BAR + PAD + lines * TITLE_LINE + FOOT;
}

// ── sublime green-stars: content-fit BOTH dimensions (r35) ──────────────────
// rem-residual-green-star-sublime-cards: short lures shouldn't be over-wide and
// long ones shouldn't clip. Width and height are computed from the SAME char
// budget so they always agree.
const SUBLIME_CLIP = 90;
const SUBLIME_CHARW = 7.0;
const SUBLIME_MINW = 140;
const SUBLIME_MAXW = 300;

export function sublimeFitWidth(text: string): number {
  const n = Math.min((text || "").length, SUBLIME_CLIP);
  // one-line width for short lures; cap so long ones wrap instead of stretching
  return Math.round(Math.max(SUBLIME_MINW, Math.min(SUBLIME_MAXW, 34 + n * SUBLIME_CHARW)));
}

export function sublimeFitHeight(text: string): number {
  const n = Math.min((text || "").length, SUBLIME_CLIP);
  const charsPerLine = Math.max(8, Math.floor((sublimeFitWidth(text) - 34) / SUBLIME_CHARW));
  const lines = Math.max(1, Math.min(4, Math.ceil(n / charsPerLine)));
  return 18 + lines * 17;
}

// ── legacy mass→height (kept for any callers) ───────────────────────────────
/** Legacy: height from prehension-mass. Superseded by cardFitHeight for cards,
 *  retained because the monolith may still call it. */
export function cardHeight(mass: number): number {
  return 40 + Math.min(mass, 5) * 4;
}

// ── text helpers ────────────────────────────────────────────────────────────

/** A sprint's short display name: drop the "Sprint:" prefix and anything after
 *  the first em/en/hyphen-dash, cap at 28 chars. Falls back to the full content
 *  if that empties it. */
export function sprintShortName(content: string): string {
  let s = (content || "").replace(/^Sprint:\s*/i, "");
  const dash = s.search(/\s[—–-]\s/);
  if (dash > 0) s = s.slice(0, dash);
  return s.trim().slice(0, 28) || content;
}

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escape text for safe innerHTML interpolation. */
export function escapeHtml(s: unknown): string {
  return String(s).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);
}

// ── the unified card-extent read (the ontology-facing entry point) ──────────
/** Prehend content + kind into the card's spatial extent. A lure (∞ mass) reads
 *  as its sublime star-extent; everything else as a text-fitted card. This is the
 *  one function the renderer should ask; the others are its parts. */
export function cardExtent(
  content: string,
  kind: Kind | null,
): { readonly w: number; readonly h: number } {
  if (kind === "sublime") {
    return { w: sublimeFitWidth(content), h: sublimeFitHeight(content) };
  }
  if (kind === "event-horizon") {
    return { w: 300, h: 40 };
  }
  // isLure covers sublime/event-horizon above; remaining lures (if any) and all
  // ordinary occasions fit their text.
  void isLure;
  return { w: 168 /* CARD_W in the monolith */, h: cardFitHeight(content, kind) };
}
