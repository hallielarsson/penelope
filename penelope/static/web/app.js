// ─────────────────────────────────────────────────────────────────────────────
// app.ts — the Penelope board orchestrator. THIS FILE KILLED penelope.js.
//
// The monolith (penelope/static/penelope.js, a 948-line classic script) is GONE.
// Its own header confessed the miss — "//MISS: This is huge monofile" — and it
// died three times of the same bug: a bulk line-edit silently swallowing a
// neighboring function (r83 renderTopologyHeader, then the ENTIRE Stand Up block,
// leaving setView calling an undefined renderStandup → blank view). Logic in a
// typed ES module can't be swallowed that way: tsc errors loudly on a missing
// symbol and imports are explicit. So Hallie's call — "kill it with fire, zero
// temptation to add code into it" — is honored by DELETING the file, not patching it.
//
// This module owns the live orchestration the strangle never moved: shared STATE,
// the data load, aimCard (the card factory), the drawer, setView, and the bootstrap
// wiring. Everything visual is delegated to the already-typed, equiv-proven slices
// (standup/aimboard/sprintbar/menus/topology/spikeview/sprintview/focusview/
// fieldview/card/grief-inbox), imported directly — no window.Penelope* indirection.
//
// Behavior is a faithful port of the monolith (verified in-browser, not by oracle):
// the meaning here IS "do exactly what penelope.js did", so equality is the bar.
// ─────────────────────────────────────────────────────────────────────────────
import { standupColumns as sliceStandupColumns, STANDUP_COLS } from "./standup.js";
import { renderAimBoard as sliceRenderAimBoard } from "./aimboard.js";
import { renderSprintBar as sliceRenderSprintBar, setLensButtons as sliceSetLensButtons } from "./sprintbar.js";
import { openMoveMenu, openAimMenu as sliceOpenAimMenu, openDependsMenu as sliceOpenDependsMenu } from "./menus.js";
import { renderTopologyHeader as sliceRenderTopologyHeader } from "./topology.js";
import { renderSpikeView as sliceRenderSpikeView } from "./spikeview.js";
import { renderSprintView as sliceRenderSprintView } from "./sprintview.js";
import { renderFocus as sliceRenderFocus } from "./focusview.js";
import { renderField as sliceRenderField } from "./fieldview.js";
// wheelview stays in the codebase (killed-for-now, not deleted) — app.ts no longer imports it.
import { renderCard, renderRemainderCard } from "./card.js";
// ── api: the one fetch helper. A non-ok response throws (the caller catches and
//    renders an honest empty state, never a lie). ──────────────────────────────
export const api = (path, opts) => fetch(path, opts).then((r) => {
    if (!r.ok)
        throw new Error(`${path} → ${r.status}`);
    return r.json();
});
const STATE = {
    props: {}, rerack: null, remainders: [], remainderStats: null,
    prehensions: [], sprints: [], currentSprint: null,
    board: { columns: { backlog: [], up_next: [], in_progress: [] } },
    topology: { sublimes: [], precipitated: [], dates: [], deps: [] },
    depsByStory: {}, assignees: {}, lensFilter: null,
};
let LENS = { mode: "all", sprint: null };
// ── error strip: honest failure shown instead of blank UI ────────────────────
function showLoadError(msg) {
    let strip = document.getElementById("load-error-strip");
    if (!strip) {
        strip = document.createElement("div");
        strip.id = "load-error-strip";
        strip.className = "load-error-strip";
        document.body.prepend(strip);
    }
    strip.textContent = `couldn't reach the graph: ${msg}`;
    strip.style.display = "block";
}
function clearLoadError() {
    const strip = document.getElementById("load-error-strip");
    if (strip)
        strip.style.display = "none";
}
// ── the data load: read every projection live, then render every active view. ──
async function load() {
    try {
        const [props, rerack, remainders, prehensions, sprintData, remAll] = await Promise.all([
            api("/propositions"),
            api("/rerack"),
            api("/remainders").catch(() => []),
            api("/prehensions").catch(() => []),
            api("/sprints").catch(() => ({ current: null, sprints: [] })),
            api("/remainders?include_resolved=true").catch(() => null),
        ]);
        STATE.props = Object.fromEntries(props.map((p) => [p.slug, p]));
        STATE.rerack = rerack;
        STATE.remainders = remAll || remainders;
        STATE.remainderStats = remAll
            ? { resolved: remAll.filter((r) => r.resolved_into).length }
            : null;
        STATE.prehensions = prehensions;
        STATE.sprints = sprintData.sprints || [];
        STATE.currentSprint = sprintData.current;
        STATE.board = await api("/board").catch(() => ({ columns: { backlog: [], up_next: [], in_progress: [] } }));
        STATE.topology = await api("/topology").catch(() => ({ sublimes: [], precipitated: [], dates: [], deps: [] }));
        STATE.depsByStory = {};
        (STATE.topology.deps || []).forEach((d) => (STATE.depsByStory[d.dependent] = STATE.depsByStory[d.dependent] || []).push(d.dependency));
        STATE.assignees = {};
        STATE.lensFilter = null;
        if (LENS.mode === "sprint" && LENS.sprint) {
            const v = await api(`/view/sprint/${LENS.sprint}`).catch(() => ({ stories: [] }));
            STATE.lensFilter = new Set(v.stories.map((s) => s.slug));
            v.stories.forEach((s) => { STATE.assignees[s.slug] = s.assignees || []; });
        }
        else if (LENS.mode === "current-assigned") {
            const v = await api(`/view/current-assigned`).catch(() => ({ stories: [] }));
            STATE.lensFilter = new Set(v.stories.map((s) => s.slug));
            v.stories.forEach((s) => { STATE.assignees[s.slug] = s.assignees || []; });
        }
        clearLoadError();
        renderSprintBar();
        renderAimBoard();
        renderLanes();
        if (document.body.classList.contains("field-mode"))
            renderField();
        if (document.body.classList.contains("sprints-mode"))
            renderSprintView();
        if (document.body.classList.contains("standup-mode"))
            renderStandup();
    }
    catch (err) {
        showLoadError(err?.message || String(err));
    }
}
// ── small pure helpers (ported verbatim) ──────────────────────────────────────
function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function humanizeGround(slug) {
    if (slug.startsWith("complete-"))
        return null;
    const p = STATE.props[slug];
    if (p && p.content)
        return p.content.length > 40 ? p.content.slice(0, 40) + "…" : p.content;
    return slug.replace(/^(story|art|bugfix|rem)-/, "").replace(/-/g, " ");
}
function humanizeGrounds(list) {
    return (list || []).map(humanizeGround).filter(Boolean);
}
// rerack-state of a story → the computed appearance (NOT a column, can't be faked)
function stateOf(slug) {
    const r = STATE.rerack || {};
    if ((r.invalidated || []).some((s) => s.slug === slug)) {
        const inv = r.invalidated.find((s) => s.slug === slug);
        return { kind: "blocked", waiting: (inv.invalidated_by || inv.dissolved_ground || []) };
    }
    if ((r.do_able_now || []).some((s) => s.slug === slug))
        return { kind: "doable" };
    const c = (r.concrescing || []).find((s) => s.slug === slug);
    if (c && c.distance > 0)
        return { kind: "blocked", waiting: c.unmet || [] };
    return { kind: "open" };
}
// the sprints currently planning a story (context for the move — not a blind re-aim)
function sprintsPlanning(slug) {
    return (STATE.prehensions || [])
        .filter((e) => e.predicate === "plans" && e.object === slug)
        .map((e) => e.subject);
}
// ── the card factory (aimCard): the one genuinely-live render the strangle never
//    moved. Builds an aim-board card + wires its sign-off form / assign / banish /
//    move / depends / drawer. Ported verbatim from the monolith. ────────────────
function aimCard(c) {
    const st = stateOf(c.slug);
    const el = document.createElement("div");
    el.className = "aimcard";
    el.dataset["phase"] = c.phase || "volatile";
    el.dataset["slug"] = c.slug;
    el.draggable = true;
    let stateBadges = "";
    (c.assignees || []).forEach((a) => {
        const name = a.replace(/^frame-/, "");
        stateBadges += `<span class="st-active seat">⍟ ${escapeHtml(name)} <span class="x" data-person="${escapeHtml(name)}" title="unassign">×</span></span>`;
    });
    if (st.kind === "blocked") {
        const waits = humanizeGrounds(st.waiting || []);
        stateBadges += `<span class="st-blocked" title="computed — waiting on its grounds">⊘ blocked${waits.length ? ": waiting on " + escapeHtml(waits.join(", ")) : ""}</span>`;
    }
    else if (st.kind === "doable") {
        stateBadges += `<span class="st-done" title="grounds met — ready (Done is earned when a commit perishes)">▶ ready</span>`;
    }
    const full = c.content || c.slug;
    const authored = (c.short_name || "").trim();
    const LIMIT = 160;
    const isLong = full.length > LIMIT;
    // The card FACE: the authored short_name (the glance) when present, else the clipped
    // long. The long body rides beneath as a quieter line (always there to drill to). The
    // ✎ opens an inline name editor — input handled the becoming-slot way: the edit is
    // VOLATILE in the input's own value until you COMMIT (Enter/blur = perish into the
    // graph), so the shared state isn't touched mid-keystroke and the caret never jumps.
    const nameLine = authored
        ? `<div class="card-name">${escapeHtml(authored)}`
            + `<button class="name-edit" title="rename (the short glance)">✎</button></div>`
            + `<div class="card-long" title="the full story">${escapeHtml(isLong ? full.slice(0, LIMIT) + "…" : full)}</div>`
        : (isLong
            ? `<div class="title" data-full="${escapeHtml(full)}">${escapeHtml(full.slice(0, LIMIT))}… `
                + `<button class="more">more</button>`
                + `<button class="name-edit" title="give it a short name">✎</button></div>`
            : `<div class="title">${escapeHtml(full)}`
                + `<button class="name-edit" title="give it a short name">✎</button></div>`);
    const titleHtml = nameLine;
    const myDeps = (STATE.depsByStory && STATE.depsByStory[c.slug]) || [];
    const depsChip = myDeps.length
        ? `<div class="deps-row" title="depends on: a change in these re-racks this story">⇲ depends on `
            + myDeps.map((d) => `<span class="dep-chip">${escapeHtml(humanizeGround(d) || d)}</span>`).join(" ")
            + `</div>`
        : "";
    el.innerHTML = titleHtml
        + depsChip
        + `<div class="state-row">${stateBadges}</div>`
        + `<div class="row-btns">`
        + `<button class="signoffb" title="Sign off — a Hit and/or a Miss (each with what you felt) and/or just a remainder. Your frame's salt; a new actual event.">✓ sign off ▾</button>`
        + `<button class="assignb">＋ assign</button>`
        + `<button class="moveb" title="move this story into a sprint (a click, not a drag — keyboard-ok, always works)">↪ move ▾</button>`
        + `<button class="dependsb" title="this story depends on another (a change in the ground re-racks this one) — cross-sprint dep">⇲ depends ▾</button>`
        + `<button class="banish" title="send to New Jersey — out of sight until it resurfaces">🌙 New Jersey</button>`
        + `</div>`
        + `<form class="signoff-form" hidden>`
        + `<input class="so-felt" type="text" placeholder="how was it? what you felt…">`
        + `<div class="so-land" title="did it land? (optional — leave both off for a plain note)">`
        + `<button type="button" class="so-landed" data-land="hit" aria-pressed="false">✓ landed</button>`
        + `<button type="button" class="so-landed" data-land="miss" aria-pressed="false">✗ didn't</button>`
        + `</div>`
        + `<input class="so-rem" type="text" placeholder="a remainder — anything else you noticed (always welcome)">`
        + `<div class="so-actions"><button type="submit" class="so-submit">sign off</button>`
        + `<button type="button" class="so-cancel">cancel</button></div>`
        + `</form>`;
    el.ondragstart = (e) => { e.dataTransfer.setData("text/plain", c.slug); el.classList.add("dragging"); };
    el.ondragend = () => el.classList.remove("dragging");
    const moreBtn = el.querySelector(".more");
    if (moreBtn)
        moreBtn.onclick = (e) => {
            e.stopPropagation();
            const t = el.querySelector(".title");
            t.textContent = t.dataset["full"];
        };
    // ── the short-name editor: input the becoming-slot way (rem-seed-cell-input-handling).
    // The edit is a PREHENSION the user is concrescing — volatile, not-yet-perished. It lives
    // ONLY in the input's own value while typing; nothing shared is touched (so no caret jump,
    // no re-render mid-thought). COMMIT (Enter or blur) is the perishing: POST the name, then
    // load() re-projects everyone. Escape cancels (reverts to datum, the becoming dissolved). ─
    const nameEditBtn = el.querySelector(".name-edit");
    if (nameEditBtn)
        nameEditBtn.onclick = (e) => {
            e.stopPropagation();
            const host = nameEditBtn.parentElement; // the .card-name or .title line
            if (host.querySelector(".name-input"))
                return; // already editing
            const input = document.createElement("input");
            input.className = "name-input";
            input.type = "text";
            input.value = authored; // start from the current datum
            input.placeholder = "a short glance…";
            input.maxLength = 80;
            let done = false;
            const commit = async (save) => {
                if (done)
                    return;
                done = true; // guard: blur fires after Enter too
                const next = input.value.trim();
                if (save && next !== authored) {
                    await api(`/stories/${c.slug}/name`, {
                        method: "POST", headers: { "content-type": "application/json" },
                        body: JSON.stringify({ short_name: next || null }),
                    });
                    load(); // perished → re-project everyone
                }
                else {
                    load(); // restore the card as it was (dissolve the edit)
                }
            };
            input.onkeydown = (ev) => {
                ev.stopPropagation();
                if (ev.key === "Enter") {
                    ev.preventDefault();
                    commit(true);
                }
                else if (ev.key === "Escape") {
                    ev.preventDefault();
                    commit(false);
                }
            };
            input.onblur = () => commit(true);
            input.onclick = (ev) => ev.stopPropagation(); // don't open the drawer while editing
            host.replaceChildren(input); // swap the name line for the volatile input
            input.focus();
            input.select();
        };
    el.querySelectorAll(".st-active .x").forEach((x) => {
        x.onclick = async (e) => {
            e.stopPropagation();
            await api(`/stories/${c.slug}/unassign`, {
                method: "POST", headers: { "content-type": "application/json" },
                body: JSON.stringify({ person: x.dataset["person"] }),
            });
            load();
        };
    });
    const soForm = el.querySelector(".signoff-form");
    el.querySelector(".signoffb").onclick = (e) => {
        e.stopPropagation();
        soForm.hidden = !soForm.hidden;
        if (!soForm.hidden)
            soForm.querySelector(".so-felt").focus();
    };
    soForm.querySelector(".so-cancel").onclick = (e) => { e.stopPropagation(); soForm.hidden = true; };
    soForm.onclick = (e) => e.stopPropagation();
    soForm.querySelectorAll(".so-landed").forEach((btn) => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const wasOn = btn.getAttribute("aria-pressed") === "true";
            soForm.querySelectorAll(".so-landed").forEach((b) => b.setAttribute("aria-pressed", "false"));
            btn.setAttribute("aria-pressed", wasOn ? "false" : "true");
        };
    });
    soForm.onsubmit = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const pressed = soForm.querySelector('.so-landed[aria-pressed="true"]');
        const verdict = pressed ? pressed.dataset["land"] : null;
        const felt = soForm.querySelector(".so-felt").value.trim();
        const remainder = soForm.querySelector(".so-rem").value.trim();
        if (verdict && !felt) {
            soForm.querySelector(".so-felt").focus();
            return;
        }
        if (!verdict && !felt && !remainder) {
            soForm.querySelector(".so-felt").focus();
            return;
        }
        const rem = !verdict
            ? [felt, remainder].filter(Boolean).join(" — ") || null
            : (remainder || null);
        // Ask Who Signs — the human signature cannot be forged or defaulted
        const signer = await requireSigner();
        if (!signer)
            return; // user cancelled the identity modal — do not submit
        await api(`/stories/${c.slug}/sign-off`, {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ by: signer, verdict, felt: verdict ? felt : null, remainder: rem }),
        });
        load();
    };
    el.querySelector(".assignb").onclick = async (e) => {
        e.stopPropagation();
        const person = prompt("Assign to (name):");
        if (!person || !person.trim())
            return;
        await api(`/stories/${c.slug}/assign`, {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ person: person.trim() }),
        });
        load();
    };
    el.querySelector(".banish").onclick = async (e) => {
        e.stopPropagation();
        await api(`/stories/${c.slug}/banish`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
        load();
    };
    el.querySelector(".moveb").onclick = (e) => {
        e.stopPropagation();
        openMoveMenu(el, c.slug, STATE.sprints.map((s) => ({ slug: s.slug, content: s.content || s.slug })), new Set(sprintsPlanning(c.slug)), { api, load });
    };
    el.querySelector(".dependsb").onclick = (e) => {
        e.stopPropagation();
        const others = Object.values(STATE.props)
            .filter((p) => /^story-|^bugfix-/.test(p.slug) && p.slug !== c.slug)
            .map((p) => ({ slug: p.slug, content: p.content || p.slug }));
        sliceOpenDependsMenu(el, c.slug, others, { api, load });
    };
    el.onclick = () => openDrawer(c.slug);
    return el;
}
// ── the composer (raw-miss record box for the grief inbox) ─────────────────────
function composer() {
    const wrap = document.createElement("div");
    wrap.className = "composer";
    wrap.innerHTML = `<textarea placeholder="this doesn't work right…"></textarea><button>Record this miss</button>`;
    const ta = wrap.querySelector("textarea");
    wrap.querySelector("button").onclick = async () => {
        const content = ta.value.trim();
        if (!content)
            return;
        await api("/remainders", {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ content }),
        });
        ta.value = "";
        load();
    };
    return wrap;
}
// ── render bridges: each delegates to its typed slice (imported directly) ──────
function renderSprintBar() {
    const wrap = document.getElementById("sb-sprints");
    if (!wrap)
        return;
    sliceRenderSprintBar(wrap, STATE.sprints || [], LENS, {
        api, load,
        setLens: (slug) => { LENS = { mode: "sprint", sprint: slug }; setLensButtons(); load(); },
        refreshLensButtons: () => setLensButtons(),
    });
}
function setLensButtons() {
    sliceSetLensButtons(LENS);
}
function cardEl(story, extra) {
    const slug = story.slug;
    const p = STATE.props[slug] || {};
    return renderCard({ story, prop: p, assignees: (STATE.assignees && STATE.assignees[slug]) || undefined, extra }, { api, load, openDrawer });
}
function remainderCard(rem) {
    return renderRemainderCard(rem, { api, load, openDrawer });
}
function renderAimBoard() {
    const board = document.getElementById("aimboard");
    if (!board)
        return;
    const rawCols = (STATE.board || { columns: { backlog: [], up_next: [], in_progress: [] } }).columns;
    // LENS FILTER: when a sprint/current-assigned lens is active, only show matching cards.
    const lf = STATE.lensFilter;
    const filteredCols = lf
        ? Object.fromEntries(Object.entries(rawCols).map(([k, cards]) => [k, cards.filter((c) => lf.has(c.slug))]))
        : rawCols;
    // Lens chip: show what's active so the board's scope is unambiguous.
    let chip = document.getElementById("lens-active-chip");
    if (lf) {
        const label = LENS.mode === "sprint"
            ? `Sprint: ${STATE.props[LENS.sprint]?.content || LENS.sprint}`
            : "My current-sprint work";
        if (!chip) {
            chip = document.createElement("div");
            chip.id = "lens-active-chip";
            chip.className = "lens-chip";
            board.parentElement.insertBefore(chip, board);
        }
        chip.innerHTML = `<span class="lens-chip-label">${escapeHtml(label)}</span>`
            + `<button class="lens-chip-clear" title="clear lens">✕</button>`;
        chip.querySelector(".lens-chip-clear").onclick = () => {
            LENS = { mode: "all", sprint: null };
            setLensButtons();
            load();
        };
    }
    else if (chip) {
        chip.remove();
    }
    sliceRenderAimBoard(board, filteredCols, { api, load, aimCard });
}
// the grief inbox (web/src/grief-inbox.ts) — THE LEDGER.
// Tries GET /grief first (the new Ledger endpoint). If that 404s, degrades to
// the legacy renderGriefInbox path so the UI never lies about a missing backend.
function renderLanes() {
    const board = document.getElementById("board");
    if (!board)
        return;
    const gi = window.PenelopeGriefInbox;
    if (!gi) {
        console.warn("renderLanes: PenelopeGriefInbox seam not loaded");
        return;
    }
    // Ledger path: GET /grief → renderLedger
    api("/grief")
        .then((data) => {
        // normalise: ensure the shape exists even if the backend returns partial data
        const band = data.band || { hits_today: 0, griefs_today: 0, ratio: 0 };
        const groups = data.groups || { ready: [], fresh: [], deep: [], records: [] };
        const ledgerData = { band, groups };
        const ledgerDeps = {
            api,
            requireSigner,
            restOptions: () => {
                const cols = (STATE.board && STATE.board.columns) || {};
                const all = [...(cols.in_progress || []), ...(cols.up_next || []), ...(cols.backlog || [])];
                return all.slice(0, 60).map((c) => ({ value: c.slug, label: c.content || c.slug }));
            },
            onMutate: load,
        };
        gi.renderLedger(board, ledgerData, ledgerDeps);
    })
        .catch(() => {
        // /grief not yet live — degrade to legacy grief inbox
        const onRest = async (slug) => {
            try {
                const focus = await api(`/focus/${slug}`).catch(() => null);
                let target = null;
                const edges = (focus && focus.edges) || [];
                const pre = edges.find((e) => e.target === slug && e.predicate === "prehends" && /^story-|^bugfix-/.test(e.source));
                target = pre ? pre.source : null;
                if (!target) {
                    const p = await api(`/remainders/${slug}/promote`, {
                        method: "POST", headers: { "content-type": "application/json" },
                        body: JSON.stringify({ kind: "bugfix" }),
                    }).catch(() => null);
                    target = p && p.promoted_to;
                }
                if (target) {
                    await api(`/remainders/${slug}/resolve`, {
                        method: "POST", headers: { "content-type": "application/json" },
                        body: JSON.stringify({ into_slug: target }),
                    });
                }
            }
            catch (e) {
                console.error("onRest failed for", slug, e);
            }
            load();
        };
        gi.render(board, STATE, composer, remainderCard, onRest);
    });
}
function renderTopologyHeader(root, topo) {
    sliceRenderTopologyHeader(root, topo, { api, load });
}
async function renderSprintView() {
    const root = document.getElementById("sprintview");
    if (!root)
        return;
    root.innerHTML = "";
    await sliceRenderSprintView(root, (STATE.sprints || []), (STATE.prehensions || []), {
        api, load,
        renderTopologyHeader: (r, topo) => renderTopologyHeader(r, topo),
        cardEl: (story, extra) => cardEl(story, extra),
        stateOf: (slug) => stateOf(slug),
        humanizeGrounds: (list) => humanizeGrounds(list),
    }, {
        carryAssignees: (story) => { STATE.assignees[story.slug] = story.assignees || STATE.assignees[story.slug] || []; },
        openAimMenu: (anchor, sprintSlug) => openAimMenu(anchor, sprintSlug),
    });
}
function openAimMenu(anchorEl, sprintSlug) {
    const sprintName = STATE.props[sprintSlug]?.content || sprintSlug;
    const pool = (STATE.board?.columns?.backlog || [])
        .map((c) => ({ slug: c.slug, content: c.content || c.slug }));
    sliceOpenAimMenu(anchorEl, sprintSlug, sprintName, pool, { api, load });
}
async function renderSpikeView() {
    const root = document.getElementById("spikeview");
    if (!root)
        return;
    await sliceRenderSpikeView(root, SPIKE_OBSERVER, { api, openDrawer }, (obs) => { SPIKE_OBSERVER = obs; renderSpikeView(); });
}
let SPIKE_OBSERVER = "hallie";
// ── FIELD_FILTER: the two filter axes (showPast / structureOnly). Owned here (the
//    monolith's global), mutated by the field toggles, read each render. ─────────
const FIELD_FILTER = { showPast: false, structureOnly: false };
// ── EDGE: the ONE shared edge-renderer for BOTH graph views (field + focus) —
//    single source of truth so they can't drift (the r16/r17 bug). Ported verbatim;
//    references the module-level `d3` global + clipToBox. ───────────────────────
const d3g = () => window.d3;
const EDGE = {
    defs(svg) {
        const defs = svg.append("defs");
        defs.append("marker").attr("id", "edgeDot").attr("viewBox", "-5 -5 10 10")
            .attr("refX", 0).attr("refY", 0).attr("markerWidth", 5).attr("markerHeight", 5)
            .attr("orient", "auto").append("circle").attr("r", 3).attr("fill", "rgba(255,255,255,.7)");
        const hook = defs.append("marker").attr("id", "edgeTri").attr("viewBox", "-4 -7 22 16")
            .attr("refX", -3).attr("refY", 0).attr("markerWidth", 16).attr("markerHeight", 12)
            .attr("orient", "auto");
        hook.append("path").attr("d", "M9,-4L0,0L9,4").attr("fill", "rgba(255,255,255,.85)");
        hook.append("path").attr("d", "M0,0 Q9,1 13,5 Q15,7 12,8")
            .attr("fill", "none").attr("stroke", "rgba(255,255,255,.7)").attr("stroke-width", 1.4);
        return defs;
    },
    flip(e) {
        return e.predicate === "perished-from"
            ? { source: e.source, target: e.target, predicate: e.predicate }
            : { source: e.subject ?? e.source, target: e.object ?? e.target, predicate: e.predicate };
    },
    draw(g, links) {
        const link = g.append("g").selectAll("g.link").data(links).join("g").attr("class", "link");
        link.append("line").attr("stroke", "rgba(255,255,255,.5)").attr("stroke-width", 1.5)
            .attr("marker-start", "url(#edgeDot)")
            .attr("marker-end", "url(#edgeTri)");
        link.append("text").attr("class", "edge-label").attr("fill", "rgba(255,255,255,.8)")
            .attr("font-size", 9).attr("text-anchor", "middle").text((d) => EDGE.label(d.predicate));
        return link;
    },
    LABELS: {
        lures: "aims at", plans: "planned in", prehends: "builds on",
        "perished-from": "became", completes: "completes", answers: "answers",
        "holds-alive": "keeps alive", "spoken-from": "framed by",
    },
    label(predicate) { return this.LABELS[predicate] || predicate; },
    tick(link) {
        const cx = (d) => d.x, cy = (d) => d.y;
        link.each(function (d) {
            const [sx, sy] = clipToBox(d.source, cx, cy, d.target);
            const [tx, ty] = clipToBox(d.target, cx, cy, d.source);
            const sel = d3g().select(this);
            sel.select("line").attr("x1", sx).attr("y1", sy).attr("x2", tx).attr("y2", ty);
            sel.select("text").attr("x", (sx + tx) / 2).attr("y", (sy + ty) / 2 - 3);
        });
    },
};
function clipToBox(n, cx, cy, toward) {
    const nx = cx(n), ny = cy(n), tx = cx(toward), ty = cy(toward);
    const dx = tx - nx, dy = ty - ny;
    if (dx === 0 && dy === 0)
        return [nx, ny];
    const halfW = n.w / 2 + 6, halfH = n.h / 2 + 6;
    const scale = Math.min(dx !== 0 ? halfW / Math.abs(dx) : Infinity, dy !== 0 ? halfH / Math.abs(dy) : Infinity);
    return [nx + dx * scale, ny + dy * scale];
}
function rectCollide(pad = 16) {
    let nodes;
    function force(alpha) {
        for (let i = 0; i < nodes.length; i++) {
            const a = nodes[i];
            for (let j = i + 1; j < nodes.length; j++) {
                const b = nodes[j];
                const dx = b.x - a.x, dy = b.y - a.y;
                const ox = (a.w + b.w) / 2 + pad - Math.abs(dx);
                const oy = (a.h + b.h) / 2 + pad - Math.abs(dy);
                if (ox > 0 && oy > 0) {
                    if (ox < oy) {
                        const push = (dx < 0 ? -ox : ox) / 2 * alpha;
                        a.x -= push;
                        b.x += push;
                    }
                    else {
                        const push = (dy < 0 ? -oy : oy) / 2 * alpha;
                        a.y -= push;
                        b.y += push;
                    }
                }
            }
        }
    }
    force.initialize = (n) => { nodes = n; };
    return force;
}
// ── per-FRAME hidden sublime-trees (story-graph-toggle-prehension-filter). The field
//    reads which sublimes THIS observer hides and drops each + its lured subtree. Users
//    ARE frames, so the observer IS the user; the hides are that frame's relationship to
//    the graph (per-frame for free). Toggled from the graph view, operable. ────────────
// ── identity: Ask Who Signs (rem-sign-off-identity-cut-hallie-6) ─────────────
//    The human signature is the one act the AI structurally cannot do.
//    Stored in localStorage("penelope.who"). If absent, the modal opens INSTEAD
//    of submitting — an unsigned sign-off must be impossible, not defaulted.
const WHO_KEY = "penelope.who";
let WHO_SIGNS = localStorage.getItem(WHO_KEY) || "";
function whoSigns() { return WHO_SIGNS; }
function setWhoSigns(name) {
    WHO_SIGNS = name.trim();
    localStorage.setItem(WHO_KEY, WHO_SIGNS);
    const chip = document.getElementById("who-name");
    if (chip)
        chip.textContent = WHO_SIGNS || "?";
}
// resolve /users then open the modal; resolve with the chosen name
let _whoResolvers = [];
let _whoModalUsers = [];
async function openWhoModal() {
    return new Promise(async (resolve) => {
        _whoResolvers.push(resolve);
        // fetch users if we haven't yet
        if (!_whoModalUsers.length) {
            try {
                const users = await api("/users");
                _whoModalUsers = users.map((u) => u.handle || u.slug || u.name || "").filter(Boolean);
            }
            catch {
                _whoModalUsers = ["hallie", "claude", "developer-maintainer"];
            }
        }
        const picks = document.getElementById("who-picks");
        picks.innerHTML = "";
        _whoModalUsers.forEach((u) => {
            const b = document.createElement("button");
            b.className = "who-pick" + (u === WHO_SIGNS ? " selected" : "");
            b.textContent = u;
            b.onclick = () => { _commitWho(u); };
            picks.appendChild(b);
        });
        const input = document.getElementById("who-input");
        input.value = WHO_SIGNS;
        document.getElementById("who-modal").classList.add("open");
        input.focus();
    });
}
function _commitWho(name) {
    const n = name.trim();
    if (!n)
        return;
    setWhoSigns(n);
    document.getElementById("who-modal").classList.remove("open");
    _whoResolvers.forEach((r) => r(n));
    _whoResolvers = [];
}
// require a signer before proceeding — returns the name or null if user cancelled
async function requireSigner() {
    if (WHO_SIGNS)
        return WHO_SIGNS;
    try {
        return await openWhoModal();
    }
    catch {
        return null;
    }
}
let FIELD_OBSERVER = WHO_SIGNS || "hallie"; // whose hides apply (the user reading the field)
let HIDDEN_SUBLIMES = []; // cache, refreshed from /hidden-sublimes
async function refreshHidden() {
    const r = await api(`/hidden-sublimes?observer=${encodeURIComponent(FIELD_OBSERVER)}`).catch(() => ({ hidden: [] }));
    HIDDEN_SUBLIMES = r.hidden || [];
}
/** Toggle a sublime's visibility for the observer-frame: POST hide/show, refetch, re-render.
 *  The hide is a `frame --hides--> sublime` prehension — perished/laid live, read every render. */
