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

// ── SLUG: branded occasion-identity ─────────────────────────────────────────
// A Slug is a string that has been recognized as naming an occasion. The brand
// is phantom (erased at runtime) — it costs nothing and stops a raw string from
// standing in for an occasion's name at a call site that means the graph.
declare const OccasionBrand: unique symbol;
export type Slug = string & { readonly [OccasionBrand]: "occasion" };

/** Recognize a string as an occasion-identity. The single sanctioned crossing
 *  from raw text into the branded domain — put API/DOM reads through here. */
export function asSlug(s: string): Slug {
  return s as Slug;
}

// ── SOCIETY: an enduring frame, the thing modality is read THROUGH ──────────
// A Society is Whitehead's enduring object: a route of occasions sharing a
// defining characteristic — i.e. an IAP / stakeholder / frame / observer-line.
// It is the level ABOVE a single occasion. Modality is read-at-prehension
// THROUGH a society: the same node reads salt to one frame, volatile to another
// (exactly spike.board_card(observer_line) in SQL). So a Society is not data you
// mutate; it is a lens you read by. (Hallie: `const user: Society = getSociety("user")`.)
declare const SocietyBrand: unique symbol;
export type Society = string & { readonly [SocietyBrand]: "society" };

/** Recognize a named enduring frame (stakeholder / IAP / observer-line). The
 *  sanctioned crossing from a raw frame-name into the society domain. A null/empty
 *  name means the unframed/aggregate reading (no particular present). */
export function getSociety(name: string | null | undefined): Society | null {
  return name ? (name as Society) : null;
}

// ── CONCRESCENCE: the subscription primitive, named honestly ────────────────
// DESIGN SKETCH (Hallie: `user.onConcrescence((u, old_u, mutation, cause) => …)`).
// Types only — no runtime here yet; this is the shape to redline before any store
// is built. The bet: name the subscription `onConcrescence`, not `onChange`, so the
// callback says what actually happens — a NEW occasion of the society BECOMES, the
// prior one PERISHES (immutable, still readable as lineage), out of a felt datum,
// caused by some other occasion's perishing.

/** What provoked a becoming. `datum` = the prehended content that was felt (the
 *  "action"); `cause` = the efficient cause — the occasion/society whose perishing
 *  triggered this concrescence (null = self-initiated / boundary). This is what
 *  reactive APIs usually drop: the lineage of the change, made first-class. */
export interface Provocation<D = unknown> {
  readonly datum: D;
  readonly cause: Slug | Society | null;
}

/** Fires when a new occasion of the society becomes.
 *  @param next  the superject that just became (the new reading)
 *  @param prior the occasion that just perished (past, immutable, still legible)
 *  @param by    the provocation: what was felt, and what caused it */
export type ConcrescenceListener<T> = (
  next: T,
  prior: T,
  by: Provocation,
) => void;

/** The becoming: a pure function that integrates the MULTIPLICITY of prehended
 *  data into the next occasion. Concrescence is the integration of MANY feelings
 *  into one satisfaction, so the becoming receives a LIST of data (Hallie). The
 *  prior occasion is NOT a parameter — for a society, the prehension of the prior
 *  member is IMPLICIT (the society IS the route; it already holds its predecessor).
 *  You pass only the ADDITIONAL data being integrated; `prior` is given for free.
 *    `prehend((prior, data) => ({...prior, ...integrate(data)}), [d1, d2, …])`
 *  This is EXACTLY useEffect(fn, [deps]) (Hallie): the deps-list is the prehended
 *  multiplicity, the fn is the concrescence, the prior render's deps are held
 *  implicitly by the runtime — never passed. React's effect system is a society
 *  prehending a deps-list with the predecessor implicit. Built independently,
 *  without the word. [[fe-state-is-process-metaphysics]] */
export type Prehend<T, D = unknown> = (prior: T, data: ReadonlyArray<D>) => T;

/** A society you can read a current occasion from, drive into a new becoming, and
 *  subscribe to. The whole store:
 *    · read(through?)        — read-at-prehension, optionally through a frame
 *    · prehend(fn, data[])   — integrate a multiplicity into a new occasion; prior
 *                              is implicit (the society holds it). = useEffect(fn,[deps]).
 *    · onConcrescence        — fires when a becoming completes; returns unsubscribe
 *    · readPrehensionStack   — the constitution, one hop (immediate feelings)
 *    · readPrehensionTree    — the constitution, recursively (the whole lineage tree)
 *  Smaller than Redux's action/reducer/dispatch/selector ceremony because the
 *  metaphysics collapses it. */
