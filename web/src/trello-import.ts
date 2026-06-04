// TRELLO IMPORT — the path from the team's real Trello planning INTO Penelope
// (Hallie's north-star lure: "taking our planning from Trello into this tool... for
// the team"). Target: import-READY by Wed 2026-06-10.
//
// This module is in TWO deliberately-separated layers:
//   1. PARSE — read a Trello board (the shape the team's `tasking` tool already uses:
//      boards {id,name}, lists {id,name}, cards {id,name,idList,desc,due,url}) into a
//      normalized, lossless intermediate. Pure, typed, testable. NO Penelope mapping
//      decisions here — this layer just understands Trello.
//   2. MAP (separate, below, clearly marked) — turn the normalized board into a
//      Penelope import plan (sprints / stories / remainders / states). The mapping is
//      a TASTE call that is HALLIE'S to shape (list→state? card→story vs remainder?
//      member→frame?), so it's isolated, documented, and easy to redecide. The default
//      mapping here is a STARTING POINT to react to, not a committed grammar.
//
// Grammar-safe: this is an import/projection layer. It does NOT touch the prehension
// ontology, predicates, or sublime-lure direction (Hallie's freshly-corrected ground).

// ── LAYER 1: the Trello shape (what `tasking/src/trello.ts` reads from the API) ──

/** A Trello card as the team's tooling fetches it (fields: id,name,idList,due,url,desc). */
export interface TrelloCard {
  readonly id: string;
  readonly name: string;
  readonly idList: string;
  readonly desc?: string;
  readonly due?: string | null;
  readonly url?: string;
}

/** A Trello list — a column on the board (Backlog / Doing / Done / …). */
export interface TrelloList {
  readonly id: string;
  readonly name: string;
}

/** A Trello board member (a real person — becomes a frame/society in Penelope). */
export interface TrelloMember {
  readonly id: string;
  readonly username?: string;
  readonly fullName?: string;
}

/** A whole Trello board export (or the assembled result of the boards/lists/cards API calls). */
export interface TrelloBoard {
  readonly id: string;
  readonly name: string;
  readonly lists: ReadonlyArray<TrelloList>;
  readonly cards: ReadonlyArray<TrelloCard>;
  readonly members?: ReadonlyArray<TrelloMember>;
}

// ── normalized intermediate (lossless, mapping-agnostic) ────────────────────

/** A card normalized into its column context — every card paired with the list it
 *  lives in, so downstream mapping reads (card, list) together. Lossless: keeps the
 *  raw card so no Trello data is dropped before the mapping decision. */
export interface NormalizedCard {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly listId: string;
  readonly listName: string;
  readonly due: string | null;
  readonly url: string | null;
  readonly raw: TrelloCard;
}

/** A board normalized: its columns (in board order) and every card placed in its column.
 *  Cards whose idList matches no list are surfaced separately (orphans) — named, never
 *  silently dropped (honest about what didn't map). */
export interface NormalizedBoard {
  readonly id: string;
  readonly name: string;
  readonly columns: ReadonlyArray<{ readonly id: string; readonly name: string; readonly cards: ReadonlyArray<NormalizedCard> }>;
  readonly orphanCards: ReadonlyArray<NormalizedCard>;
  readonly members: ReadonlyArray<TrelloMember>;
  readonly cardCount: number;
}

/** LAYER 1 — parse a Trello board into the normalized intermediate. Pure & total:
 *  any card with an unknown idList lands in orphanCards (surfaced, not dropped). */
export function normalizeBoard(board: TrelloBoard): NormalizedBoard {
  const norm = (c: TrelloCard, listName: string): NormalizedCard => ({
    id: c.id,
    title: (c.name ?? "").trim(),
    body: (c.desc ?? "").trim(),
    listId: c.idList,
    listName,
    due: c.due ?? null,
    url: c.url ?? null,
    raw: c,
  });
  const listById = new Map(board.lists.map((l) => [l.id, l]));
  const byList = new Map<string, NormalizedCard[]>();
  const orphans: NormalizedCard[] = [];
  for (const c of board.cards) {
    const list = listById.get(c.idList);
    if (!list) {
      orphans.push(norm(c, "(no list)"));
      continue;
    }
    const arr = byList.get(list.id) ?? [];
    arr.push(norm(c, list.name));
    byList.set(list.id, arr);
  }
  const columns = board.lists.map((l) => ({
    id: l.id,
    name: l.name,
    cards: byList.get(l.id) ?? [],
  }));
  return {
    id: board.id,
    name: board.name,
    columns,
    orphanCards: orphans,
    members: board.members ?? [],
    cardCount: board.cards.length,
  };
}

// ── LAYER 2: the Penelope MAPPING (Hallie's taste — a default to react to) ──────
// EVERYTHING below is a proposed mapping, NOT a committed grammar. The shape is
// designed so each decision is one named function Hallie can redecide. The default
// reflects the obvious reading; the real fidelity is hers to set when she's back.

/** What a Trello card is proposed to become in Penelope. A card on a "done"-ish list
 *  reads as already-shipped; a card on a backlog/inbox list reads as a raw remainder;
 *  everything else as a story. This is the FIRST taste knob — kept as one function. */
export type PenelopeKind = "story" | "remainder" | "shipped";

const DONE_HINTS = ["done", "shipped", "complete", "completed", "released", "archive"];
const INBOX_HINTS = ["backlog", "inbox", "ideas", "triage", "icebox", "someday"];

/** Map a list NAME to a proposed kind. Pure, case-insensitive, hint-based. The team's
 *  real list names will tune this — surfaced as a knob, not hardcoded policy. */
export function proposedKindForList(listName: string): PenelopeKind {
  const n = listName.toLowerCase();
  if (DONE_HINTS.some((h) => n.includes(h))) return "shipped";
  if (INBOX_HINTS.some((h) => n.includes(h))) return "remainder";
  return "story";
}

/** A single proposed import action — what we'd create in Penelope for one card.
 *  Carries the source card so the import is auditable (every Penelope node can name
 *  the Trello card it came from). Nothing is written by this module; it PLANS. */
export interface ImportAction {
  readonly kind: PenelopeKind;
  readonly title: string;
  readonly body: string;
  readonly column: string;
  readonly sourceCardId: string;
  readonly sourceUrl: string | null;
}

/** The full proposed import for a board: the board becomes a planning context, each
 *  card a proposed action under its column. A PLAN to show Hallie, not a commit. */
export interface ImportPlan {
  readonly boardName: string;
  readonly actions: ReadonlyArray<ImportAction>;
  readonly memberCount: number;
  readonly orphanCount: number;
  readonly summary: Readonly<Record<PenelopeKind, number>>;
}

/** LAYER 2 — build a proposed import plan from a normalized board. Pure; produces a
 *  plan to review. The actual write (POST /remainders, /sprints, …) is a SEPARATE,
 *  reviewed step — never auto-executed from here. */
export function planImport(board: NormalizedBoard): ImportPlan {
  const actions: ImportAction[] = [];
  const summary: Record<PenelopeKind, number> = { story: 0, remainder: 0, shipped: 0 };
  for (const col of board.columns) {
    const kind = proposedKindForList(col.name);
    for (const c of col.cards) {
      actions.push({
        kind,
        title: c.title,
        body: c.body,
        column: col.name,
        sourceCardId: c.id,
        sourceUrl: c.url,
      });
      summary[kind] += 1;
    }
  }
  return {
    boardName: board.name,
    actions,
    memberCount: board.members.length,
    orphanCount: board.orphanCards.length,
    summary,
  };
}
