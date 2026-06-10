// THE STRANGLED "GRAVITY FIELD" VIEW (strangled from penelope.js — renderField).
//
// This is the LAST and biggest render function: the field-mode SVG of EVERY occasion
// the graph holds, laid out as a sprint-stratified ribbon (top=future/lures →
// bottom=past/hamartia). Unlike focusview, this view runs NO force simulation — the
// layout is DETERMINISTIC (sprintStratifiedLayout, a pure placement). So a LARGE part
// of renderField is genuinely PURE and equiv-proven here (web/fieldview.equiv.mjs):
//
//   PURE (proven, this file, byte/number-identical to the monolith):
//     · fieldWidth        — the W = max(640, parentW − 24) viewport-bounding calc.
//     · fuzzOf            — phase + grounding-density + leaning-on-dissolved-ground → fuzz.
//     · isHorizon/isLure/isPastSalt/dropSprint — the node classification predicates.
//     · buildBuckets      — slug→bucket ("doable"/"concresce"/"invalid") from the rerack.
//     · fieldNodes        — turning STATE.props (post-filter) into the node model
//                           (mass/horizon/bucket/fuzz + w/h sizing per kind).
//     · sprintStratifiedLayout — the ENTIRE deterministic placement (seriality strata,
//                           BFS ownership, rank bands, wrap-to-width, x/y assignment).
//     · fieldHeight       — the grow-down-to-fit H2.
//     · clip / KIND_LABEL / fieldNodeHtml — the node-face innerHTML (horizon / green-
//                           star / card), verbatim from the monolith's node.html(d => …).
//     · fuzzOpacity / fuzzFilter — the fuzz→fidelity style derivations.
//
//   IMPURE (the thin shell below — NOT proven, correct for a DOM view):
//     · d3 select/append/attr chains, EDGE.defs/draw/tick, the a11y tree DOM wiring,
//       the filter-toggle buttons, openDrawer click/keydown handlers, scrollIntoView,
//       and the FIELD_FILTER / window.PenelopeFieldFilter seam reads (passed in via deps).
//
// The field FILTER decision is already strangled (web/src/field-filter.ts); this view
// calls it through deps.fieldFilter (the seam) exactly as the monolith does, with the
// same inline past-salt fallback. penelope.js is untouched and still runs.

import { escapeHtml, cardFitHeight, sublimeFitWidth, sublimeFitHeight } from "./fit.js";

const CARD_W = 168;

// ── the data renderField reads off STATE (the shape this view consumes) ───────
// Kept structurally loose (STATE.props is dynamic JSON); we read the same fields the
// inline renderField read. A "prop" is one occasion; a "prehension" is one edge.
export interface FieldProp {
  readonly slug: string;
  readonly content?: string | null;
  readonly phase?: string | null;
  readonly kind?: string | null;
  readonly prehension_density?: number | null;
  readonly resolved_into?: string | null;
  readonly is_current?: boolean | null;
}
export interface FieldEdge {
  readonly subject: string;
  readonly object: string;
  readonly predicate: string;
}
export interface FieldSprint {
  readonly slug: string;
  readonly is_current?: boolean | null;
}
/** The rerack buckets (STATE.rerack): which slugs are do-able now / concrescing /
 *  invalidated. Each is a list of {slug}. */
export interface FieldRerack {
  readonly do_able_now?: ReadonlyArray<{ readonly slug: string }> | null;
  readonly concrescing?: ReadonlyArray<{ readonly slug: string }> | null;
  readonly invalidated?: ReadonlyArray<{ readonly slug: string }> | null;
}
/** The slice of STATE the field reads. */
export interface FieldState {
  readonly props: Readonly<Record<string, FieldProp>>;
  readonly prehensions?: ReadonlyArray<FieldEdge> | null;
  readonly sprints?: ReadonlyArray<FieldSprint> | null;
  readonly rerack?: FieldRerack | null;
}

/** The two-axis filter state (FIELD_FILTER in the monolith). */
export interface FieldFilterState {
  showPast: boolean;
  structureOnly: boolean;
}

export type Bucket = "doable" | "concresce" | "invalid" | undefined;

/** A field datum as the renderer + layout see it: the source fields the html/click
 *  reads, plus the computed model (mass/horizon/bucket/fuzz + box w/h) and the
 *  (mutable) x/y the deterministic layout writes. Built by `fieldNodes` (pure), then
 *  placed by `sprintStratifiedLayout` (pure), then drawn by d3 (impure). */
export interface FieldNode {
  readonly slug: string;
  readonly content?: string | null | undefined;
  readonly phase?: string | null | undefined;
  readonly kind?: string | null | undefined;
  readonly mass: number;
  readonly horizon: boolean;
  readonly bucket: Bucket;
  readonly fuzz: number;
  readonly w: number;
  readonly h: number;
  readonly is_current?: boolean | null | undefined;
  x: number;
  y: number;
}

// ── the PURE model (equiv-proven) ─────────────────────────────────────────────

/** The field width: viewport-bounded so the layout wraps and the page scrolls
 *  VERTICALLY (Hallie's legible=testable). Verbatim from the monolith:
 *    W = max(640, (parentWidth || svgWidth || 1000) − 24).
 *  The caller passes the already-resolved container width; this is the clamp. PURE. */
export function fieldWidth(containerWidth: number): number {
  return Math.max(640, containerWidth - 24);
}

/** Is this an event-horizon (the one bound, the wide bar)? PURE. */
export function isHorizon(p: FieldProp): boolean {
  return p.kind === "event-horizon";
}
/** Is this a lure (∞ mass — event-horizon OR sublime green-star)? PURE. */
export function isLureKind(p: FieldProp): boolean {
  return p.kind === "event-horizon" || p.kind === "sublime";
}

