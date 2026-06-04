// Penelope's metaphysics, AS TYPES. (Hallie: "a TS that inherits the penelope
// metaphysics.") The schema refuses illegal states in SQL; this module refuses
// them in the compiler. Every later strangle slice imports its vocabulary from
// here, so the ontology is declared ONCE and inherited, never re-described.
//
// PHILOSOPHY.md grounding:
//   · An OCCASION is a perished actuality, held only as its Direction (content).
//   · PHASE is inertia — how much an occasion resists re-decision. It is an
//     ORDER (volatile → fluid → salt → locked), not a set of flat labels, so
//     "more actual than" is a real, total comparison the compiler understands.
//   · A SLUG names one occasion. It is not arbitrary text — you cannot hand the
//     graph a raw string where it asks for an occasion-identity. (Branded.)
//   · FUZZ/fidelity is how ACTUAL a projection is, read 0..1 (0 = salted/sharp,
//     1 = volatile/haze). It is a unit, not a loose number.
//   · KIND is the occasion's sort. The set is closed (the graph knows its kinds).
//   · There is no `is`. The only relation is PREHENSION.
/** Recognize a string as an occasion-identity. The single sanctioned crossing
 *  from raw text into the branded domain — put API/DOM reads through here. */
export function asSlug(s) {
    return s;
}
/** Recognize a named enduring frame (stakeholder / IAP / observer-line). The
 *  sanctioned crossing from a raw frame-name into the society domain. A null/empty
 *  name means the unframed/aggregate reading (no particular present). */
export function getSociety(name) {
    return name ? name : null;
}
// ── PHASE: the inertia order ────────────────────────────────────────────────
// Listed weakest→strongest so the array index IS the inertia rank. Adding a
// phase means adding it here in its rightful place; nothing else needs to know.
export const PHASES = ["volatile", "fluid", "salt", "locked"];
/** Inertia rank: how strongly the occasion resists re-decision. Higher = more
 *  settled / more actual. Derived from PHASES order, never hand-numbered. */
export const inertia = (p) => PHASES.indexOf(p);
/** The inertia comparison, in the ontology's own words. `a` is more actual than
 *  `b` when it has settled further along volatile→fluid→salt→locked. */
export const moreActual = (a, b) => inertia(a) > inertia(b);
/** A read off the API may be any string (or null) — narrow it to a Phase, or
 *  fall back to the least-settled reading. Reads-at-prehension are never trusted
 *  to already be legal; we make them legal here, loudly defaulting to volatile. */
export function asPhase(s) {
    return PHASES.includes(s ?? "") ? s : "volatile";
}
// ── KIND: the closed set of occasion-sorts ──────────────────────────────────
export const KINDS = [
    "sprint",
    "version",
    "user-story",
    "user-frame",
    "remainder",
    "proposition",
    "projection",
    "artifact",
    "sublime",
    "event-horizon",
    "dread",
];
export function asKind(s) {
    return KINDS.includes(s ?? "") ? s : null;
}
/** A lure has ∞ mass — the green lights every stratum falls toward. They stay
 *  iconic-crisp (recede in POSITION, not in focus), so geometry/fuzz treat them
 *  as a kind apart. (renderField: isLure.) */
export const isLure = (k) => k === "event-horizon" || k === "sublime";
/** Clamp a raw number into the actuality unit [0,1]. The one way to mint a Fuzz,
 *  so a Fuzz is always in-range by construction. */
export function asFuzz(n) {
    return Math.max(0, Math.min(1, n));
}
//# sourceMappingURL=ontology.js.map