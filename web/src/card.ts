// THE CARD SLICE (strangled from penelope.js). The board's two card renderers —
// `cardEl` (a story/aim card) and `remainderCard` (a raw-miss triage card) — lifted
// out of the 1571-line monolith into a typed card MODEL + thin DOM renderers.
//
// The split is the strangler discipline (same as fit.ts / traversal.ts): the PURE
// logic — what classes, what text, what order, the short/long derivation — lives in
// compiler-checked functions a node harness can prove byte-identical to the old JS;
// the DOM is a thin shell that mounts that model and wires the (impure) event
// handlers handed in across the seam. penelope.js keeps running untouched; when it
// wants a typed card it calls window.PenelopeCard.* — neither side imports the other.
//
// Ontology (PHILOSOPHY.md, via ontology.ts): a card renders one OCCASION. Its
// identity is a Slug (branded), its settledness a Phase (the inertia ORDER, read —
// never stored). Modality is read-at-prehension; we carry reads, never mutate them.

import { type Slug, type Phase, type Kind, asSlug, asPhase } from "./ontology.js";
import { escapeHtml } from "./fit.js";

// ── SHORT / LONG: the description dichotomy (Hallie's usability win) ──────────
// Cards carry text that is too long. A Description holds BOTH a scannable short
// form (the card face) and the full long form (verbatim, for expand/hover/drawer).
// The type EXPRESSES the dichotomy so a renderer can never accidentally show the
// wall of text where it meant the glance — and never lose the full text either.

/** The default cap for a card-face short form. A glance, not a paragraph. */
export const SHORT_CAP = 80;

/** A card's text, in its two readings. `long` is the full Direction, preserved
 *  verbatim. `short` is the scannable face, never longer than its cap. When only
 *  one form exists upstream, `short` is DERIVED from `long` (never the reverse —
 *  the full text is the source of truth, the glance is its projection). */
export interface Description {
  readonly short: string;
  readonly long: string;
}

/** Derive a scannable short form from a (possibly long) text. Stable, pure,
 *  deterministic. Strategy: if the text already fits the cap, it IS the short
 *  form. Otherwise prefer the FIRST SENTENCE when that sentence fits; failing
 *  that, clip at a WORD BOUNDARY under the cap and append an ellipsis. The long
 *  form is never mutated — this only computes the face. */
export function deriveShort(long: string, cap: number = SHORT_CAP): string {
  const full = (long || "").trim();
  if (full.length <= cap) return full;

  // first-sentence reading: a sentence end (. ! ?) followed by space/end, within cap.
  const sentence = full.match(/^(.*?[.!?])(?:\s|$)/);
  if (sentence && sentence[1] && sentence[1].length <= cap) {
    return sentence[1].trim();
  }

  // word-boundary clip under (cap - 1) to leave room for the ellipsis.
  const room = cap - 1;
  let clip = full.slice(0, room);
  const lastSpace = clip.lastIndexOf(" ");
  if (lastSpace > 0) clip = clip.slice(0, lastSpace);
  return clip.trimEnd() + "…";
}

/** Mint a Description from a long text, PREFERRING an authored short name when one
 *  exists. `short_name` is the occasion's own face (the glance Hallie wrote); when it's
 *  present it IS the short, verbatim. When it's null/blank we fall back to deriving a
 *  clip from the long — never the reverse (an authored glance beats a machine clip, and
 *  the long is the source of truth for the body). The two readings, side by side. */
export function describe(long: string, cap: number = SHORT_CAP, authoredShort?: string | null): Description {
  const safeLong = long || "";
  const authored = (authoredShort || "").trim();
  return { short: authored || deriveShort(safeLong, cap), long: safeLong };
}

// ── the card MODEL (pure) ────────────────────────────────────────────────────
// A structural description of a card: every class, attribute, and piece of text
// the DOM will carry, computed deterministically from the data. This is the part
// the equivalence harness proves identical to the monolith; the DOM shell below
// just walks it. No DOM, no STATE, no closures — a measurement, repeatable.

/** The inputs a story-card reads, exactly the fields penelope.js touched. `story`
 *  is the rerack/board datum; `prop` is STATE.props[slug] (the proposition read);
 *  `assignees` is STATE.assignees[slug] (the lens overlay); `extra` is the caller's
 *  meta-tail HTML (e.g. a verdict chip). All optional reads default as the old JS did. */