/** The set of slugs to drop when `hidden` sublimes are hidden: each hidden sublime PLUS its
 *  lured subtree — every node whose lure-path leads UP to it. PURE: walk backward from the
 *  hidden sublimes along incoming toward-the-sublime edges (subject --pred--> hidden), so a
 *  sprint precipitated from a hidden sublime, and the stories planned in that sprint, all drop.
 *  A node that ALSO leads to a VISIBLE sublime is KEPT (it still serves something you see) —
 *  so we only hide nodes whose every upward path is into hidden ground. Edge predicates that
 *  mean "leads toward / is gathered into": lures, plans, prehends, precipitates-from,
 *  depends-on, divides-into. (story-graph-toggle-prehension-filter, per-frame hide.)
 *
 *  SUPERSEDED (story-the-sublime-stays-its-tree-folds, 6/10): sublimes NEVER drop from the
 *  field — they are the fixed stars. The UI no longer passes them in `hidden`; the
 *  /hidden-sublimes doors remain (the field-sublimes panel stays) but the field no longer
 *  drives hide/show of the sublime NODE ITSELF. Only the TREE UNDER a card folds now, via
 *  per-card fold toggles (foldedCards session state). This function keeps working for
 *  possible future per-frame subtree hiding of non-sublime nodes; sublimes are filtered OUT
 *  of the `hidden` list by the renderField call-site before this function is called. */
export function hiddenSubtree(
  prehensions: ReadonlyArray<{ subject: string; predicate: string; object: string }>,
  hidden: ReadonlyArray<string>,
  allSublimes: ReadonlyArray<string>,
): Set<string> {
  const hiddenSet = new Set(hidden);
  if (!hiddenSet.size) return new Set();
  const TOWARD = new Set(["lures", "plans", "prehends", "precipitates-from", "depends-on", "divides-into"]);
  // incoming[obj] = subjects that point toward obj via a TOWARD predicate
  const incoming = new Map<string, string[]>();
  for (const e of prehensions) {
    if (!TOWARD.has(e.predicate)) continue;
    (incoming.get(e.object) ?? incoming.set(e.object, []).get(e.object)!).push(e.subject);
  }
  // reachableFrom(sublimeSet): all nodes that lead up into that set (transitive incoming).
  const reach = (seeds: Iterable<string>): Set<string> => {
    const seen = new Set<string>(seeds);
    const stack = [...seen];
    while (stack.length) {
      const cur = stack.pop()!;
      for (const sub of incoming.get(cur) ?? []) {
        if (!seen.has(sub)) { seen.add(sub); stack.push(sub); }
      }
    }
    return seen;
  };
  const intoHidden = reach(hiddenSet);
  const visibleSublimes = allSublimes.filter((s) => !hiddenSet.has(s));
  const intoVisible = reach(visibleSublimes);
  // drop = (the hidden sublimes themselves) ∪ (nodes into hidden but NOT into any visible).
  const drop = new Set<string>(hiddenSet);
  for (const slug of intoHidden) {
    if (hiddenSet.has(slug)) continue;            // the sublime node itself: always drop
    if (!intoVisible.has(slug)) drop.add(slug);   // serves only hidden ground → drop
  }
  return drop;
}

// ── PER-CARD FOLD STATE (story-the-sublime-stays-its-tree-folds) ──────────────
// Fold state is per-session VIEW STATE — NOT a graph fact, NOT persisted to the graph.
// Persisted only in localStorage (key "penelope.folds") as a JSON array of folded slugs.
// A fold is a read-frame: the card stays visible, its lineage tree (nodes that prehend
// TOWARD it) collapses. Sublimes never fold (they're the fixed stars).
//
// DEFAULT-FLIP NOTE: the current default is everything unfolded (Open Quiet = start-folded
// is a separate tentative fork being muslined). To flip the default to "start folded",
// change the single line in `initFoldState` marked "DEFAULT: unfolded" — swap the
// Set initialiser to include all foldable slugs. One line, one place.

const FOLD_STORAGE_KEY = "penelope.folds";

/** Load fold state from localStorage (or return empty = everything unfolded). */
export function loadFoldState(): Set<string> {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(FOLD_STORAGE_KEY);
      if (raw) return new Set(JSON.parse(raw) as string[]);
    }
  } catch {
    // ignore parse/storage errors — fail open (unfolded)
  }
  return new Set<string>(); // DEFAULT: unfolded ← flip default here (see note above)
}

/** Persist fold state to localStorage. */
export function saveFoldState(folded: Set<string>): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(FOLD_STORAGE_KEY, JSON.stringify([...folded]));
    }
  } catch {
    // ignore — session-only if storage unavailable
  }
}

/** The TOWARD predicates: edges that mean "this node prehends TOWARD / is gathered into".
 *  Walking these backward from a card reaches its lineage tree. */
export const TOWARD_PREDICATES = new Set([
  "lures", "plans", "prehends", "precipitates-from", "depends-on", "divides-into",
]);

/** Compute the set of slugs that form the lineage tree OF a given card: all nodes that
 *  prehend toward `rootSlug` transitively via TOWARD predicates, excluding nodes that
 *  ALSO reach a different visible root (so folding one card doesn't hide shared nodes),
 *  and excluding sublime/event-horizon nodes (fixed stars — they never fold away).
 *  PURE: same (prehensions, rootSlug, visibleSlugs, kindOf) → same set. Returns an empty
 *  set if the card has no incoming lineage, or if all its lineage nodes are shared. The
 *  root itself is NOT included (it stays visible as the fold anchor). */
export function cardLineageTree(
  prehensions: ReadonlyArray<{ subject: string; predicate: string; object: string }>,
  rootSlug: string,
  visibleSlugs: ReadonlySet<string>,
  /** optional: kind lookup so sublimes/horizons are never added to the fold-drop set. */
  kindOf?: (slug: string) => string | null | undefined,
): Set<string> {
  // incoming[obj] = subjects that point toward obj via a TOWARD predicate
  const incoming = new Map<string, string[]>();
  for (const e of prehensions) {
    if (!TOWARD_PREDICATES.has(e.predicate)) continue;
    if (!incoming.has(e.object)) incoming.set(e.object, []);
    incoming.get(e.object)!.push(e.subject);
  }

  // BFS backward from rootSlug: collect all nodes that prehend toward it
  const intoRoot = new Set<string>();
  const stack = [rootSlug];
  const visitedR = new Set<string>([rootSlug]);
  while (stack.length) {
    const cur = stack.pop()!;
    for (const sub of incoming.get(cur) ?? []) {
      if (visitedR.has(sub)) continue;
      visitedR.add(sub);
      intoRoot.add(sub);
      stack.push(sub);
    }
  }
  if (!intoRoot.size) return new Set<string>();

  // For each OTHER visible slug that isn't rootSlug, compute what it reaches (BFS backward).
  // A node shared with any other visible root stays visible even when rootSlug is folded.
  const intoOthers = new Set<string>();
  for (const other of visibleSlugs) {
    if (other === rootSlug) continue;
    const stack2 = [other];
    const visited2 = new Set<string>([other]);
    while (stack2.length) {
      const cur = stack2.pop()!;
      for (const sub of incoming.get(cur) ?? []) {
        if (visited2.has(sub)) continue;
        visited2.add(sub);
        intoOthers.add(sub);
        stack2.push(sub);
      }
    }
  }

  // lineage tree = nodes into rootSlug that are NOT into any other visible root,
  // and are NOT sublimes/event-horizons (fixed stars never fold away).
  const isFixedStar = (slug: string): boolean => {
    if (!kindOf) return false;
    const k = kindOf(slug);
    return k === "sublime" || k === "event-horizon";
  };
  const tree = new Set<string>();
  for (const slug of intoRoot) {
    if (intoOthers.has(slug)) continue;
    if (isFixedStar(slug)) continue;
    tree.add(slug);
  }
  return tree;
}

