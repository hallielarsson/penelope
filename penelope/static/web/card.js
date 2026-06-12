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
import { asSlug, asPhase } from "./ontology.js";
import { escapeHtml } from "./fit.js";
// ── SHORT / LONG: the description dichotomy (Hallie's usability win) ──────────
// Cards carry text that is too long. A Description holds BOTH a scannable short
// form (the card face) and the full long form (verbatim, for expand/hover/drawer).
// The type EXPRESSES the dichotomy so a renderer can never accidentally show the
// wall of text where it meant the glance — and never lose the full text either.
/** The default cap for a card-face short form. A glance, not a paragraph. */
export const SHORT_CAP = 80;
/** Derive a scannable short form from a (possibly long) text. Stable, pure,
 *  deterministic. Strategy: if the text already fits the cap, it IS the short
 *  form. Otherwise prefer the FIRST SENTENCE when that sentence fits; failing
 *  that, clip at a WORD BOUNDARY under the cap and append an ellipsis. The long
 *  form is never mutated — this only computes the face. */
export function deriveShort(long, cap = SHORT_CAP) {
    const full = (long || "").trim();
    if (full.length <= cap)
        return full;
    // first-sentence reading: a sentence end (. ! ?) followed by space/end, within cap.
    const sentence = full.match(/^(.*?[.!?])(?:\s|$)/);
    if (sentence && sentence[1] && sentence[1].length <= cap) {
        return sentence[1].trim();
    }
    // word-boundary clip under (cap - 1) to leave room for the ellipsis.
    const room = cap - 1;
    let clip = full.slice(0, room);
    const lastSpace = clip.lastIndexOf(" ");
    if (lastSpace > 0)
        clip = clip.slice(0, lastSpace);
    return clip.trimEnd() + "…";
}
/** Mint a Description from a long text, PREFERRING an authored short name when one
 *  exists. `short_name` is the occasion's own face (the glance Hallie wrote); when it's
 *  present it IS the short, verbatim. When it's null/blank we fall back to deriving a
 *  clip from the long — never the reverse (an authored glance beats a machine clip, and
 *  the long is the source of truth for the body). The two readings, side by side. */
export function describe(long, cap = SHORT_CAP, authoredShort) {
    const safeLong = long || "";
    const authored = (authoredShort || "").trim();
    return { short: authored || deriveShort(safeLong, cap), long: safeLong };
}
/** Is this datum a user-story? (story.kind OR prop.kind, as the monolith checked.) */
function isUserStory(input) {
    return input.story.kind === "user-story" || input.prop?.kind === "user-story";
}
/** Build one seat's pure model — the name split + the chip innerHTML, identical
 *  to the monolith's `◗ ${escapeHtml(name)} <span class="x" …>×</span>`. */
export function seatModel(seat) {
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
export function cardModel(input, shortCap = SHORT_CAP) {
    const slug = asSlug(input.story.slug);
    const p = input.prop ?? {};
    // RAW phase exactly as the monolith rendered it: `p.phase || "volatile"`. The
    // `|| ` (not `??`) matches the old falsy-coalesce ("" and null both → volatile).
    const phase = p.phase || "volatile";
    // the typed reading of the same value, for inertia comparisons (not for display).
    const phaseRead = asPhase(phase);
    const density = p.prehension_density ?? 0;
    const railPx = 4 + Math.min(density, 6) * 2;
    const titleText = (p.content ?? "") || input.story.slug;
    // prefer the authored short_name (the occasion's own face) over a derived clip.
    const title = describe(titleText, shortCap, p.short_name);
    const metaHtml = `<span class="chip phase-${phase}">${phase}</span>` +
        `<span>mass ${density}</span>` +
        (input.extra || ""); // `|| ` matches the monolith's `(extra || "")` falsy-coalesce
    let assign = null;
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
/** The backlog tier tag, exactly as the monolith wrote it (empty when no tier). */
export function backlogTag(backlog) {
    return backlog ? `<div class="backlog-tag backlog-${backlog}"></div>` : "";
}
/** The full remainder-card innerHTML, byte-identical to remainderCard's template:
 *  title (escaped content) + backlog tag + meta (reporter) + the two action buttons. */
export function remainderHtml(rem) {
    const tier = backlogTag(rem.backlog);
    return (`<div class="title">${escapeHtml(rem.content)}</div>` +
        tier +
        `<div class="meta"><span>${rem.reported_by || "anon"}</span></div>` +
        `<div class="rem-actions">` +
        `<button class="promote">Promote → bugfix</button>` +
        `<button class="defer">skip → the Shadow Realm</button>` +
        `</div>`);
}
/** Prehend a remainder into its pure model. The long title is the full content
 *  (what the old card showed, verbatim); the short face is derived for callers that
 *  want the glance (the drawer/grouped views). innerHtml stays the old card exactly. */
export function remainderModel(rem, shortCap = SHORT_CAP) {
    return {
        slug: asSlug(rem.slug),
        title: describe(rem.content ?? "", shortCap),
        innerHtml: remainderHtml(rem),
    };
}
/** Mount a story card. The visible title is the SHORT face; the full text rides in
 *  the tooltip + data-long. Behavior otherwise identical to cardEl. */
export function renderCard(input, deps, shortCap = SHORT_CAP) {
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
            const x = chip.querySelector(".x");
            if (x) {
                x.onclick = async (e) => {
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
        add.onclick = async (e) => {
            e.stopPropagation();
            const ask = deps.prompt ?? ((msg) => window.prompt(msg));
            const person = ask("Assign to (name):");
            if (!person || !person.trim())
                return;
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
        accept.onclick = async (e) => {
            e.stopPropagation();
            const ask = deps.prompt ?? ((msg) => window.prompt(msg));
            // a note is OPTIONAL — empty is a bare ✓; text is the felt-quality of the landing.
            const note = ask("Accept — what did you see? (optional)") ?? "";
            const r = (await deps.api(`/stories/${slug}/accept`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ by: "hallie", note: note.trim() || null }),
            }));
            const n = r && r.reflowed ? r.reflowed.length : 0;
            if (n > 0)
                accept.title = `accepted — ${n} downstream sprint${n === 1 ? "" : "s"} reflowed`;
            deps.load();
        };
        uat.appendChild(accept);
        el.appendChild(uat);
    }
    el.onclick = () => deps.openDrawer(slug);
    return el;
}
/** Mount a remainder (raw-miss) triage card. innerHTML identical to remainderCard;
 *  the promote/defer handlers are wired from the injected deps. */
export function renderRemainderCard(rem, deps) {
    const m = remainderModel(rem);
    const slug = m.slug;
    const el = document.createElement("div");
    el.className = "card";
    el.innerHTML = m.innerHtml;
    const promote = el.querySelector(".promote");
    if (promote) {
        promote.onclick = async (e) => {
            e.stopPropagation();
            await deps.api(`/remainders/${slug}/promote`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: "{}",
            });
            deps.load();
        };
    }
    const defer = el.querySelector(".defer");
    if (defer) {
        defer.onclick = async (e) => {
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
//# sourceMappingURL=card.js.map