export interface CardInput {
  readonly story: { slug: string; kind?: string | null; assignees?: ReadonlyArray<string> };
  readonly prop?: {
    content?: string | null;
    short_name?: string | null;   // the authored glance; preferred over a derived clip
    phase?: string | null;
    kind?: string | null;
    prehension_density?: number | null;
  };
  readonly assignees?: ReadonlyArray<string> | undefined;
  readonly extra?: string | undefined;
}

/** One assignee seat, pre-split into the display name (the chip face) and the
 *  raw person token the unassign call needs. */
export interface SeatModel {
  /** display name: the "frame-" prefix stripped (what the chip shows). */
  readonly name: string;
  /** the meta innerHTML for one seat chip (matches the monolith byte-for-byte). */
  readonly chipHtml: string;
}

/** The pure shape of a story card: classes, data-attrs, the rail width, the title
 *  (short/long), the meta HTML, and the assign block (null when not a user-story).
 *  Everything the DOM needs except the event handlers (which are impure, injected). */
export interface CardModel {
  readonly slug: Slug;
  /** the phase AS THE MONOLITH RENDERED IT: `prop.phase || "volatile"`, the raw
   *  string verbatim. We do NOT narrow here — the old card chip/class/data-attr
   *  showed exactly what the datum carried (a typo'd or unknown phase rendered as
   *  itself, never silently laundered to "volatile"). Faithfulness over validation:
   *  the DB enforces the enum upstream; the renderer must not hide what slips past. */
  readonly phase: string;
  /** the TYPED ontology reading of the same phase (asPhase narrows to the inertia
   *  ORDER, defaulting unknowns to "volatile"). For callers that want to COMPARE
   *  inertia (moreActual) rather than render — the read, not the display string. */
  readonly phaseRead: Phase;
  readonly className: string;
  /** computed inline border-left-width, e.g. "8px" — inertia → rail thickness. */
  readonly borderLeftWidth: string;
  /** the title text, in both readings (face + full). */
  readonly title: Description;
  /** the meta row innerHTML (phase chip + mass + the caller's extra). */
  readonly metaHtml: string;
  /** present only for user-story cards: the seats to render + whether to show the
   *  add button. null means "no assign row" (exactly the monolith's branch). */
  readonly assign: { readonly seats: ReadonlyArray<SeatModel> } | null;
}

/** Is this datum a user-story? (story.kind OR prop.kind, as the monolith checked.) */
function isUserStory(input: CardInput): boolean {
  return input.story.kind === "user-story" || input.prop?.kind === "user-story";
}

/** Build one seat's pure model — the name split + the chip innerHTML, identical
 *  to the monolith's `◗ ${escapeHtml(name)} <span class="x" …>×</span>`. */
export function seatModel(seat: string): SeatModel {
  const name = seat.replace(/^frame-/, "");
  return {
    name,
    chipHtml: `◗ ${escapeHtml(name)} <span class="x" title="unassign">×</span>`,
  };
}

/** Prehend the card inputs into the pure CardModel. Mirrors cardEl's read order
 *  exactly: phase ← prop.phase || "volatile"; density ← prop.prehension_density ?? 0;
 *  rail ← 4 + min(density,6)*2; title ← prop.content || slug; meta ← phase chip +
 *  mass + extra; assign ← user-story ? seats : null. The short/long split on the
 *  title is the ONLY new behavior (the long form === the old title text verbatim,
 *  so the long reading is byte-identical to what the monolith rendered). */