// FUZZ (r31): a projection renders at a FIDELITY = how actual it is. Crisp = salted +
// grounded (near-actual); fuzzy = volatile + ungrounded (far/speculative). Computed
// ONLY from phase (inertia) + grounding density + whether its ground dissolved
// (invalidated). fuzz ∈ [0,1]; 0 = sharp.
const PHASE_FUZZ: Record<string, number> = { salt: 0, locked: 0, fluid: 0.4, volatile: 0.75 };
/** A node's fuzz given the prop and its bucket (only the "invalid" bucket matters).
 *  Verbatim from the monolith's fuzzOf. PURE. */
export function fuzzOf(p: FieldProp, bucket: Bucket): number {
  if (isLureKind(p)) return 0; // green lights stay iconic-crisp (recede in POSITION, not focus)
  let f = PHASE_FUZZ[p.phase as string] ?? 0.6;
  const density = p.prehension_density ?? 0;
  f += density >= 3 ? 0 : (3 - density) * 0.08; // ungrounded → fuzzier (max +0.24)
  if (bucket === "invalid") f += 0.15; // leaning on dissolved ground → less real
  return Math.max(0, Math.min(1, f));
}

/** Build the slug→bucket map from the rerack (do_able_now / concrescing / invalidated).
 *  Verbatim from the monolith's bucketOf construction. PURE. */
export function buildBuckets(rerack: FieldRerack | null | undefined): Record<string, Bucket> {
  const bucketOf: Record<string, Bucket> = {};
  const r = rerack || {};
  (r.do_able_now || []).forEach((s) => (bucketOf[s.slug] = "doable"));
  (r.concrescing || []).forEach((s) => (bucketOf[s.slug] = "concresce"));
  (r.invalidated || []).forEach((s) => (bucketOf[s.slug] = "invalid"));
  return bucketOf;
}

/** The set of sprint slugs that plan something LIVE (a non-salt child). Used by the
 *  declutter rule to drop salted sprints that plan nothing live. PURE. */
export function liveSprintPlans(state: FieldState): Set<string> {
  const live = new Set<string>();
  (state.prehensions || []).forEach((e) => {
    if (e.predicate === "plans") {
      const child = state.props[e.object];
      if (child && child.phase !== "salt") live.add(e.subject);
    }
  });
  return live;
}

/** Declutter: a salted sprint that plans nothing live is perished history; drop it
 *  from the live field. Verbatim. PURE. */
export function dropSprint(p: FieldProp, livePlans: Set<string>): boolean {
  return p.kind === "sprint" && p.phase === "salt" && !livePlans.has(p.slug);
}

/** The inline past-salt predicate (the field-filter fallback when the seam is absent).
 *  Verbatim from the monolith's isPastSalt. PURE. */
export function isPastSaltInline(p: FieldProp): boolean {
  return (
    p.phase === "salt" &&
    !isLureKind(p) &&
    (p.kind === "user-story" ||
      p.kind === "version" ||
      p.kind === "proposition" ||
      p.kind === "artifact")
  );
}

/** The node box width per kind: horizon = wide banner (300); sublime = content-fit
 *  green-star width; everything else = standard CARD_W. Verbatim. PURE. */
export function nodeWidth(p: FieldProp): number {
  return isHorizon(p) ? 170 : p.kind === "sublime" ? sublimeFitWidth(p.content || p.slug) : CARD_W;
}
/** The node box height per kind: horizon = 40; sublime = content-fit star height;
 *  everything else = text-fitted card height. Verbatim. PURE. */
export function nodeHeight(p: FieldProp): number {
  return isHorizon(p)
    ? 84
    : p.kind === "sublime"
      ? sublimeFitHeight(p.content || p.slug)
      : cardFitHeight(p.content || p.slug, p.kind);
}

/** Shape the (already-filtered) props into the node model: mass (∞ for lures), horizon
 *  flag, bucket, fuzz, and box w/h. x/y start at 0 (the layout fills them). The caller
 *  passes the filtered+declutter-dropped prop list and the bucket map. Verbatim from the
 *  monolith's `.map(p => ({...}))`. PURE: same props+buckets → same nodes. */
export function fieldNodes(
  props: ReadonlyArray<FieldProp>,
  bucketOf: Record<string, Bucket>,
): FieldNode[] {
  return props.map((p) => ({
    slug: p.slug,
    content: p.content,
    phase: p.phase,
    kind: p.kind,
    is_current: p.is_current,
    mass: isLureKind(p) ? Infinity : (p.prehension_density ?? 0) + 1, // lures = ∞ mass
    horizon: isHorizon(p),
    bucket: bucketOf[p.slug],
    fuzz: fuzzOf(p, bucketOf[p.slug]),
    w: nodeWidth(p),
    h: nodeHeight(p),
    x: 0,
    y: 0,
  }));
}