export interface EnduringSociety<T, D = unknown> {
  readonly name: Society;
  read(through?: Society | null): T;
  prehend(fn: Prehend<T, D>, data?: ReadonlyArray<D>, why?: Provocation): T;
  onConcrescence(listener: ConcrescenceListener<T>): () => void;
  /** The read turned INWARD, ONE hop: the immediate feelings that concresced into
   *  this occasion, each carrying the society/frame it was felt THROUGH. "How an
   *  actual entity becomes constitutes what it is" (Whitehead's principle of process).
   *  (Hallie: `user.readPrehensionStack(context?).map(a => a.context.name)`.) */
  readPrehensionStack(through?: Society | null): ReadonlyArray<FeltPrehension<T>>;
  /** The constitution as a TREE (Hallie: "it's a tree — we can read the whole
   *  prehension tree"). A prehension is itself an occasion with its own prehensions,
   *  so the stack is the root of a tree; recurse to `depth` (default: whole lineage).
   *  This is /focus's 2-hop grounds generalized to N-hop — the field's vertical axis
   *  (read top=future to bottom=past) AS a data structure. */
  readPrehensionTree(depth?: number, through?: Society | null): FeltPrehension<T>;
}

/** One feeling in an occasion's constitution — recursively, a NODE in the
 *  prehension TREE. `context.name` answers "whose reading is this?" so a tree
 *  enumerates (and nests) the societies that contributed feelings (the aggregate
 *  frame, made walkable — the stakeholder-frame hit/miss substrate). `grounds` are
 *  the feelings THIS feeling itself prehended (the recursion; empty at a leaf or at
 *  the read's depth bound). `phase` = how settled; `positive` = felt-in vs felt-OUT
 *  (Whitehead's two ways of taking account — the negative prehension is the
 *  deliberately-not-felt, the buried thing grief-work needs legible). */
export interface FeltPrehension<T = unknown> {
  readonly datum: T;
  readonly context: { readonly name: Society };
  readonly grounds: ReadonlyArray<FeltPrehension<T>>;
  readonly phase: Phase;
  readonly positive: boolean;
}

// ── PHASE: the inertia order ────────────────────────────────────────────────
// Listed weakest→strongest so the array index IS the inertia rank. Adding a
// phase means adding it here in its rightful place; nothing else needs to know.
export const PHASES = ["volatile", "fluid", "salt", "locked"] as const;
export type Phase = (typeof PHASES)[number];

/** Inertia rank: how strongly the occasion resists re-decision. Higher = more
 *  settled / more actual. Derived from PHASES order, never hand-numbered. */
export const inertia = (p: Phase): number => PHASES.indexOf(p);

/** The inertia comparison, in the ontology's own words. `a` is more actual than
 *  `b` when it has settled further along volatile→fluid→salt→locked. */
export const moreActual = (a: Phase, b: Phase): boolean => inertia(a) > inertia(b);

/** A read off the API may be any string (or null) — narrow it to a Phase, or
 *  fall back to the least-settled reading. Reads-at-prehension are never trusted
 *  to already be legal; we make them legal here, loudly defaulting to volatile. */
export function asPhase(s: string | null | undefined): Phase {
  return (PHASES as readonly string[]).includes(s ?? "") ? (s as Phase) : "volatile";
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
] as const;
export type Kind = (typeof KINDS)[number];

export function asKind(s: string | null | undefined): Kind | null {
  return (KINDS as readonly string[]).includes(s ?? "") ? (s as Kind) : null;
}

/** A lure has ∞ mass — the green lights every stratum falls toward. They stay
 *  iconic-crisp (recede in POSITION, not in focus), so geometry/fuzz treat them
 *  as a kind apart. (renderField: isLure.) */
export const isLure = (k: Kind | null): boolean =>
  k === "event-horizon" || k === "sublime";

// ── FUZZ: actuality as a unit, 0=sharp .. 1=haze ────────────────────────────
declare const FuzzBrand: unique symbol;
export type Fuzz = number & { readonly [FuzzBrand]: "actuality" };

/** Clamp a raw number into the actuality unit [0,1]. The one way to mint a Fuzz,
 *  so a Fuzz is always in-range by construction. */
export function asFuzz(n: number): Fuzz {
  return Math.max(0, Math.min(1, n)) as Fuzz;
}
