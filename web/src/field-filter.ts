// THE STRANGLED FILTER: the gravity-field's decision about WHAT TO SHOW, lifted out
// of the 1500-line renderField in penelope.js into typed predicate logic. Hallie's
// standing order: "get that shit out of penelope.js as much as possible."
//
// The field is a ribbon of every occasion the graph holds — ~230 nodes, ~5000px tall,
// 82% of it volatile haze (raw remainders + unpromoted stories). A newcomer can't scan
// the live plan through that. The fix is NOT deletion — "the past is one toggle away"
// is the field's ethos. The fix is a second filter AXIS that collapses the haze to
// reveal the live SKELETON, with the detail one toggle back.
//
// ── The metaphysics, as the filter axis ─────────────────────────────────────
// A filter is a reading of ACTUALITY. We don't enumerate kinds (brittle: the closed
// KIND set grows, and a per-kind checklist re-describes the ontology badly). We read
// PHASE — the inertia order (volatile → fluid → salt → locked) — and FUZZ, the
// actuality unit. The question "show me the structure" IS "show me what has achieved
// enough actuality": a node still volatile is a felt-but-unsettled projection, haze;
// a node that has settled to fluid/salt/locked is load-bearing plan. So:
//
//   structureOnly survives  ⟺  moreActual(phase, volatile)  ∨  isLure(kind)
//
// expressed with ontology.moreActual (the inertia comparison in the ontology's own
// words) against a THRESHOLD phase. Lures (∞ mass — the green lights every stratum
// falls toward) ALWAYS stay, by isLure, regardless of phase: they recede in POSITION,
// not in focus, so a filter that reasons about settledness must never touch them.
//
// The two axes compose orthogonally into a small filter-STATE:
//   · showPast       — the existing axis: hide shipped/perished (salt) work-nodes.
//   · structureOnly  — the new axis: hide the volatile haze, keep the skeleton.
//
// This module is pure: predicate logic over the node fields the field already reads
// (phase, kind, fuzz). No DOM, no STATE — it unit-tests trivially, and the monolith
// calls it across the strangler seam (window.PenelopeFieldFilter), exactly like
// window.PenelopeTraversal. The old path keeps working if the seam is absent:
// renderField falls back to its inline predicate.

import {
  type Phase,
  type Kind,
  type Fuzz,
  asPhase,
  asKind,
  asFuzz,
  isLure,
  moreActual,
} from "./ontology.js";

// ── what the filter reads off a node ────────────────────────────────────────
// The minimum a node must expose to be filtered: its inertia (phase), its sort
// (kind), and — optionally — the renderer-computed actuality (fuzz). These are
// exactly the fields renderField already holds per node; the predicate asks for
// nothing the field doesn't already know. Raw reads (off STATE.props / the API)
// are narrowed at the boundary, never trusted to already be legal.
export interface FieldNode {
  readonly phase: Phase | string | null;
  readonly kind: Kind | string | null;
  /** the renderer's per-node actuality, 0=sharp..1=haze (renderField.fuzzOf).
   *  Optional: the structure cut is defined on PHASE so it works without it, but
   *  when present it gives a second, finer expression of the same axis. */
  readonly fuzz?: number;
  /** the LIVE resolution read (GET /propositions): the slug of the story/bugfix
   *  that rested this remainder, or null while the miss is still open. This is a
   *  read-at-prehension, NOT a stored status — the version history can't lie
   *  (PHILOSOPHY.md §5/§7). A remainder with a non-null resolved_into is a solved
   *  problem; it must fall off the live worry-surface like any other past, not keep
   *  re-appearing as volatile. We never stamp it; we read it each render. */
  readonly resolved_into?: string | null;
}

// ── the filter STATE — two orthogonal axes ──────────────────────────────────
/** The field's filter state. Adding an axis means adding a field here and a clause
 *  in `survives`; nothing else needs to know. */
export interface FieldFilter {
  /** show shipped/perished (salt) work-nodes. false = the live birds-eye. */
  readonly showPast: boolean;
  /** collapse the volatile haze to the live skeleton (sprints/versions/lures/
   *  grounded work). false = the full ribbon, detail and all. */
  readonly structureOnly: boolean;
}

/** The field's opening reading: live birds-eye, full structure. The newcomer sees
 *  the plan, not the haze; both axes are one toggle from their other state. */
export const DEFAULT_FILTER: FieldFilter = {
  showPast: false,
  structureOnly: false,
};

// ── the actuality THRESHOLD for "structure" ─────────────────────────────────
// A node is structure if it has settled PAST volatile — i.e. it is more actual than
// the haze. "volatile" is the floor of the inertia order, so this reads cleanly as
// moreActual(phase, THRESHOLD). Stated as a Phase constant so it moves with PHASES.
const STRUCTURE_THRESHOLD: Phase = "volatile";

/** The fuzz above which a node reads as haze, when fuzz is available. This is the
 *  SAME axis as the phase threshold, finer-grained: PHASE_FUZZ in renderField maps
 *  volatile→0.75, fluid→0.4, salt/locked→0. The midpoint 0.575 sits between fluid
 *  and volatile, so "fuzz ≥ HAZE_FUZZ" ⟺ "phase is volatile" for ungrounded nodes,
 *  while a volatile node the field has nonetheless grounded reads sharper and is
 *  KEPT. Expressed as a Fuzz so it is in-range by construction. */