async function toggleSublime(sublime) {
    const hidden = HIDDEN_SUBLIMES.includes(sublime);
    await api(`/sublimes/${hidden ? "show" : "hide"}`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ sublime, frame: FIELD_OBSERVER }),
    }).catch(() => { });
    await refreshHidden();
    renderField();
}
// the graph field (web/src/fieldview.ts / wheelview.ts). One deps seam, two projections:
// the ⊙/☰ toggle persists "penelope.fieldmode" and this dispatcher picks the view.
function renderField() {
    const svg = document.getElementById("field");
    if (!svg)
        return;
    const deps = {
        state: STATE,
        filter: FIELD_FILTER,
        fieldFilter: window.PenelopeFieldFilter || null,
        hiddenSublimes: HIDDEN_SUBLIMES,
        onToggleSublime: (s) => void toggleSublime(s),
        d3: d3g(),
        EDGE,
        openDrawer,
        rerender: () => renderField(),
    };
    // THE WHEEL IS KILLED FOR NOW (Hallie 6/10 night, rem-directive-hallie-6-10-night-kill):
    // renderWheel + the pure polar fns stay in wheelview.ts (supersede-not-delete; the
    // hyperbolic cards may resurrect it), but the field renders ONLY the ribbon and the
    // ⊙/☰ toggle leaves the glass. A stale localStorage "wheel" mode is simply not read.
    document.getElementById("field-viewmode")?.remove();
    sliceRenderField(svg, deps);
}
let FOCUS_SLUG = null;
async function renderFocus(slug) {
    FOCUS_SLUG = slug;
    void FOCUS_SLUG;
    const modal = document.getElementById("focus-modal");
    const svg = document.getElementById("focus-svg");
    if (!modal || !svg)
        return;
    modal.classList.add("open");
    await sliceRenderFocus(modal, svg, slug, {
        api: (path) => api(path).catch(() => null),
        d3: d3g(),
        EDGE,
        rectCollide,
        recenter: (s) => renderFocus(s),
    }, document.getElementById("focus-title"));
}
// ── THE STAND UP VIEW (story-fix-standup-empty): the orchestration the monolith
//    swallowed. The header names the cut, the group-by toggle flips flat⇄by-person,
//    and standupColumns (the slice) builds each 4-column strip. Restored here in TS
//    so it can never be swallowed again. ─────────────────────────────────────────
function standupDeps() {
    return {
        api, load, aimCard,
        contentOf: (slug) => (STATE.props[slug]?.content) || slug,
        assigneesOf: (slug) => STATE.assignees[slug] || [],
        otherStories: (exclude) => standupOtherStories(exclude),
        requireSigner,
        users: () => _whoModalUsers.length ? _whoModalUsers : [],
    };
}
function standupColumns(colMap, compact = false) {
    ["done", "blocked", "doing", "next"].forEach((k) => (colMap?.[k] || []).forEach((card) => {
        STATE.assignees[card.slug] = card.assignees || STATE.assignees[card.slug] || [];
    }));
    return sliceStandupColumns(colMap, standupDeps(), compact);
}
function standupOtherStories(exclude) {
    const cols = (STATE.board && STATE.board.columns) || {};
    const all = [...(cols.in_progress || []), ...(cols.up_next || []), ...(cols.backlog || [])];
    return all.filter((c) => c.slug !== exclude).slice(0, 60)
        .map((c) => ({ value: c.slug, label: c.content || c.slug }));
}
let STANDUP_BY = "flat";
async function renderStandup() {
    const root = document.getElementById("standupview");
    if (!root)
        return;
    root.innerHTML = "<div class='sv-loading'>reading the stand-up…</div>";
    const data = await api("/standup").catch(() => ({ cut: null, columns: { done: [], blocked: [], doing: [], next: [] }, lanes: [] }));
    root.innerHTML = "";
    const cutName = data.cut ? (STATE.props[data.cut]?.content || data.cut) : null;
    const head = document.createElement("div");
    head.className = "su-head";
    head.innerHTML = cutName
        ? `<span class="su-title">🧍 Stand Up</span><span class="su-cut">on “${escapeHtml(sliceSprintShortName(cutName))}”`
            + (data.fallback ? ` <span class="su-nocut">(no current set — showing the most-aimed cut)</span>` : "")
            + `</span>`
        : `<span class="su-title">🧍 Stand Up</span><span class="su-cut su-nocut">no cut to stand up on — precipitate one from CT (Sprints), then aim stories into it</span>`;
    const toggle = document.createElement("div");
    toggle.className = "su-groupby";
    toggle.innerHTML =
        `<button class="su-gb ${STANDUP_BY === "flat" ? "active" : ""}" data-by="flat">▦ Board</button>`
            + `<button class="su-gb ${STANDUP_BY === "person" ? "active" : ""}" data-by="person">🧍 By person</button>`;
    toggle.querySelectorAll(".su-gb").forEach((b) => b.onclick = () => { STANDUP_BY = b.dataset["by"]; renderStandup(); });
    head.appendChild(toggle);
    root.appendChild(head);
    if (STANDUP_BY === "person" && (data.lanes || []).length) {
        data.lanes.forEach((lane) => {
            const n = lane.done.length + lane.blocked.length + lane.doing.length + lane.next.length;
            const laneEl = document.createElement("div");
            laneEl.className = "su-lane" + (lane.who === "unclaimed" ? " su-lane-unclaimed" : "");
            const who = lane.who === "unclaimed" ? "◌ unclaimed" : "◗ " + lane.who.replace(/^frame-/, "");
            laneEl.innerHTML = `<div class="su-lane-head">${escapeHtml(who)}<span class="su-lane-count">${n}</span></div>`;
            laneEl.appendChild(standupColumns(lane, true));
            root.appendChild(laneEl);
        });
    }
    else {
        root.appendChild(standupColumns(data.columns));
    }
}
// sprintShortName lives in the sprintbar slice — re-exported there.
import { sprintShortName as sliceSprintShortName } from "./sprintbar.js";
// ── the view router + the bootstrap (event wiring). Ported verbatim. ───────────
const DRAWER_STACK = [];
function refreshDrawerNav() {
    const nav = document.getElementById("d-nav");
    const crumb = document.getElementById("d-crumb");
    const depth = Math.max(0, DRAWER_STACK.length - 1);
    if (depth <= 0) {
        nav.hidden = true;
        return;
    }
    nav.hidden = false;
    document.getElementById("d-back").disabled = depth < 1;
    document.getElementById("d-origin").disabled = depth < 1;
    crumb.textContent = depth === 1 ? "1 card back" : `${depth} cards back`;
}
async function openDrawer(slug, push = true) {
    const drawer = document.getElementById("drawer");
    if (push && !drawer.classList.contains("open"))
        DRAWER_STACK.length = 0;
    if (push && DRAWER_STACK[DRAWER_STACK.length - 1] !== slug)
        DRAWER_STACK.push(slug);
    drawer.classList.add("open");
    refreshDrawerNav();
    const p = STATE.props[slug] || {};
    document.getElementById("d-title").textContent = p.content || slug;
    document.getElementById("d-slug").textContent = slug;
    document.getElementById("d-inertia").textContent = "loading…";
    document.getElementById("d-commits").textContent = "loading…";
    document.getElementById("d-grief").textContent = "loading…";
    document.getElementById("d-serves").textContent = "loading…";
    const [inertia, commits, grief, lures] = await Promise.all([
        api(`/inertia/${slug}`).catch(() => null),
        api(`/propositions/${slug}/commits`).catch(() => ({ commits: [] })),
        api(`/grief-cost/${slug}`).catch(() => null),
        api(`/stories/${slug}/lures`).catch(() => ({ lures: [] })),
    ]);
    const sw = document.getElementById("d-serves");
    const trunc = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
    const ls = (lures && lures.lures) || [];
    if (ls.length) {
        sw.innerHTML = ls.map((l) => {
            const name = trunc(l.content || l.sublime, 60);
            const how = l.direct ? "directly serves" : "serves";
            const via = (l.via && l.via.length)
                ? ` <span class="serves-via">via ${l.via.map((v) => escapeHtml(trunc(STATE.props[v]?.content || v, 24))).join(" → ")}</span>`
                : "";
            return `<div class="serves-line" data-lure="${escapeHtml(l.sublime)}">`
                + `✦ ${how}: <b>${escapeHtml(name)}</b>${via}</div>`;
        }).join("");
        sw.querySelectorAll(".serves-line").forEach((el) => el.onclick = () => openDrawer(el.getAttribute("data-lure")));
    }
    else {
        sw.innerHTML = `<div class="serves-empty">✦ what is this for? — not yet aimed at a green light</div>`;
    }
    document.getElementById("d-inertia").innerHTML = inertia
        ? `phase <b>${inertia.phase ?? p.phase}</b> · inertia <b>${(inertia.inertia ?? 0).toFixed?.(2) ?? inertia.inertia}</b>`
        : `phase <b>${p.phase}</b>`;
    const cwrap = document.getElementById("d-commits");
    const cs = commits.commits || [];
    cwrap.innerHTML = cs.length
        ? cs.map((c) => `<div class="commit"><code>${(c.commit_sha || "").slice(0, 8)}</code> ${c.rotation_tag || ""}`
            + (c.remainder ? `<div class="remainder-text">remainder: ${escapeHtml(c.remainder)}</div>` : "") + `</div>`).join("")
        : `<div class="empty">no commits perished toward this yet</div>`;
    document.getElementById("d-grief").innerHTML = grief
        ? `grieving costs <b>${(grief.total_inertia_to_grieve ?? 0).toFixed?.(2) ?? grief.total_inertia_to_grieve}</b> `
            + `across <b>${(grief.dependents || []).length}</b> dependents`
            + (grief.heaviest?.length ? `<br><span class="slug">heaviest: ${grief.heaviest.slice(0, 3).map((h) => h.slug || h).join(", ")}</span>` : "")
        : `<div class="empty">—</div>`;
}
function setView(mode) {
    // "lanes" = no mode class (the CSS shows #board when no mode class is set)
    document.body.classList.toggle("board-mode", mode === "board");
    document.body.classList.toggle("field-mode", mode === "field");
    document.body.classList.toggle("sprints-mode", mode === "sprints");
    document.body.classList.toggle("spike-mode", mode === "spike");
    document.body.classList.toggle("standup-mode", mode === "standup");
    // Board and One-table left the NAV (story-the-nav-narrows-to-what-earns) but not the
    // code — their buttons are optional now, the modes still render if summoned.
    document.getElementById("view-board")?.classList.toggle("active", mode === "board");
    document.getElementById("view-lanes").classList.toggle("active", mode === "lanes");
    document.getElementById("view-field").classList.toggle("active", mode === "field");
    document.getElementById("view-sprints").classList.toggle("active", mode === "sprints");
    document.getElementById("view-spike")?.classList.toggle("active", mode === "spike");
    document.getElementById("view-standup").classList.toggle("active", mode === "standup");
    if (mode === "field")
        void refreshHidden().then(renderField); // fresh hides on open
    if (mode === "sprints")
        renderSprintView();
    if (mode === "spike")
        renderSpikeView();
    if (mode === "standup")
        renderStandup();
    if (mode === "lanes")
        renderLanes(); // wake the grief inbox on nav click
}
async function showNewJersey() {
    const list = document.getElementById("nj-list");
    document.getElementById("nj-modal").classList.add("open");
    list.innerHTML = "<div class='empty'>loading…</div>";
    const banished = await api("/new-jersey").catch(() => []);
    if (!banished.length) {
        list.innerHTML = "<div class='empty'>New Jersey is empty — nothing banished.</div>";
        return;
    }
    list.innerHTML = "";
    banished.forEach((b) => {
        const row = document.createElement("div");
        row.className = "nj-row";
        const when = b.surface_at ? new Date(b.surface_at).toLocaleDateString() : "—";
        row.innerHTML = `<span class="nj-title">${escapeHtml(b.title)}</span>`
            + `<span class="nj-when">returns ~${when}</span>`
            + `<button class="nj-recall">↩ recall</button>`;
        row.querySelector(".nj-recall").onclick = async () => {
            await api(`/stories/${b.story}/recall`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
            showNewJersey();
            load();
        };
        list.appendChild(row);
    });
}
function boot() {
    document.getElementById("view-standup").onclick = () => setView("standup");
    document.getElementById("view-lanes").onclick = () => setView("lanes");
    document.getElementById("view-field").onclick = () => setView("field");
    document.getElementById("view-sprints").onclick = () => setView("sprints");
    // nixed from the nav (Hallie 6/10) — wired only if the buttons return:
    const vb = document.getElementById("view-board");
    if (vb)
        vb.onclick = () => setView("board");
    const vs = document.getElementById("view-spike");
    if (vs)
        vs.onclick = () => setView("spike");
    if (localStorage.getItem("penelope-legend-dismissed") === "1")
        document.body.classList.add("legend-dismissed");
    document.getElementById("legend-close")?.addEventListener("click", () => {
        document.body.classList.add("legend-dismissed");
        localStorage.setItem("penelope-legend-dismissed", "1");
    });
    document.getElementById("legend-reopen")?.addEventListener("click", () => {
        document.body.classList.remove("legend-dismissed");
        localStorage.removeItem("penelope-legend-dismissed");
    });
    // Stand Up is home now — the daily driver opens first (Board left the nav).
    document.body.classList.add("standup-mode");
    // Rerack answers the hand (rem-uat-hallie-6-10-late-rerack): disable + speak
    // while the reload runs, so the click visibly DID something.
    const rerackBtn = document.getElementById("refresh");
    rerackBtn.onclick = async () => {
        rerackBtn.disabled = true;
        const was = rerackBtn.textContent;
        rerackBtn.textContent = "⟳ reracking…";
        try {
            await load();
        }
        finally {
            rerackBtn.textContent = was;
            rerackBtn.disabled = false;
        }
    };
    document.getElementById("drawer-close").onclick = () => {
        document.getElementById("drawer").classList.remove("open");
        DRAWER_STACK.length = 0;
    };
    document.getElementById("d-back").onclick = () => {
        if (DRAWER_STACK.length < 2)
            return;
        DRAWER_STACK.pop();
        openDrawer(DRAWER_STACK[DRAWER_STACK.length - 1], false);
    };
    document.getElementById("d-origin").onclick = () => {
        if (DRAWER_STACK.length < 2)
            return;
        const origin = DRAWER_STACK[0];
        DRAWER_STACK.length = 1;
        openDrawer(origin, false);
    };
    document.getElementById("d-see-graph").onclick = () => {
        const slug = document.getElementById("d-slug").textContent;
        if (!slug)
            return;
        const tv = window.PenelopeTraversal;
        if (tv)
            tv.open(slug);
        else
            renderFocus(slug);
    };
    document.getElementById("focus-close").onclick = () => document.getElementById("focus-modal").classList.remove("open");
    document.getElementById("focus-modal").onclick = (e) => {
        if (e.target.id === "focus-modal")
            e.currentTarget.classList.remove("open");
    };
    document.querySelectorAll(".sb-lens").forEach((b) => {
        b.onclick = () => {
            LENS = { mode: b.dataset["lens"], sprint: null };
            setLensButtons();
            load();
        };
    });
    document.getElementById("sb-newjersey").onclick = showNewJersey;
    document.getElementById("nj-close").onclick = () => document.getElementById("nj-modal").classList.remove("open");
    document.getElementById("nj-modal").onclick = (e) => {
        if (e.target.id === "nj-modal")
            e.currentTarget.classList.remove("open");
    };
    // identity chip + modal wiring (Ask Who Signs)
    const whoChipName = document.getElementById("who-name");
    if (whoChipName)
        whoChipName.textContent = WHO_SIGNS || "?";
    document.getElementById("who-chip").onclick = () => openWhoModal();
    document.getElementById("who-close").onclick = () => {
        document.getElementById("who-modal").classList.remove("open");
        _whoResolvers.forEach((r) => r(WHO_SIGNS)); // resolve with existing (possibly empty)
        _whoResolvers = [];
    };
    document.getElementById("who-modal").onclick = (e) => {
        if (e.target.id === "who-modal") {
            document.getElementById("who-modal").classList.remove("open");
            _whoResolvers.forEach((r) => r(WHO_SIGNS));
            _whoResolvers = [];
        }
    };
    document.getElementById("who-confirm").onclick = () => {
        const input = document.getElementById("who-input");
        _commitWho(input.value);
    };
    document.getElementById("who-input").onkeydown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            _commitWho(e.target.value);
        }
    };
    document.getElementById("sb-new").onclick = async () => {
        const content = prompt("New sprint name (e.g. 2026-W24):");
        if (!content || !content.trim())
            return;
        const slug = "sprint-" + content.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const pred = STATE.sprints.length ? STATE.sprints[STATE.sprints.length - 1].slug : null;
        await api("/sprints", {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ slug, content: content.trim(), predecessor: pred }),
        });
        load();
    };
    load();
}
// reference STANDUP_COLS so the import isn't dead (the slice's column order).
void STANDUP_COLS;
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
}
else {
    boot();
}
//# sourceMappingURL=app.js.map