export function cardModel(input: CardInput, shortCap: number = SHORT_CAP): CardModel {
  const slug = asSlug(input.story.slug);
  const p = input.prop ?? {};
  // RAW phase exactly as the monolith rendered it: `p.phase || "volatile"`. The
  // `|| ` (not `??`) matches the old falsy-coalesce ("" and null both → volatile).
  const phase: string = p.phase || "volatile";
  // the typed reading of the same value, for inertia comparisons (not for display).
  const phaseRead: Phase = asPhase(phase);
  const density = p.prehension_density ?? 0;
  const railPx = 4 + Math.min(density, 6) * 2;

  const titleText = (p.content ?? "") || input.story.slug;
  // prefer the authored short_name (the occasion's own face) over a derived clip.
  const title = describe(titleText, shortCap, p.short_name);

  const metaHtml =
    `<span class="chip phase-${phase}">${phase}</span>` +
    `<span>mass ${density}</span>` +
    (input.extra || ""); // `|| ` matches the monolith's `(extra || "")` falsy-coalesce

  let assign: CardModel["assign"] = null;
  if (isUserStory(input)) {
    const rawSeats = input.assignees ?? input.story.assignees ?? [];
    assign = { seats: rawSeats.map(seatModel) };
  }

  return {
    slug,
    phase,
    phaseRead,
    className: "card",
    borderLeftWidth: `${railPx}px`,
    title,
    metaHtml,
    assign,
  };
}

// ── the remainder MODEL (pure) ───────────────────────────────────────────────

/** The inputs a remainder card reads — exactly the fields remainderCard touched. */
export interface RemainderInput {
  readonly slug: string;
  readonly content?: string | null;
  readonly backlog?: string | null;
  readonly reported_by?: string | null;
}

/** The pure shape of a remainder card: its full innerHTML (the monolith built this
 *  card entirely from a template string, so the model IS that string, byte-identical),
 *  plus the slug the promote/defer handlers need. The title carries the short/long
 *  dichotomy too, though the old card showed the full content — see remainderHtml. */
export interface RemainderModel {
  readonly slug: Slug;
  readonly title: Description;
  /** the complete card innerHTML, identical to the monolith's template. */
  readonly innerHtml: string;
}

/** The backlog tier tag, exactly as the monolith wrote it (empty when no tier). */
export function backlogTag(backlog: string | null | undefined): string {
  return backlog ? `<div class="backlog-tag backlog-${backlog}"></div>` : "";
}

/** The full remainder-card innerHTML, byte-identical to remainderCard's template:
 *  title (escaped content) + backlog tag + meta (reporter) + the two action buttons. */
export function remainderHtml(rem: RemainderInput): string {
  const tier = backlogTag(rem.backlog);
  return (
    `<div class="title">${escapeHtml(rem.content)}</div>` +
    tier +
    `<div class="meta"><span>${rem.reported_by || "anon"}</span></div>` +
    `<div class="rem-actions">` +
    `<button class="promote">Promote → bugfix</button>` +
    `<button class="defer">skip → the Shadow Realm</button>` +
    `</div>`
  );
}

/** Prehend a remainder into its pure model. The long title is the full content
 *  (what the old card showed, verbatim); the short face is derived for callers that
 *  want the glance (the drawer/grouped views). innerHtml stays the old card exactly. */
export function remainderModel(rem: RemainderInput, shortCap: number = SHORT_CAP): RemainderModel {
  return {
    slug: asSlug(rem.slug),
    title: describe(rem.content ?? "", shortCap),
    innerHtml: remainderHtml(rem),
  };
}

// ── the DOM shell (thin, impure) ─────────────────────────────────────────────
// Walks a pure model into real elements and wires the injected handlers. The only
// difference from the monolith is that the title element now carries the LONG form
// in a title= tooltip + data-long, while its visible text is the SHORT face — the
// short/long dichotomy made real in the DOM (scannable face, full text on hover).

/** The impure dependencies the card renderers need, handed in across the seam so
 *  card.ts imports nothing from the monolith. Mirrors penelope.js's globals:
 *  `api` (fetch wrapper), `load` (re-render), `openDrawer`, and `prompt`. */
export interface CardDeps {
  readonly api: (path: string, opts?: RequestInit) => Promise<unknown>;
  readonly load: () => void;
  readonly openDrawer: (slug: string) => void;
  readonly prompt?: (message: string) => string | null;
}

/** Mount a story card. The visible title is the SHORT face; the full text rides in
 *  the tooltip + data-long. Behavior otherwise identical to cardEl. */