export const HAZE_FUZZ: Fuzz = asFuzz(0.575);

// ── the predicates ──────────────────────────────────────────────────────────
/** Is this a lure? Lures (event-horizon / sublime, ∞ mass) ALWAYS survive every
 *  filter — the green lights the whole field aims at. Narrows the raw kind read. */
export function isLureNode(n: FieldNode): boolean {
  return isLure(asKind(n.kind));
}

/** Has this node achieved enough actuality to be STRUCTURE? True for lures (always),
 *  and for any node settled past volatile. When the renderer-computed fuzz is present
 *  it is the finer reading of the same axis: a volatile node the field has grounded
 *  crisp (low fuzz) reads as structure too — the haze is what is BOTH volatile AND
 *  ungrounded, which is exactly what fuzz already encodes. */
export function isStructure(n: FieldNode): boolean {
  if (isLureNode(n)) return true;
  const phase = asPhase(typeof n.phase === "string" ? n.phase : null);
  if (moreActual(phase, STRUCTURE_THRESHOLD)) return true;
  // phase is volatile; consult fuzz as the finer actuality read, if the field gave it.
  if (typeof n.fuzz === "number") return asFuzz(n.fuzz) < HAZE_FUZZ;
  return false;
}

/** Is this node shipped/perished PAST that the live birds-eye hides? A salt (perished)
 *  work-node, never a lure. Mirrors renderField.isPastSalt but reasons by phase, not a
 *  hand-kept kind list: a salt lure is never past (lures don't perish), and a salt
 *  structural occasion IS the shipped past. */
export function isPastSalt(n: FieldNode): boolean {
  if (isLureNode(n)) return false;
  return asPhase(typeof n.phase === "string" ? n.phase : null) === "salt";
}

/** Is this a RESTED remainder — a miss that has already been metabolized? A remainder
 *  whose LIVE resolved_into read names the story/bugfix that resolved it. 62 such misses
 *  still render volatile on the field ("we keep re-worrying solved problems"): the miss
 *  perished into a resolution, but its node phase never moved, so the structure axis
 *  can't see it. This reads the RESOLUTION directly, at prehension, never trusting a
 *  stored phase — a resolved remainder reads as PERISHED/past exactly like past-salt,
 *  and is hidden from the live field by the same showPast toggle. Only remainders rest
 *  this way; a non-null resolved_into on any other kind is not our concern. The read is
 *  null-safe: an OPEN remainder (resolved_into null/absent) is NOT rested and still
 *  shows. */
export function isRestedRemainder(n: FieldNode): boolean {
  if (asKind(n.kind) !== "remainder") return false;
  const resolved = n.resolved_into;
  return typeof resolved === "string" && resolved.length > 0;
}

/** THE field-filter decision: does this node survive the current filter state? The
 *  one predicate renderField asks. Every axis ANDs together — a node must clear every
 *  active filter. `structureOnly` hides the volatile haze; `!showPast` hides the
 *  shipped past AND the rested (resolved) remainders — both are perished, off the live
 *  worry-surface, one toggle away. Lures clear every axis (neither haze, nor past, nor
 *  a remainder). */
export function survives(n: FieldNode, f: FieldFilter): boolean {
  if (f.structureOnly && !isStructure(n)) return false;
  if (!f.showPast && isPastSalt(n)) return false;
  if (!f.showPast && isRestedRemainder(n)) return false;
  return true;
}

// ── the seam ────────────────────────────────────────────────────────────────
// The strangler seam (like window.PenelopeTraversal in main.ts): the monolith's
// renderField calls THIS for its filter decision when present, and falls back to its
// inline predicate when absent — so the old path never breaks. The state itself stays
// owned by the monolith (it holds STATE and re-renders on toggle); this module owns
// only the DECISION.
export interface FieldFilterGlobal {
  /** does this node survive the given filter state? the field's filter decision. */
  survives(n: FieldNode, f: FieldFilter): boolean;
  /** the structure predicate alone (for the toggle's count / debugging). */
  isStructure(n: FieldNode): boolean;
  /** the past-salt predicate alone (the existing axis). */
  isPastSalt(n: FieldNode): boolean;
  /** the rested-remainder predicate alone: a miss resolved into a story/bugfix
   *  (read live off resolved_into). Off the live field by default, one toggle away. */
  isRestedRemainder(n: FieldNode): boolean;
  /** the opening filter state. */
  readonly DEFAULT_FILTER: FieldFilter;
}

export const fieldFilterSeam: FieldFilterGlobal = {
  survives,
  isStructure,
  isPastSalt,
  isRestedRemainder,
  DEFAULT_FILTER,
};

declare global {
  interface Window {
    PenelopeFieldFilter?: FieldFilterGlobal;
  }
}

// Mount the seam if we're in a browser. Importing this module is enough to wire it;
// no host container is needed, so it can't fail like the traversal mount can. Guarded
// so the module also imports cleanly in a node test harness (no window).
if (typeof window !== "undefined") {
  window.PenelopeFieldFilter = fieldFilterSeam;
}