// ── SPRINT-STRATIFIED layout (r30/r38) — PURE deterministic placement ─────────
// The field's vertical axis IS the sprint society in time AND the lure-cascade depth,
// unified. Top→bottom: horizon → sublimes → [latest sprint stratum] … [earliest] →
// hamartia. Within a stratum a node's order = prehension hop-distance from the sprint.
// Mutates each node's x/y in place (and returns the nodes for convenience). PURE:
// same (nodes, prehensions, byslug, W, sprints) → same final x/y on every node.
export function sprintStratifiedLayout(
  nodes: FieldNode[],
  prehensions: ReadonlyArray<FieldEdge>,
  byslug: Record<string, FieldNode>,
  W: number,
  _sprintList?: ReadonlyArray<FieldSprint>,
): FieldNode[] {
  // outgoing edges (subject → object): what a node leans toward / lures / plans.
  const out: Record<string, string[]> = {};
  nodes.forEach((n) => {
    out[n.slug] = [];
  });
  prehensions.forEach((e) => {
    if (byslug[e.subject] && byslug[e.object]) out[e.subject]!.push(e.object);
  });

  const isLure = (s: string): boolean => {
    const k = byslug[s]?.kind;
    return k === "event-horizon" || k === "sublime";
  };
  const isPast = (s: string): boolean => {
    const k = byslug[s]?.kind;
    return k === "remainder" || k === "hamartia";
  };
  const isSprint = (s: string): boolean => byslug[s]?.kind === "sprint";

  // Strata order from the SOCIETY's arrow of SERIALITY only — NOT clock time. Each
  // sprint `prehends` its predecessor; seriality-depth = position along that chain.
  // DEEPER = LATER = HIGHER (stratum 0 = the latest seriated sprint). A sprint with no
  // predecessor-edge is unseriated — it groups at the chain's head (depth 0).
  const allSprints = nodes.filter((n) => n.kind === "sprint").map((n) => n.slug);
  const predecessorOf: Record<string, string> = {};
  prehensions.forEach((e) => {
    if (e.predicate === "prehends" && isSprint(e.subject) && isSprint(e.object))
      predecessorOf[e.subject] = e.object; // subject is the LATER member
  });
  const seriality: Record<string, number> = {};
  function serial(s: string, seen = new Set<string>()): number {
    if (s in seriality) return seriality[s]!;
    if (seen.has(s)) return 0; // cycle guard
    seen.add(s);
    const p = predecessorOf[s];
    return (seriality[s] = p && isSprint(p) ? serial(p, seen) + 1 : 0);
  }
  allSprints.forEach((s) => serial(s));
  // deeper seriality = later = higher (stratum 0). Among equals, slug order (stable,
  // substance-free tiebreak — no clock).
  const sprintOrder = [...allSprints].sort(
    (a, b) => seriality[b]! - seriality[a]! || (a < b ? -1 : 1),
  );
  const stratumOf: Record<string, number> = Object.fromEntries(sprintOrder.map((s, i) => [s, i]));
  const nStrata = Math.max(sprintOrder.length, 1);

  // For every node, find its OWNING SPRINT and HOP-DISTANCE: BFS from each sprint
  // outward; the first sprint to reach a node (fewest hops) owns it. BFS in stratum
  // order so later sprints claim shared nodes first.
  const owner: Record<string, string> = {};
  const hop: Record<string, number> = {};
  sprintOrder.forEach((s) => {
    owner[s] = s;
    hop[s] = 0;
  });
  let frontier = sprintOrder.map((s) => s);
  let dist = 0;
  const seen = new Set(sprintOrder);
  while (frontier.length) {
    const next: string[] = [];
    dist += 1;
    frontier.forEach((cur) => {
      (out[cur] || []).forEach((t) => {
        if (seen.has(t)) return;
        if (isSprint(t) || isLure(t)) return; // sprints/lures aren't owned by a sprint
        seen.add(t);
        owner[t] = owner[cur]!;
        hop[t] = dist;
        next.push(t);
      });
    });
    frontier = next;
  }

  // assign a global RANK: ONE band per sprint stratum (r38 — the tall-ribbon fix).
  //   horizon = 0, sublimes = 1, sprint strata = 2+stratumIndex, past at the floor.
  const SUBLIME_ROWS = 2;
  const PAST_RANK = SUBLIME_ROWS + nStrata + 1; // everything past sinks here
  function rankOf(n: FieldNode): number {
    if (n.kind === "event-horizon") return 0;
    if (n.kind === "sublime") return 1;
    if (isPast(n.slug)) return PAST_RANK;
    const s = owner[n.slug];
    if (s == null) return PAST_RANK - 1; // unowned non-past — just above the floor
    return SUBLIME_ROWS + stratumOf[s]!; // the sprint + its stories share this rank
  }

  const bands: Record<number, FieldNode[]> = {};
  nodes.forEach((n) => {
    const r = rankOf(n);
    (bands[r] ??= []).push(n);
  });
  // within a band, the SPRINT leads (left), then its owned stories by hop-distance.
  Object.values(bands).forEach((row) =>
    row.sort(
      (a, b) =>
        (a.kind === "sprint" ? 0 : 1) - (b.kind === "sprint" ? 0 : 1) ||
        (hop[a.slug] || 0) - (hop[b.slug] || 0),
    ),
  );

  // ── place ranks top→bottom, wrapping each rank to fit W, scroll vertically. ──
  const ranks = Object.keys(bands).map(Number).sort((a, b) => a - b);
  const gapX = 24,
    gapY = 34,
    pad = 24;
  let y = 50;
  ranks.forEach((r) => {
    const row = bands[r]!;
    let lineW = pad;
    const lines: FieldNode[][] = [[]];
    row.forEach((n) => {
      if (lineW + n.w + gapX > W - pad && lines[lines.length - 1]!.length) {
        lines.push([]);
        lineW = pad;
      }
      lines[lines.length - 1]!.push(n);
      lineW += n.w + gapX;
    });
    lines.forEach((line) => {
      const total = line.reduce((s, n) => s + n.w + gapX, 0) - gapX;
      let x = Math.max(pad, (W - total) / 2);
      const rowH = Math.max(...line.map((n) => n.h));
      line.forEach((n) => {
        n.x = x + n.w / 2;
        n.y = y + rowH / 2;
        x += n.w + gapX;
      });
      y += rowH + gapY;
    });
    y += 18;
  });
  return nodes;
}

/** The grown-down canvas height: max(baseH, max(node.y + h/2) + 60). Verbatim from the
 *  monolith's H2. PURE. (baseH is the monolith's starting H = 520.) */
export function fieldHeight(nodes: ReadonlyArray<FieldNode>, baseH = 520): number {
  if (nodes.length === 0) return baseH;
  return Math.max(baseH, Math.max(...nodes.map((n) => n.y + n.h / 2)) + 60);
}

// ── node-face HTML (PURE) ─────────────────────────────────────────────────────

/** Truncate at a WORD boundary with an ellipsis — never mid-word. The full text is
 *  always in the card's title attr, so nothing is lost (r35). Verbatim. PURE. */
export function clip(s: string | null | undefined, n: number): string {
  s = s || "";
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(" ");
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).trimEnd() + "…";
}

