// Penelope frontend — the TYPED domain the monolith (penelope.js) never had.
// This is the first strangled slice: the graph-traversal view. The old JS keeps
// running untouched beside it (no dark period — strangler-fig, not big-bang).
//
// Ontology note (PHILOSOPHY.md): a node is an OCCASION — a perished actuality
// held only as its Direction (content). Phase/kind are read, not substance; we
// carry them as plain reads off the API, never mutate them here. Edges are
// PREHENSIONS — the only relation. No `is`.

/** A node as the API returns it for a focus/traversal view. */
export interface Occasion {
  readonly slug: string;
  readonly content: string;
  readonly kind: string | null;
  readonly phase: string | null;
}

/** A live prehension (edge): subject --predicate--> object. */
export interface Prehension {
  readonly source: string; // subject slug
  readonly target: string; // object slug
  readonly predicate: string;
}

/** A perished actual event in a node's lineage (a commit). */
export interface PerishEvent {
  readonly commit_sha: string;
  readonly rotation_tag: string | null;
  readonly remainder: string | null;
}

/** The shape of GET /focus/{slug} — the center + 2-hop grounds + commit events. */
export interface FocusData {
  readonly center: Occasion;
  /** Occasions that LURE the center — they prehend it (sublimes/versions/sprints/stories
   *  reaching toward it). The backend walks `object = center` for these; they belong UP
   *  (future/ideal). Optional for back-compat with an older /focus that omitted them. */
  readonly lures?: ReadonlyArray<Occasion>;
  /** What the center prehends — its origins (the remainders it gathered). DOWN (past). */
  readonly grounds: ReadonlyArray<Occasion>;
  readonly events: ReadonlyArray<PerishEvent>;
  readonly edges: ReadonlyArray<{ source: string; target: string; predicate: string }>;
}

/** Where a related node sits on the standing spatial grammar: up=lure(future),
 *  down=origin(past), center=the focused occasion. Read from kind, not stored. */
export type Role = "center" | "lure" | "origin" | "event";

/** A node positioned for render. The Role is COMPUTED (read-at-prehension),
 *  never a column on the datum. */
export interface PlacedNode {
  readonly slug: string;
  readonly content: string;
  readonly kind: string | null;
  readonly phase: string | null;
  readonly role: Role;
  x: number;
  y: number;
  readonly w: number;
  readonly h: number;
}
