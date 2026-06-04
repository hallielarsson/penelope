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
/** LAYER 1 — parse a Trello board into the normalized intermediate. Pure & total:
 *  any card with an unknown idList lands in orphanCards (surfaced, not dropped). */
export function normalizeBoard(board) {
    const norm = (c, listName) => ({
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
    const byList = new Map();
    const orphans = [];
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
const DONE_HINTS = ["done", "shipped", "complete", "completed", "released", "archive"];
const INBOX_HINTS = ["backlog", "inbox", "ideas", "triage", "icebox", "someday"];
/** Map a list NAME to a proposed kind. Pure, case-insensitive, hint-based. The team's
 *  real list names will tune this — surfaced as a knob, not hardcoded policy. */
export function proposedKindForList(listName) {
    const n = listName.toLowerCase();
    if (DONE_HINTS.some((h) => n.includes(h)))
        return "shipped";
    if (INBOX_HINTS.some((h) => n.includes(h)))
        return "remainder";
    return "story";
}
/** LAYER 2 — build a proposed import plan from a normalized board. Pure; produces a
 *  plan to review. The actual write (POST /remainders, /sprints, …) is a SEPARATE,
 *  reviewed step — never auto-executed from here. */
export function planImport(board) {
    const actions = [];
    const summary = { story: 0, remainder: 0, shipped: 0 };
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
//# sourceMappingURL=trello-import.js.map