/** Plain-language KIND labels for the newcomer; the poetic meaning lives in the title
 *  attr. Verbatim. */
export const KIND_LABEL: Readonly<Record<string, string>> = {
  "user-story": "story",
  sprint: "sprint",
  sublime: "goal",
  "event-horizon": "goal",
  remainder: "miss",
  artifact: "artifact",
  projection: "plan",
  proposition: "note",
  "user-frame": "person",
};

/** A node's face innerHTML — verbatim from the monolith's `node.html(d => …)`, extended with
 *  per-card fold toggles (story-the-sublime-stays-its-tree-folds). Three faces: the
 *  event-horizon banner, a sublime green-star (with optional fold count chip), or a bucketed
 *  card (with optional fold toggle). PURE given the same inputs. */
export function fieldNodeHtml(
  d: FieldNode,
  /** if non-null: the card has a foldable lineage tree with this many nodes. */
  foldCount: number | null = null,
  /** is the tree currently folded? */
  isFolded = false,
): string {
  if (d.horizon) {
    // the horizon wears the fruit in EVERY projection (Hallie 6/10): a legally
    // distinct fig newton — tan biscuit, fig seam, no trade dress.
    return `<div class="whl-fig" title="The Event Horizon — the apophatic bound · ∞ mass · recedes as you near it; not a goal, a limit">
        <div class="whl-fig-seam"></div>
        <div class="whl-fig-label">✦ The Event Horizon ✦</div>
      </div>`;
  }
  if (d.kind === "sublime") {
    // Sublimes keep their ✦ star; when a tree is folded under them, show the count chip.
    const chip = foldCount !== null && isFolded
      ? `<span class="gs-fold-chip" title="${foldCount} nodes folded under this star">▸ ${foldCount}</span>`
      : "";
    return `<div class="fld-greenstar" title="${escapeHtml(d.content || d.slug)} — a guiding goal that recedes as you near it">
        <span class="gs-star">✦</span>
        <span class="gs-title">${escapeHtml(clip(d.content || d.slug, 90))}</span>${chip}</div>`;
  }
  const cls = d.bucket === "doable" ? "fld-doable" : d.bucket === "invalid" ? "fld-invalid" : "";
  // Fold toggle: ▸/▾ + count if the card has a lineage tree (story-the-sublime-stays-its-tree-folds).
  // data-fold-toggle marks the element so the click handler can intercept it without opening the drawer.
  const foldToggle =
    foldCount !== null
      ? `<button class="fld-fold-toggle" data-fold-toggle="1" title="Show What Gets Us Here"
           aria-label="${isFolded ? "unfold" : "fold"} lineage tree (${foldCount} nodes)"
           aria-expanded="${!isFolded}">${isFolded ? "▸" : "▾"} ${foldCount}</button>`
      : "";
  return `<div class="fld-card ${cls}" data-phase="${d.phase}" title="${escapeHtml(d.content || d.slug)}">
        <div class="fld-kind">${KIND_LABEL[d.kind as string] || d.kind || "note"}</div>
        <div class="fld-title">${escapeHtml(clip(d.content || d.slug, 90))}</div>
        <div class="fld-foot"><span class="chip phase-${d.phase}">${d.phase}</span>${foldToggle}</div>
      </div>`;
}

/** fuzz → opacity: a gentle fade with speculativeness, always readable. Verbatim. PURE. */
export function fuzzOpacity(fuzz: number): string {
  return (1 - fuzz * 0.4).toFixed(2);
}
/** fuzz → drop-shadow filter (the soft halo that grows with speculativeness; never
 *  blurs the text). null below the 0.05 threshold. Verbatim. PURE. */
export function fuzzFilter(fuzz: number): string | null {
  return fuzz > 0.05
    ? `drop-shadow(0 0 ${(1 + fuzz * 7).toFixed(1)}px rgba(0,0,0,${(0.15 + fuzz * 0.25).toFixed(2)}))`
    : null;
}
/** The node's full aria-label (kind + current flag + content + phase). Verbatim. PURE. */
export function fieldAriaLabel(d: FieldNode): string {
  return (
    `${d.kind || "note"}${d.is_current ? " (current)" : ""}: ` +
    `${d.content || d.slug} — phase ${d.phase}`
  );
}

// ── the impure deps handed across the seam (NOT proven) ───────────────────────

/** A d3 selection — the slice renderField touches. Datum-keyed setters take a function
 *  in real d3; the slice reaches through `nodeAny` for those, so the declared surface
 *  here is the scalar/chaining one used by the svg-level plumbing. */
interface D3Sel {
  node(): (Element & { clientWidth: number; parentElement: Element | null }) | null;
  selectAll(sel: string): D3Sel;
  remove(): void;
  attr(name: string, value: string | number | null): D3Sel;
  append(tag: string): D3Sel;
  data(d: ReadonlyArray<FieldNode>): D3Sel;
  join(tag: string): D3Sel;
  on(ev: string, fn: (e: Event, d: FieldNode) => void): D3Sel;
  nodes(): Array<Element & { __data__: FieldNode }>;
}

/** The impure seam renderField needs handed in: STATE, the filter state + (optional)
 *  the strangled filter seam, d3 + the shared EDGE renderer, openDrawer, the re-render
 *  callback (the toggles call back into renderField), and escapeHtml is imported direct.
 *  Typed loosely on the d3/EDGE boundary on purpose — the slice calls the monolith's. */