export function renderCard(input: CardInput, deps: CardDeps, shortCap: number = SHORT_CAP): HTMLDivElement {
  const m = cardModel(input, shortCap);
  const slug = m.slug;

  const el = document.createElement("div");
  el.className = m.className;
  el.dataset["phase"] = m.phase;
  el.dataset["slug"] = slug;
  el.style.borderLeftWidth = m.borderLeftWidth;

  const title = document.createElement("div");
  title.className = "title";
  // SHORT on the face; LONG available on hover + as data for an expand/drawer.
  title.textContent = m.title.short;
  if (m.title.long !== m.title.short) {
    title.title = m.title.long;
    title.dataset["long"] = m.title.long;
  }
  el.appendChild(title);

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.innerHTML = m.metaHtml;
  el.appendChild(meta);

  if (m.assign) {
    const row = document.createElement("div");
    row.className = "assign-row";
    m.assign.seats.forEach((seat) => {
      const chip = document.createElement("span");
      chip.className = "seat";
      chip.innerHTML = seat.chipHtml;
      const x = chip.querySelector<HTMLElement>(".x");
      if (x) {
        x.onclick = async (e): Promise<void> => {
          e.stopPropagation();
          await deps.api(`/stories/${slug}/unassign`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ person: seat.name }),
          });
          deps.load();
        };
      }
      row.appendChild(chip);
    });
    const add = document.createElement("button");
    add.className = "assign-add";
    add.textContent = "＋ assign";
    add.onclick = async (e): Promise<void> => {
      e.stopPropagation();
      const ask = deps.prompt ?? ((msg: string) => window.prompt(msg));
      const person = ask("Assign to (name):");
      if (!person || !person.trim()) return;
      await deps.api(`/stories/${slug}/assign`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ person: person.trim() }),
      });
      deps.load();
    };
    row.appendChild(add);
    el.appendChild(row);

    // UAT: the human signature (§8) — accepting records a Hit (with an optional note,
    // the felt-quality of the landing) and REFLOWS the downstream sprint society. The one
    // act the AI can't do; the card is where Hallie does it. Only on story cards (where
    // assign exists), since you accept a story, not a raw miss.
    const uat = document.createElement("div");
    uat.className = "uat-row";
    const accept = document.createElement("button");
    accept.className = "uat-accept";
    accept.textContent = "✓ accept";
    accept.title = "Accept this story (UAT) — records your Hit + re-racks downstream sprints";
    accept.onclick = async (e): Promise<void> => {
      e.stopPropagation();
      const ask = deps.prompt ?? ((msg: string) => window.prompt(msg));
      // a note is OPTIONAL — empty is a bare ✓; text is the felt-quality of the landing.
      const note = ask("Accept — what did you see? (optional)") ?? "";
      const r = (await deps.api(`/stories/${slug}/accept`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ by: "hallie", note: note.trim() || null }),
      })) as { reflowed?: string[] } | undefined;
      const n = r && r.reflowed ? r.reflowed.length : 0;
      if (n > 0) accept.title = `accepted — ${n} downstream sprint${n === 1 ? "" : "s"} reflowed`;
      deps.load();
    };
    uat.appendChild(accept);
    el.appendChild(uat);
  }

  el.onclick = (): void => deps.openDrawer(slug);
  return el;
}

/** Mount a remainder (raw-miss) triage card. innerHTML identical to remainderCard;
 *  the promote/defer handlers are wired from the injected deps. */
export function renderRemainderCard(rem: RemainderInput, deps: CardDeps): HTMLDivElement {
  const m = remainderModel(rem);
  const slug = m.slug;

  const el = document.createElement("div");
  el.className = "card";
  el.innerHTML = m.innerHtml;

  const promote = el.querySelector<HTMLElement>(".promote");
  if (promote) {
    promote.onclick = async (e): Promise<void> => {
      e.stopPropagation();
      await deps.api(`/remainders/${slug}/promote`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      deps.load();
    };
  }
  const defer = el.querySelector<HTMLElement>(".defer");
  if (defer) {
    defer.onclick = async (e): Promise<void> => {
      e.stopPropagation();
      await deps.api(`/remainders/${slug}/defer`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tier: "elder", snooze_days: 14 }),
      });
      deps.load();
    };
  }
  return el;
}

// re-export Kind so the seam's typings can name the closed occasion-sort set a
// card's datum carries (the model reads kind to branch user-story; callers narrow
// raw API strings through ontology.asKind before handing them in).
export type { Kind };