export interface FieldViewDeps {
  /** the live STATE slice the field reads (props/prehensions/sprints/rerack). */
  readonly state: FieldState;
  /** the two-axis filter STATE (FIELD_FILTER) — owned by the monolith, mutated by the
   *  toggles here, read each render. */
  readonly filter: FieldFilterState;
  /** the strangled filter seam (window.PenelopeFieldFilter), if wired. When present the
   *  view uses its `survives`; when absent it falls back to the inline past-salt rule. */
  readonly fieldFilter?: {
    survives(
      n: { phase: string | null; kind: string | null; fuzz: number; resolved_into: string | null },
      f: FieldFilterState,
    ): boolean;
  } | null;
  /** the vendored d3 global (select + the static SVG ops). */
  readonly d3: { select(sel: string | Element): D3Sel };
  /** the shared EDGE renderer (defs/flip/draw/tick) from the monolith. */
  readonly EDGE: {
    flip(e: FieldEdge): { source: string; target: string; predicate: string };
    defs(svg: D3Sel): unknown;
    draw(g: D3Sel, links: ReadonlyArray<unknown>): unknown;
    tick(link: unknown): void;
  };
  /** open the node drawer (the click/Enter handler). */
  readonly openDrawer: (slug: string) => void;
  /** the sublimes THIS observer-frame hides (frame --hides--> sublime).
   *  SUPERSEDED for sublime nodes themselves (story-the-sublime-stays-its-tree-folds, 6/10):
   *  sublimes ALWAYS render in the field — they are the fixed stars. The /hidden-sublimes
   *  doors remain open (field-sublimes panel stays) but the field no longer drives sublime-
   *  node hide/show. Only the TREE UNDER a card folds via per-card fold toggles now.
   *  hiddenSublimes is still read here for possible non-sublime per-frame subtree hiding,
   *  but sublime slugs are stripped before reaching hiddenSubtree. */
  readonly hiddenSublimes?: ReadonlyArray<string>;
  /** toggle a sublime's visibility for the observer (POST hide/show, refetch, re-render).
   *  Wired to the ◎/⦰ control in the field-sublimes panel. The field-sublimes panel
   *  (below) is preserved; the UI no longer hides the sublime node itself, only its tree. */
  readonly onToggleSublime?: (sublime: string) => void;
  /** per-session fold state (mutable — toggled by the fold buttons). Loaded from
   *  localStorage "penelope.folds" on first render; mutated in-place + re-saved on toggle.
   *  Pass a Set<string> from loadFoldState(); the view owns it across re-renders. */
  readonly foldedCards?: Set<string>;
  /** re-render the field (the filter toggles call this — in the monolith it's
   *  renderField itself). */
  readonly rerender: () => void;
  /** the host document (for the floating filter buttons + scrollIntoView). Defaults to
   *  the global `document` in the shell. */
  readonly doc?: Document;
}

/** Light (or quench) every edge touching `slug` — the hover-lit lineage of the
 *  tuftification: edges rest at threshold ink (CSS) and earn full ink only when a
 *  card asks for them. DOM-side because it toggles classes on live d3 output;
 *  shared by ribbon and wheel. */
export function litLineage(svgEl: SVGSVGElement, slug: string, on: boolean): void {
  svgEl.querySelectorAll("g.link").forEach((el) => {
    const d = (el as Element & {
      __data__?: { source?: { slug?: string }; target?: { slug?: string } };
    }).__data__;
    if (!d) return;
    if (d.source?.slug === slug || d.target?.slug === slug) el.classList.toggle("lit", on);
  });
}

// ── the thin DOM/d3 shell (impure — NOT equiv-proven) ─────────────────────────

/**
 * Render the gravity field into the #field svg, faithfully to the monolith's
 * renderField. Pure decisions (width/fuzz/node-model/layout/height/html/styles) come
 * from the functions above; the SVG plumbing, a11y tree, filter toggles, click handlers,
 * and scroll-to-now are built here from the handed-in d3/EDGE/openDrawer/state. No
 * globals: STATE and FIELD_FILTER come through deps.
 *
 * @param svgEl the #field svg element (cleared + drawn into)
 * @param deps  the impure seam (state, filter, fieldFilter, d3, EDGE, openDrawer, rerender)
 */
export function renderField(svgEl: SVGSVGElement, deps: FieldViewDeps): void {
  const doc = deps.doc ?? document;
  const FIELD_FILTER = deps.filter;
  const STATE = deps.state;
  const svg = deps.d3.select(svgEl);

  // PURE: viewport-bound the width before resizing.
  const node0 = svg.node();
  const containerW =
    (node0?.parentElement as HTMLElement | null)?.clientWidth || node0?.clientWidth || 1000;
  const W = fieldWidth(containerW);
  svg.selectAll("*").remove();
  const H = 520;
  svg.attr("width", W).attr("height", H).attr("viewBox", null);

  // PURE: buckets, declutter, filter → the visible prop list.
  const bucketOf = buildBuckets(STATE.rerack);
  const livePlans = liveSprintPlans(STATE);
  const FF = deps.fieldFilter;
  const filtered = (p: FieldProp): boolean =>
    FF
      ? FF.survives(
          {
            phase: p.phase ?? null,
            kind: p.kind ?? null,
            fuzz: fuzzOf(p, bucketOf[p.slug]),
            resolved_into: p.resolved_into ?? null,
          },
          FIELD_FILTER,
        )
      : FIELD_FILTER.showPast || !isPastSaltInline(p); // graceful fallback if seam absent
  // per-frame hidden sublime-trees: drop the lured subtrees of hidden non-sublime nodes.
  // SUPERSEDED for sublime nodes (story-the-sublime-stays-its-tree-folds, 6/10): sublimes
  // ALWAYS render — they are the fixed stars. Strip them from the hidden list before calling
  // hiddenSubtree so a frame --hides--> sublime edge no longer removes the sublime itself.
  // The /hidden-sublimes doors (field-sublimes panel) are preserved; the UI no longer drives
  // sublime-node hide/show. Per-card fold toggles (below) are the new mechanism.
  const allSublimes = Object.values(STATE.props).filter((p) => p.kind === "sublime").map((p) => p.slug);
  const sublimeSet = new Set(allSublimes);
  const hiddenNonSublimes = (deps.hiddenSublimes ?? []).filter((s) => !sublimeSet.has(s));
  const dropHidden = hiddenSubtree(STATE.prehensions || [], hiddenNonSublimes, allSublimes);

  // per-card FOLD state: load from deps.foldedCards (caller-owned, from loadFoldState()).
  // Folded cards have their lineage tree (nodes prehending toward them) removed from render.
  // The card itself stays with a count chip. Sublimes never fold.
  const foldedCards: Set<string> = deps.foldedCards ?? new Set<string>();

  // First pass: base filter (no fold drops yet) so we know what's visible.
  const baseProps = Object.values(STATE.props).filter(
    (p) => !dropSprint(p, livePlans) && filtered(p) && !dropHidden.has(p.slug),
  );
  const baseSlugSet = new Set(baseProps.map((p) => p.slug));

  // Compute fold drops: for each folded non-sublime card, collect its exclusive lineage tree.
  const dropFolded = new Set<string>();
  const foldCountOf = new Map<string, number>(); // slug → count of nodes in its lineage tree
  // We compute lineage for ALL foldable cards (to show count even when unfolded).
  for (const p of baseProps) {
    if (p.kind === "sublime" || p.kind === "event-horizon") continue; // stars never fold
    const tree = cardLineageTree(STATE.prehensions || [], p.slug, baseSlugSet, (s) => STATE.props[s]?.kind ?? null);
    if (tree.size === 0) continue; // no lineage tree — no toggle
    foldCountOf.set(p.slug, tree.size);
    if (foldedCards.has(p.slug)) {
      for (const s of tree) dropFolded.add(s);
    }
  }

  const props = baseProps.filter((p) => !dropFolded.has(p.slug));

  // PURE: shape the node model + place it deterministically.
  const nodes = fieldNodes(props, bucketOf);
  const byslug: Record<string, FieldNode> = {};
  for (const n of nodes) byslug[n.slug] = n;

  // edges via the ONE shared renderer (EDGE.flip), endpoints resolved to node objects.
  const links = (STATE.prehensions || [])
    .filter((e) => byslug[e.subject] && byslug[e.object])
    .map((e) => deps.EDGE.flip(e))
    .map((l) => ({ source: byslug[l.source], target: byslug[l.target], predicate: l.predicate }));

  sprintStratifiedLayout(nodes, STATE.prehensions || [], byslug, W, STATE.sprints || []);
  const H2 = fieldHeight(nodes, H); // PURE grow-down
  svg.attr("width", W).attr("height", H2);

  // accessible nav: the field is a tree of lures (DOM-queryable + keyboard-walkable).
  svg
    .attr("role", "tree")
    .attr(
      "aria-label",
      `Gravity field — ${nodes.length} nodes, the dependency graph of lures (read top=future to bottom=past)`,
    )
    .attr("tabindex", "0");

  // ── filter toggles (impure DOM) ──
  let fc = doc.getElementById("field-filter") as HTMLButtonElement | null;
  if (!fc) {
    fc = doc.createElement("button");
    fc.id = "field-filter";
    fc.onclick = () => {
      FIELD_FILTER.showPast = !FIELD_FILTER.showPast;
      deps.rerender();
    };
    doc.body.appendChild(fc);
  }
  fc.className = "field-filter" + (FIELD_FILTER.showPast ? " showing-past" : "");
  fc.textContent = FIELD_FILTER.showPast ? "✓ showing shipped past" : "◌ hiding shipped past";
  fc.title = FIELD_FILTER.showPast
    ? "click to hide perished/shipped (salt) nodes for a live birds-eye"
    : "click to reveal the shipped/perished past (the full history)";

  // structure-only toggle — only meaningful through the typed seam (it owns the
  // actuality predicate), so it only appears when the seam is wired.
  if (FF) {
    let sc = doc.getElementById("field-structure") as HTMLButtonElement | null;
    if (!sc) {
      sc = doc.createElement("button");
      sc.id = "field-structure";
      sc.onclick = () => {
        FIELD_FILTER.structureOnly = !FIELD_FILTER.structureOnly;
        deps.rerender();
      };
      doc.body.appendChild(sc);
    }
    sc.className =
      "field-filter field-structure" + (FIELD_FILTER.structureOnly ? " showing-structure" : "");
    sc.textContent = FIELD_FILTER.structureOnly ? "✦ skeleton only" : "◌ show full haze";
    sc.title = FIELD_FILTER.structureOnly
      ? "click to reveal the volatile haze (raw remainders + unpromoted stories) — the full field"
      : "click to collapse the volatile haze to the live skeleton (sprints/versions/lures/grounded work)";
  }

  // ── the SUBLIMES panel: always-visible list of sublimes with hide/show toggles.
  //    (story-graph-toggle-prehension-filter, preserved — doors stay open.)
  //    SUPERSEDED for node-level hide (story-the-sublime-stays-its-tree-folds, 6/10):
  //    the field no longer hides the sublime NODE ITSELF. The panel below is kept for the
  //    /hidden-sublimes record and for possible future per-frame subtree hiding of non-sublime
  //    nodes. The ◎/⦰ toggles now have no visual effect on the sublime node in the field
  //    (it stays); they only affect non-sublime subtrees if wired. Hallie can re-enable
  //    sublime-node hiding by removing the `sublimeSet.has(s)` filter above. ─
  if (deps.onToggleSublime) {
    const hidden = new Set(deps.hiddenSublimes ?? []);
    let sp = doc.getElementById("field-sublimes");
    if (!sp) { sp = doc.createElement("div"); sp.id = "field-sublimes"; doc.body.appendChild(sp); }
    const allSub = Object.values(STATE.props)
      .filter((p) => p.kind === "sublime")
      .sort((a, b) => (a.content || a.slug).localeCompare(b.content || b.slug));
    const sublimeName = (p: FieldProp): string => {
      const t = (p.content || p.slug).replace(/^[^A-Za-z0-9]*/, "");
      const dash = t.search(/\s[—–-]\s/);
      return (dash > 0 ? t.slice(0, dash) : t).trim().slice(0, 28);
    };
    sp.innerHTML = `<div class="fs-head">✦ sublime trees<span class="fs-sub">hide a green light + its whole subtree (just for you)</span></div>`;
    for (const p of allSub) {
      const isHidden = hidden.has(p.slug);
      const row = doc.createElement("button");
      row.className = "fs-row" + (isHidden ? " fs-hidden" : "");
      row.setAttribute("data-sublime", p.slug);
      row.setAttribute("aria-pressed", isHidden ? "true" : "false");
      row.innerHTML = `<span class="fs-eye">${isHidden ? "⦰" : "◎"}</span>`
        + `<span class="fs-name">${escapeHtml(sublimeName(p))}</span>`;
      row.title = isHidden ? "hidden — click to show this tree again" : "click to hide this sublime + its whole tree";
      row.onclick = () => deps.onToggleSublime!(p.slug);
      sp.appendChild(row);
    }
  }

  deps.EDGE.defs(svg);
  const g = svg.append("g");
  const link = deps.EDGE.draw(g, links);

  const node = g.append("g").selectAll("foreignObject").data(nodes).join("foreignObject");
  // d3 per-datum attrs/styles take a FUNCTION of the datum; reach through the impure
  // boundary for the datum-keyed sets (the d3 runtime accepts both forms).
  const nodeAny = node as unknown as {
    attr(name: string, fn: ((d: FieldNode) => number | string) | string): typeof nodeAny;
    style(name: string, fn: (d: FieldNode) => string | null): typeof nodeAny;
    on(ev: string, fn: (e: KeyboardEvent | Event, d: FieldNode) => void): typeof nodeAny;
    html(fn: (d: FieldNode) => string): typeof nodeAny;
    nodes(): Array<HTMLElement & { __data__: FieldNode }>;
  };
  nodeAny
    .attr("width", (d) => d.w)
    .attr("height", (d) => d.h)
    .style("overflow", () => "visible")
    .style("cursor", () => "pointer")
    .attr("x", (d) => d.x - d.w / 2)
    .attr("y", (d) => d.y - d.h / 2)
    .attr("data-fuzz", (d) => d.fuzz.toFixed(2)) // PURE-derived
    .style("opacity", (d) => fuzzOpacity(d.fuzz)) // PURE
    .style("filter", (d) => fuzzFilter(d.fuzz)) // PURE
    .on("click", (e, d) => {
      // If the click target is the fold toggle button, toggle fold state — do NOT open drawer.
      const target = e.target as Element | null;
      if (target?.closest?.("[data-fold-toggle]")) {
        if (foldedCards.has(d.slug)) foldedCards.delete(d.slug);
        else foldedCards.add(d.slug);
        saveFoldState(foldedCards);
        deps.rerender();
        return;
      }
      deps.openDrawer(d.slug);
    })
    .attr("role", "treeitem")
    .attr("data-slug", (d) => d.slug)
    .attr("data-kind", (d) => d.kind || "note")
    .attr("data-phase", (d) => d.phase ?? "")
    .attr("tabindex", "-1")
    .attr("aria-label", (d) => fieldAriaLabel(d)) // PURE
    .on("keydown", (e, d) => {
      const ke = e as KeyboardEvent;
      if (ke.key === "Enter" || ke.key === " ") {
        ke.preventDefault();
        deps.openDrawer(d.slug);
      }
    })
    // TUFTIFICATION: edges rest at threshold ink; hovering a card lights ITS lineage
    // (and focus, for keyboard parity). The eye asks, the ink answers.
    .on("mouseenter", (_e, d) => litLineage(svgEl, d.slug, true))
    .on("mouseleave", (_e, d) => litLineage(svgEl, d.slug, false))
    .on("focus", (_e, d) => litLineage(svgEl, d.slug, true))
    .on("blur", (_e, d) => litLineage(svgEl, d.slug, false))
    .html((d) => {
      const count = foldCountOf.get(d.slug) ?? null;
      const folded = foldedCards.has(d.slug);
      return fieldNodeHtml(d, count, folded);
    }); // PURE face (with fold state injected)

  // ── complete the ARIA tree + keyboard traversal (impure DOM wiring) ──
  {
    const items = nodeAny.nodes();
    const byRow = new Map<number, Array<HTMLElement & { __data__: FieldNode }>>();
    items.forEach((el) => {
      const d = el.__data__;
      const ry = Math.round((d.y || 0) / 8) * 8;
      const arr = byRow.get(ry) ?? (byRow.set(ry, []).get(ry) as typeof items);
      arr.push(el);
    });
    const rowKeys = [...byRow.keys()].sort((a, b) => a - b);
    rowKeys.forEach((ry, level) => {
      const row = byRow.get(ry)!.sort((a, b) => (a.__data__.x || 0) - (b.__data__.x || 0));
      row.forEach((el, i) => {
        el.setAttribute("aria-level", String(level + 1));
        el.setAttribute("aria-setsize", String(row.length));
        el.setAttribute("aria-posinset", String(i + 1));
      });
    });
    const order = rowKeys.flatMap((ry) =>
      byRow.get(ry)!.slice().sort((a, b) => (a.__data__.x || 0) - (b.__data__.x || 0)),
    );
    let active = 0;
    const setActive = (i: number, focus = true): void => {
      if (!order.length) return;
      i = Math.max(0, Math.min(order.length - 1, i));
      order[active]?.setAttribute("tabindex", "-1");
      active = i;
      const el = order[active]!;
      el.setAttribute("tabindex", "0");
      if (focus) el.focus({ preventScroll: false });
    };
    if (order.length) order[0]!.setAttribute("tabindex", "0");
    const onKey = (e: KeyboardEvent): void => {
      const ai = order.indexOf(doc.activeElement as (typeof order)[number]);
      if (ai >= 0) active = ai;
      switch (e.key) {
        case "ArrowDown":
        case "ArrowRight":
          e.preventDefault();
          setActive(active + 1);
          break;
        case "ArrowUp":
        case "ArrowLeft":
          e.preventDefault();
          setActive(active - 1);
          break;
        case "Home":
          e.preventDefault();
          setActive(0);
          break;
        case "End":
          e.preventDefault();
          setActive(order.length - 1);
          break;
        default:
          return;
      }
    };
    (svg as unknown as { on(ev: string, fn: (e: KeyboardEvent) => void): void }).on(
      "keydown",
      onKey,
    );
    nodeAny.on("keydown", (e, d) => {
      const ke = e as KeyboardEvent;
      if (ke.key === "Enter" || ke.key === " ") {
        ke.preventDefault();
        deps.openDrawer(d.slug);
      } else onKey(ke);
    });
    // expose a DOM-queryable traversal API for a non-visual agent (no clicking needed).
    (svgEl as unknown as { __a11yTree: unknown }).__a11yTree = {
      items: order.map((el) => el.getAttribute("data-slug")),
      level: (s: string) => {
        const el = order.find((e) => e.getAttribute("data-slug") === s);
        return el ? +el.getAttribute("aria-level")! : null;
      },
      focusSlug: (s: string) => {
        const i = order.findIndex((e) => e.getAttribute("data-slug") === s);
        if (i >= 0) setActive(i);
        return i >= 0;
      },
      activeSlug: () => order[active]?.getAttribute("data-slug") || null,
    };
  }

  // static: positions fixed by the layout, so draw edges once (no loop).
  deps.EDGE.tick(link);

  // land a newcomer on NOW, not the top of a tall ribbon. The current flag lives on
  // STATE.sprints (list_sprints), not STATE.props.
  const curSlug = (STATE.sprints || []).find((s) => s.is_current)?.slug;
  if (curSlug)
    requestAnimationFrame(() => {
      const cur = svgEl.querySelector(`[role=treeitem][data-slug="${curSlug}"]`) as HTMLElement | null;
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "center", behavior: "auto" });
    });
}
