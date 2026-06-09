/* Penelope board. Two reads of one live graph:
   - Lanes: Trello-style lists = the rerack buckets (do-able-now glows,
     invalidated detaches). The manager-legible view.
   - Gravity field: d3-force. Node mass = inertia (heavy facts sink), phase =
     temperature, do-able-now glows. The signature view.
   Both are PURE READS of /rerack + /propositions — never a stored status (§7). */



//MISS: Typescript would be more maintainable and legible and in line with the process metaphysics -> sublime: maintain, ->sublime: conways law
//MISS: This is huge monofile -> sublime: maintain
//HIT: IT WORKS
//MISS: How can we make this into reusable components -> sublime: DRY -> sublime: maintain
const api = (path, opts) => fetch(path, opts).then(r => {
  if (!r.ok) throw new Error(`${path} → ${r.status}`);
  return r.json();
});

const PHASE_ORDER = { volatile: 0, fluid: 1, salt: 2, locked: 3 };

// ── shared state: the last rerack + propositions, so both views render the same
let STATE = { props: {}, rerack: null, remainders: [] };

let LENS = { mode: "all", sprint: null };   // all | sprint | current-assigned
let FIELD_FILTER = { showPast: false, structureOnly: false };  // field: two filter axes. showPast=hide shipped/perished (salt) for a live birds-eye. structureOnly=collapse the volatile haze to the live SKELETON (sprints/versions/lures/grounded work). Both toggle; nothing is deleted — the detail is one click away. Predicate logic lives in web/src/field-filter.ts (window.PenelopeFieldFilter); this default is the monolith's to own.

async function load() {
  const [props, rerack, remainders, prehensions, sprintData, remAll] = await Promise.all([
    api("/propositions"),
    api("/rerack"),
    api("/remainders").catch(() => []),       // tolerate older backends
    api("/prehensions").catch(() => []),      // tolerate older backends
    api("/sprints").catch(() => ({ current: null, sprints: [] })),
    api("/remainders?include_resolved=true").catch(() => null),  // for the metabolized count
  ]);
  STATE.props = Object.fromEntries(props.map(p => [p.slug, p]));

  STATE.rerack = rerack;
  // Feed the FULL remainder list (open + resolved) when we have it, so the Grief Inbox can
  // render the rested-miss lineage ("became X") — a resolved miss reads as metabolized, not
  // erased. partitionByRest splits open vs rested at render. Falls back to open-only if the
  // include_resolved fetch wasn't available. Pure read of resolved_into — no stored state.
  STATE.remainders = remAll || remainders;
  // how many misses have ALREADY been metabolized (resolved into a fix) — so the grief
  // inbox can show work DONE, not just the open backlog. Pure read, no backend change.
  STATE.remainderStats = remAll
    ? { resolved: remAll.filter(r => r.resolved_into).length }
    : null;
  STATE.prehensions = prehensions;
  STATE.sprints = sprintData.sprints || [];
  STATE.currentSprint = sprintData.current;
  STATE.board = await api("/board").catch(() => ({ columns: { backlog: [], up_next: [], in_progress: [] } }));
  // the planning topology (projection layer) — so cards can show their deps + the sprint
  // view its sublimes/dates. Read live; tolerate older backends.
  STATE.topology = await api("/topology").catch(() => ({ sublimes: [], precipitated: [], dates: [], deps: [] }));
  STATE.depsByStory = {};
  (STATE.topology.deps || []).forEach(d => (STATE.depsByStory[d.dependent] = STATE.depsByStory[d.dependent] || []).push(d.dependency));

  // lens: which stories the board shows, and the assignee chips on cards.
  STATE.assignees = {};
  STATE.lensFilter = null;            // null = show all; else a Set of allowed slugs
  if (LENS.mode === "sprint" && LENS.sprint) {
    const v = await api(`/view/sprint/${LENS.sprint}`).catch(() => ({ stories: [] }));
    STATE.lensFilter = new Set(v.stories.map(s => s.slug));
    v.stories.forEach(s => { STATE.assignees[s.slug] = s.assignees || []; });
  } else if (LENS.mode === "current-assigned") {
    const v = await api(`/view/current-assigned`).catch(() => ({ stories: [] }));
    STATE.lensFilter = new Set(v.stories.map(s => s.slug));
    v.stories.forEach(s => { STATE.assignees[s.slug] = s.assignees || []; });
  }

  renderSprintBar();
  renderAimBoard();
  renderLanes();
  if (document.body.classList.contains("field-mode")) renderField();
  if (document.body.classList.contains("sprints-mode")) renderSprintView();
  if (document.body.classList.contains("standup-mode")) renderStandup();
}

// apply the active lens to a list of rerack story-states
function applyLens(states) {
  if (!STATE.lensFilter) return states;
  return states.filter(s => STATE.lensFilter.has(s.slug));
}

// short chip name: drop the "Sprint: " prefix and the "— gloss" tail, so a chip reads
// "The Graph Reads True" not the full sentence. (r36 — declogging the sprint selector.)
function sprintShortName(content) {
  let s = (content || "").replace(/^Sprint:\s*/i, "");
  const dash = s.search(/\s[—–-]\s/);
  if (dash > 0) s = s.slice(0, dash);
  return s.trim().slice(0, 28) || content;
}

// ── sprint bar: sprints are lures; pick the lens to read the board by ───────
// STRANGLED → web/src/sprintbar.ts (window.PenelopeSprintBar), proven faithful (32 equiv
// assertions, 0 diffs). The chip class/HTML/short-name logic lives typed behind the seam;
// the LENS global + the setLens triple stay in the monolith, wired via deps.
function renderSprintBar() {
  const wrap = document.getElementById("sb-sprints");
  if (!wrap) return;
  if (!window.PenelopeSprintBar) { wrap.innerHTML = ""; return; }
  window.PenelopeSprintBar.render(wrap, STATE.sprints || [], LENS, {
    api, load,
    setLens: (slug) => { LENS = { mode: "sprint", sprint: slug }; setLensButtons(); load(); },
    refreshLensButtons: () => setLensButtons(),
  });
}

function setLensButtons() {
  if (window.PenelopeSprintBar) return window.PenelopeSprintBar.setLensButtons(LENS);
  document.querySelectorAll(".sb-lens").forEach(b =>
    b.classList.toggle("active", b.dataset.lens === LENS.mode));
  document.querySelectorAll(".sb-sprint").forEach(b => b.classList.remove("active"));
}

// ── card factory ──────────────────────────────────────────────────────────
function phaseOf(slug) { return STATE.props[slug]?.phase || "volatile"; }

function cardEl(story, extra) {
  // STRANGLED: the card render is now owned by the typed module (window.PenelopeCard,
  // from web/src/card.ts) — proven faithful (134,170 equivalence checks, 0 diffs).
  // This is pure delegation; the legacy body has been deleted.
  if (!window.PenelopeCard) {
    throw new Error("PenelopeCard seam not loaded — card.js must load before penelope.js");
  }
  const slug = story.slug;
  const p = STATE.props[slug] || {};
  return window.PenelopeCard.cardEl(
    { story, prop: p, assignees: (STATE.assignees && STATE.assignees[slug]) || undefined, extra },
    { api, load, openDrawer },
  );
}

function laneEl(key, label, stories, renderCard) {
  const lane = document.createElement("div");
  lane.className = `lane lane-${key}`;
  lane.innerHTML = `<h2><span class="dot"></span>${label}<span class="count">${stories.length}</span></h2>`;
  const cards = document.createElement("div");
  cards.className = "cards";
  if (!stories.length) {
    const e = document.createElement("div"); e.className = "empty"; e.textContent = "— nothing here —";
    cards.appendChild(e);
  } else {
    stories.forEach(s => cards.appendChild(renderCard(s)));
  }
  lane.appendChild(cards);
  return lane;
}

// one raw-remainder card — the triageable miss (promote/defer). Pulled out of
// renderLanes so the inbox can group cards by perceiving subject (reporter).
function remainderCard(rem) {
  // STRANGLED: owned by the typed card module (window.PenelopeCard, from web/src/card.ts) —
  // proven faithful. Pure delegation; the legacy body has been deleted.
  if (!window.PenelopeCard) {
    throw new Error("PenelopeCard seam not loaded — card.js must load before penelope.js");
  }
  return window.PenelopeCard.remainderCard(rem, { api, load, openDrawer });
}

function renderLanes() {
  const board = document.getElementById("board");
  // THE GRIEF INBOX — fully strangled into the typed module (web/src/grief-inbox.ts,
  // window.PenelopeGriefInbox), proven faithful (94 equivalence checks, 0 diffs). The
  // legacy fallback body is deleted; this seam delegation IS the function now.
  if (!window.PenelopeGriefInbox) {
    console.warn("renderLanes: PenelopeGriefInbox seam not loaded — Grief Inbox unavailable");
    return;
  }
  // onRest: the human one-click rest of a confirmed-but-unrested miss. The rest is a
  // DECLARATION of what the miss became — so we resolve it into the story that already
  // prehends it (its real successor in the graph), read live at click time. If none
  // prehends it yet, we promote the miss to a bugfix first (so there's a successor to
  // divide into) — the machine never invents the lineage, it uses the one the graph holds.
  const onRest = async (slug) => {
    try {
      // what story already prehends this miss? (the candidate it became)
      const focus = await api(`/focus/${slug}`).catch(() => null);
      let target = null;
      const edges = (focus && focus.edges) || [];
      const pre = edges.find(e => e.target === slug && e.predicate === "prehends" && /^story-|^bugfix-/.test(e.source));
      target = pre ? pre.source : null;
      if (!target) {
        // no successor yet — promote the miss into a bugfix, then rest into it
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
    } catch (e) {
      console.error("onRest failed for", slug, e);
    }
    load();   // re-read: the rested miss leaves the ready-to-rest band, joins Rested
  };
  window.PenelopeGriefInbox.render(board, STATE, composer, remainderCard, onRest);
}

// ── Sprint view (r29): the data REFRAMED into the sprint society ─────────────
// Vertical bands, future/haze at TOP → current in the MIDDLE → past dimmed at the
// BOTTOM (the graph's up=future/down=past grammar). Each band is a BULKHEAD: its
// own stories, sub-grouped by rerack VERDICT (do-able / concrescing / invalidated),
// so a sprint reads its own internal pressure, sealed off from the others.
// Sprints are still LURES, not containers — a band shows what a sprint *plans*.

// The two societies the view reads by (sprint!=version). SPRINTS = the time axis
// (calendar windows + now-line). VERSIONS = the perfection axis (each project's
// ladder; salt rungs are SHIPPED = past, kept visible because perished is
// objectively-immortal — the ladder IS the history). Haze (kind=proposition) is
// no longer a sprint, so it never reaches here.
// STRANGLED → web/src/topology.ts (window.PenelopeTopology), proven faithful (21 equiv
// assertions, 0 diffs). The Sprints-view receding-sublimes header; this shim delegates.
// (Restored here — it lived inside the old renderSprintView block that the sprintview
// strangle removed; the sprintview slice hands it back in as a dep.)
function renderTopologyHeader(root, topo) {
  if (!window.PenelopeTopology) return;
  window.PenelopeTopology.renderHeader(root, topo, { api, load });
}

// STRANGLED → web/src/sprintview.ts (window.PenelopeSprintView), proven faithful (168 equiv
// assertions, 0 diffs). The bands, society headers, verdict bucketing, the now-line, and the
// bandsBySociety sort all live typed behind the seam; the topology header (PenelopeTopology)
// + cardEl + stateOf + humanizeGrounds are handed in as deps, openAimMenu/carryAssignees as
// extras. The /view/sprint + /topology fetches live in the slice's shell.
async function renderSprintView() {
  const root = document.getElementById("sprintview");
  if (!root) return;
  if (!window.PenelopeSprintView) { root.innerHTML = ""; return; }
  await window.PenelopeSprintView.render(
    root,
    STATE.sprints || [],
    STATE.prehensions || [],
    {
      api, load,
      renderTopologyHeader: (r, topo) => renderTopologyHeader(r, topo),
      cardEl: (story, extra) => cardEl(story, extra),
      stateOf: (slug) => stateOf(slug),
      humanizeGrounds: (list) => humanizeGrounds(list),
    },
    {
      carryAssignees: (story) => { STATE.assignees[story.slug] = story.assignees || STATE.assignees[story.slug] || []; },
      openAimMenu: (anchor, sprintSlug) => openAimMenu(anchor, sprintSlug),
    },
  );
}

function composer() {
  const wrap = document.createElement("div");
  wrap.className = "composer";
  // "Drop remainder" read as discard (remainder #3). It RECORDS the miss.
  wrap.innerHTML = `<textarea placeholder="this doesn't work right…"></textarea><button>Record this miss</button>`;
  const ta = wrap.querySelector("textarea");
  wrap.querySelector("button").onclick = async () => {
    const content = ta.value.trim();
    if (!content) return;
    await api("/remainders", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ content }),
    });
    ta.value = "";
    load();
  };
  return wrap;
}

// ── the AIM board (r9): columns are aim (draggable = re-plan), state is computed
//    appearance on the card. The Scrum-familiar face that scaffolds the process.
const AIM_COLS = [
  { key: "backlog",     label: "Backlog",
    gloss: "Not aimed at any sprint yet. Drag a card onto a sprint to aim it.",
    why: "This isn't a status — it's stories no sprint is luring toward yet." },
  { key: "up_next",     label: "Up Next",
    gloss: "Aimed at a future sprint (on deck).",
    why: "‘Up Next’ = a card the next sprint plans. Dragging it here re-aims it — a real move, not a label." },
  { key: "in_progress", label: "In Progress",
    gloss: "Aimed at the current sprint (the active lure).",
    why: "Columns are AIMS, not statuses. ‘In Progress’ = planned by the current sprint. Active/Blocked/Done are computed from what each card leans on — you can’t drag a card to ‘Done’; Done is earned when a commit perishes for it." },
];

// rerack-state of a story → the computed appearance (NOT a column, can't be faked)
function stateOf(slug) {
  const r = STATE.rerack || {};
  if ((r.invalidated || []).some(s => s.slug === slug)) {
    const inv = r.invalidated.find(s => s.slug === slug);
    return { kind: "blocked", waiting: (inv.invalidated_by || inv.dissolved_ground || []) };
  }
  if ((r.do_able_now || []).some(s => s.slug === slug)) return { kind: "doable" };
  const c = (r.concrescing || []).find(s => s.slug === slug);
  if (c && c.distance > 0) return { kind: "blocked", waiting: c.unmet || [] };
  return { kind: "open" };
}

// translate ground slugs to human text — never leak internal slugs (r11). A
// completion-EVENT slug (complete-<who>-<story>) is backend plumbing, not a ground
// a person should read; render it as the assignment it is, or drop it.
function humanizeGround(slug) {
  if (slug.startsWith("complete-")) return null;           // internal event — hide
  const p = STATE.props[slug];
  if (p && p.content) return p.content.length > 40 ? p.content.slice(0, 40) + "…" : p.content;
  return slug.replace(/^(story|art|bugfix|rem)-/, "").replace(/-/g, " ");
}
function humanizeGrounds(list) {
  return (list || []).map(humanizeGround).filter(Boolean);
}

// STRANGLED → web/src/aimboard.ts (window.PenelopeAimBoard), proven faithful (12 equiv
// assertions, 0 diffs). The column head/gloss HTML + drag-aim wiring live typed behind the
// seam; aimCard stays in the monolith and is handed in as a dep.
function renderAimBoard() {
  const board = document.getElementById("aimboard");
  if (!board) return;
  if (!window.PenelopeAimBoard) { board.innerHTML = ""; return; }
  const cols = (STATE.board || { columns: { backlog: [], up_next: [], in_progress: [] } }).columns;
  window.PenelopeAimBoard.render(board, cols, { api, load, aimCard });
}

function aimCard(c) {
  const st = stateOf(c.slug);
  const el = document.createElement("div");
  el.className = "aimcard" + (st.kind === "doable" && false ? "" : "");
  el.dataset.phase = c.phase || "volatile";
  el.dataset.slug = c.slug;
  el.draggable = true;

  let stateBadges = "";
  // Active = has a live assignee (the projected completion-event exists)
  (c.assignees || []).forEach(a => {
    const name = a.replace(/^frame-/, "");
    stateBadges += `<span class="st-active seat">⍟ ${escapeHtml(name)} <span class="x" data-person="${escapeHtml(name)}" title="unassign">×</span></span>`;
  });
  if (st.kind === "blocked") {
    const waits = humanizeGrounds(st.waiting);
    stateBadges += `<span class="st-blocked" title="computed — waiting on its grounds">⊘ blocked${waits.length ? ": waiting on " + escapeHtml(waits.join(", ")) : ""}</span>`;
  } else if (st.kind === "doable") {
    stateBadges += `<span class="st-done" title="grounds met — ready (Done is earned when a commit perishes)">▶ ready</span>`;
  }

  // collapse long content (r11 — the retro-protocol wall-of-text). Truncate with
  // an expander so a long story doesn't dominate the column.
  const full = c.content || c.slug;
  const LIMIT = 160;
  const isLong = full.length > LIMIT;
  const titleHtml = isLong
    ? `<div class="title" data-full="${escapeHtml(full)}">${escapeHtml(full.slice(0, LIMIT))}… `
      + `<button class="more">more</button></div>`
    : `<div class="title">${escapeHtml(full)}</div>`;

  // deps chip: what this story leans on (a change in the ground re-racks this one). Read live
  // from the topology; humanized so no slug leaks. Cross-sprint by nature.
  const myDeps = (STATE.depsByStory && STATE.depsByStory[c.slug]) || [];
  const depsChip = myDeps.length
    ? `<div class="deps-row" title="depends on: a change in these re-racks this story">⇲ depends on `
      + myDeps.map(d => `<span class="dep-chip">${escapeHtml(humanizeGround(d) || d)}</span>`).join(" ")
      + `</div>`
    : "";

  el.innerHTML = titleHtml
    + depsChip
    + `<div class="state-row">${stateBadges}</div>`
    + `<div class="row-btns">`
    +   `<button class="signoffb" title="Sign off — a Hit and/or a Miss (each with what you felt) and/or just a remainder. Your frame's salt; a new actual event.">✓ sign off ▾</button>`
    +   `<button class="assignb">＋ assign</button>`
    +   `<button class="moveb" title="move this story into a sprint (a click, not a drag — keyboard-ok, always works)">↪ move ▾</button>`
    +   `<button class="dependsb" title="this story depends on another (a change in the ground re-racks this one) — cross-sprint dep">⇲ depends ▾</button>`
    +   `<button class="banish" title="send to New Jersey — out of sight until it resurfaces">🌙 New Jersey</button>`
    + `</div>`
    // the sign-off form (hidden until ✓ sign off): NOT a binary, and you DON'T pre-classify
    // (rem-miss-hallie-6-9-dont-make — auto-calc the verdict from the fields you fill). You
    // just say what you felt; whether that was a Hit or a Miss is read from one quiet
    // did-it-land choice (default NEITHER = a plain felt note). The remainder field is ALWAYS
    // present — invite the texture no matter what (Mr. Fusion). The verdict is inferred, not
    // demanded up front.
    + `<form class="signoff-form" hidden>`
    +   `<input class="so-felt" type="text" placeholder="how was it? what you felt…">`
    +   `<div class="so-land" title="did it land? (optional — leave both off for a plain note)">`
    +     `<button type="button" class="so-landed" data-land="hit" aria-pressed="false">✓ landed</button>`
    +     `<button type="button" class="so-landed" data-land="miss" aria-pressed="false">✗ didn't</button>`
    +   `</div>`
    +   `<input class="so-rem" type="text" placeholder="a remainder — anything else you noticed (always welcome)">`
    +   `<div class="so-actions"><button type="submit" class="so-submit">sign off</button>`
    +     `<button type="button" class="so-cancel">cancel</button></div>`
    + `</form>`;

  el.ondragstart = (e) => { e.dataTransfer.setData("text/plain", c.slug); el.classList.add("dragging"); };
  el.ondragend = () => el.classList.remove("dragging");

  const moreBtn = el.querySelector(".more");
  if (moreBtn) moreBtn.onclick = (e) => {
    e.stopPropagation();
    const t = el.querySelector(".title");
    t.textContent = t.dataset.full;   // expand to full content
  };

  el.querySelectorAll(".st-active .x").forEach(x => {
    x.onclick = async (e) => {
      e.stopPropagation();
      await api(`/stories/${c.slug}/unassign`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ person: x.dataset.person }),
      });
      load();
    };
  });
  // SIGN-OFF form (§8 the human signature; §sign-off-invites-a-remainder — not binary).
  const soForm = el.querySelector(".signoff-form");
  el.querySelector(".signoffb").onclick = (e) => {
    e.stopPropagation();
    soForm.hidden = !soForm.hidden;
    if (!soForm.hidden) soForm.querySelector(".so-felt").focus();
  };
  soForm.querySelector(".so-cancel").onclick = (e) => { e.stopPropagation(); soForm.hidden = true; };
  soForm.onclick = (e) => e.stopPropagation();   // don't open the drawer while filling
  // the did-it-land toggle: two buttons, at most ONE pressed (the other clears). Pressing the
  // pressed one again clears back to NEITHER (= a plain felt note). The verdict is READ from
  // this, never demanded as a first step — she says what she felt; this just says whether it
  // landed. (rem-miss-hallie-6-9-dont-make — auto-calc, don't pre-classify.)
  soForm.querySelectorAll(".so-landed").forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const wasOn = btn.getAttribute("aria-pressed") === "true";
      soForm.querySelectorAll(".so-landed").forEach(b => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", wasOn ? "false" : "true");
    };
  });
  soForm.onsubmit = async (e) => {
    e.preventDefault(); e.stopPropagation();
    const pressed = soForm.querySelector('.so-landed[aria-pressed="true"]');
    const verdict = pressed ? pressed.dataset.land : null;   // read, not pre-classified
    const felt = soForm.querySelector(".so-felt").value.trim();
    const remainder = soForm.querySelector(".so-rem").value.trim();
    // auto-calc the act from what's filled: a landed-choice makes felt the verdict's quality;
    // felt with no landed-choice is itself a remainder (a plain note); the rem field is its own
    // remainder. At least SOMETHING must be said.
    if (verdict && !felt) { soForm.querySelector(".so-felt").focus(); return; }  // a verdict needs its felt
    if (!verdict && !felt && !remainder) { soForm.querySelector(".so-felt").focus(); return; }  // say something
    // felt-with-no-verdict folds into the remainder stream (a plain felt note IS a remainder).
    const rem = !verdict
      ? [felt, remainder].filter(Boolean).join(" — ") || null
      : (remainder || null);
    await api(`/stories/${c.slug}/sign-off`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ by: "hallie", verdict, felt: verdict ? felt : null, remainder: rem }),
    });
    load();
  };
  el.querySelector(".assignb").onclick = async (e) => {
    e.stopPropagation();
    const person = prompt("Assign to (name):");
    if (!person || !person.trim()) return;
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

  // MOVE MENU (rem-i-cant-move-things-between, rem-drag-to-re-aim-is): a non-drag,
  // click/keyboard way to move a story INTO a sprint. Drag stays for the mouse; this
  // is the robust, headlessly-verifiable, accessible complement — moving a story to a
  // sprint IS a re-prehension (sprint --plans--> story), named explicitly here.
  el.querySelector(".moveb").onclick = (e) => {
    e.stopPropagation();
    openMoveMenu(el, c.slug);
  };
  // the depends-on picker (the 3rd topology door, operable): this story leans on another;
  // a change in the ground re-racks this one. Cross-sprint by nature.
  el.querySelector(".dependsb").onclick = (e) => {
    e.stopPropagation();
    openDependsMenu(el, c.slug);
  };

  el.onclick = () => openDrawer(c.slug);
  return el;
}

// the sprints currently planning a story (context for the move — so it's not a blind
// re-aim). Read from the live prehensions: sprint --plans--> story.
function sprintsPlanning(slug) {
  return (STATE.prehensions || [])
    .filter(e => e.predicate === "plans" && e.object === slug)
    .map(e => e.subject);
}

// STRANGLED → web/src/menus.ts (window.PenelopeMenus), proven faithful (48 equiv assertions,
// 0 diffs). The .move-menu shape, head/item HTML, dismiss/Escape/focus wiring all live typed
// behind the seam now. These shims compute the STATE-derived data and delegate; the impure
// /topology fetch in openDependsMenu lives in the slice's shell.
function openAimMenu(anchorEl, sprintSlug) {
  if (!window.PenelopeMenus) return;
  const board = STATE.board && STATE.board.columns;
  const pool = [ ...((board && board.backlog) || []), ...((board && board.up_next) || []) ];
  window.PenelopeMenus.openAim(anchorEl, sprintSlug, sprintShortName(sprintSlug), pool, { api, load });
}

function openMoveMenu(cardEl, slug) {
  if (!window.PenelopeMenus) return;
  const planning = new Set(sprintsPlanning(slug));
  window.PenelopeMenus.openMove(cardEl, slug, STATE.sprints || [], planning, { api, load });
}

function openDependsMenu(cardEl, slug) {
  if (!window.PenelopeMenus) return;
  const cols = (STATE.board && STATE.board.columns) || {};
  const others = [];
  ["in_progress", "up_next", "backlog"].forEach(k => (cols[k] || []).forEach(c => {
    if (c.slug !== slug) others.push(c);
  }));
  window.PenelopeMenus.openDepends(cardEl, slug, others, { api, load });
}

// ── gravity field (d3-force) — nodes are Trello-card / UML boxes, prehensions
//    are UML association lines (predicate as the edge label). Heavy facts sink.
const CARD_W = 168;
function cardHeight(mass) { return 40 + Math.min(mass, 5) * 4; }  // (legacy; kept for any callers)

// CARD HEIGHT THAT FITS THE TEXT (r34): the old mass-derived height clipped long
// titles ("…the never-reachable horizon of ma"). Estimate wrapped lines from the
// (90-char-capped) content at the card's text width, so the box grows to hold it.
function cardFitHeight(text, kind) {
  const shown = (text || "").slice(0, 90);
  const charsPerLine = 23;                       // ~152px text area at 11px font
  const lines = Math.max(1, Math.min(5, Math.ceil(shown.length / charsPerLine)));
  const KIND_BAR = 15, FOOT = 18, TITLE_LINE = 14, PAD = 6;
  return KIND_BAR + PAD + lines * TITLE_LINE + FOOT;
}

// sublime green-stars are a horizontal star+title flex (no kind bar / foot). Text area
// is ~220px box − ~30px star − padding ≈ 175px ≈ 26 chars/line. Fit the phrase. (r35)
// Sublime green-stars: content-fit BOTH dimensions so short lures aren't over-wide and
// long ones don't clip (rem-residual-green-star-sublime-cards). Clip text and the star
// glyph eats ~22px; width fits the text up to a cap, height fits the wrapped lines AT
// that width — width and height computed from the SAME char budget so they always agree.
const SUBLIME_CLIP = 90, SUBLIME_CHARW = 7.0, SUBLIME_MINW = 140, SUBLIME_MAXW = 300;
function sublimeFitWidth(text) {
  const n = Math.min((text || "").length, SUBLIME_CLIP);
  // one-line width for short lures; cap so long ones wrap instead of stretching
  return Math.round(Math.max(SUBLIME_MINW, Math.min(SUBLIME_MAXW, 34 + n * SUBLIME_CHARW)));
}
function sublimeFitHeight(text) {
  const n = Math.min((text || "").length, SUBLIME_CLIP);
  const charsPerLine = Math.max(8, Math.floor((sublimeFitWidth(text) - 34) / SUBLIME_CHARW));
  const lines = Math.max(1, Math.min(4, Math.ceil(n / charsPerLine)));
  return 18 + lines * 17;
}

// STRANGLED → web/src/fieldview.ts (window.PenelopeField), proven faithful (2318 equiv
// assertions, 0 diffs — the field's layout is fully deterministic, no force sim, so almost
// all of it is pure). The width/fuzz/node-model/sprint-stratified-layout/height/html/styles
// live typed behind the seam (incl sprintStratifiedLayout, now owned by the slice); FIELD_FILTER
// stays a monolith global, the shared EDGE + d3 + openDrawer + the field-filter seam handed in.
// THE LAST RENDER FN: with this delegating, penelope.js holds 0 live render logic.
function renderField() {
  const svgEl = document.getElementById("field");
  if (!svgEl || !window.PenelopeField) return;
  window.PenelopeField.render(svgEl, {
    state: STATE,
    filter: FIELD_FILTER,
    fieldFilter: window.PenelopeFieldFilter || null,
    d3, EDGE,
    openDrawer: (slug) => openDrawer(slug),
    rerender: () => renderField(),
  });
}

// ── ONE shared edge-renderer for BOTH graph views (field + focus) ───────────
// Single source of truth so the two views can't drift again (the duplicated render
// logic was the bug-generator behind r16/r17). Owns: markers, the canonical flip
// rule, drawing, and the per-tick line/clip update.
//
// DUAL-GLYPH prehension edge (Hallie's "s-<o"): a DOT marks one end, a TRIANGLE the
// other. We draw each edge in the MOVEMENT direction (object → subject: the prehended
// flows INTO the prehender) so the triangle, on the SUBJECT/projection end, reads
// LOCALLY as "this is what's pulled toward here" without tracing the line. ●─────▶
// `perished-from` lineage is already a movement (commit → story), so it's NOT flipped.
const EDGE = {
  defs(svg) {
    const defs = svg.append("defs");
    defs.append("marker").attr("id", "edgeDot").attr("viewBox", "-5 -5 10 10")
      .attr("refX", 0).attr("refY", 0).attr("markerWidth", 5).attr("markerHeight", 5)
      .attr("orient", "auto").append("circle").attr("r", 3).attr("fill", "rgba(255,255,255,.7)");
    // THE HOOK (spicy, Hallie): a literal fishing hook at the object end — barb-point
    // at x=0 pointing BACK toward the subject-lure, with a curved shank. The point is
    // pushed further out from the card (refX negative) so the barb reads clearly. The
    // dual-glyph still works without it, but the hook teaches the lure metaphor in the
    // mark itself. orient=auto so it rides the line.
    const hook = defs.append("marker").attr("id", "edgeTri").attr("viewBox", "-4 -7 22 16")
      .attr("refX", -3).attr("refY", 0).attr("markerWidth", 16).attr("markerHeight", 12)
      .attr("orient", "auto");
    // barb (the triangle point, back-pointing)
    hook.append("path").attr("d", "M9,-4L0,0L9,4").attr("fill", "rgba(255,255,255,.85)");
    // curved shank trailing off the point (the hook's bend)
    hook.append("path").attr("d", "M0,0 Q9,1 13,5 Q15,7 12,8")
      .attr("fill", "none").attr("stroke", "rgba(255,255,255,.7)").attr("stroke-width", 1.4);
    return defs;
  },
  // THE FISHING-LURE model (Hallie): the luring entity (SUBJECT) casts a line toward
  // the thing it lures (OBJECT). Line runs subject → object (the cast — NOT flipped).
  // DOT at the subject (the caster/rod). TRIANGLE = the HOOK at the object end,
  // pointing BACK toward the subject-lure (the barb). ●────◁
  flip(e) {
    // keep subject→object as drawn; perished-from already flows commit→story.
    return e.predicate === "perished-from"
      ? { source: e.source, target: e.target, predicate: e.predicate }
      : { source: e.subject ?? e.source, target: e.object ?? e.target, predicate: e.predicate };
  },
  draw(g, links) {
    const link = g.append("g").selectAll("g.link").data(links).join("g").attr("class", "link");
    link.append("line").attr("stroke", "rgba(255,255,255,.5)").attr("stroke-width", 1.5)
      .attr("marker-start", "url(#edgeDot)")   // dot at the line's tail
      .attr("marker-end", "url(#edgeTri)");    // triangle at the line's head (the projection)
    link.append("text").attr("class", "edge-label").attr("fill", "rgba(255,255,255,.8)")
      .attr("font-size", 9).attr("text-anchor", "middle").text(d => EDGE.label(d.predicate));
    return link;
  },
  // plain-language edge labels for a dev who doesn't speak Whitehead. The internal
  // predicate is the truth; this is the translation shown on the line. (Hallie's
  // dogfood goal: get a newcomer from "what is this jargon" to "oh, it aims at that".)
  LABELS: {
    lures: "aims at", plans: "planned in", prehends: "builds on",
    "perished-from": "became", completes: "completes", answers: "answers",
    "holds-alive": "keeps alive", "spoken-from": "framed by",
  },
  label(predicate) { return this.LABELS[predicate] || predicate; },
  tick(link) {
    // NO viewport clamp (Hallie: don't force the graph into an on-screen box — let
    // it spread to natural size; the container scrolls). Use raw node x/y.
    const cx = d => d.x, cy = d => d.y;
    link.each(function (d) {
      const [sx, sy] = clipToBox(d.source, cx, cy, d.target);
      const [tx, ty] = clipToBox(d.target, cx, cy, d.source);
      const sel = d3.select(this);
      sel.select("line").attr("x1", sx).attr("y1", sy).attr("x2", tx).attr("y2", ty);
      sel.select("text").attr("x", (sx + tx) / 2).attr("y", (sy + ty) / 2 - 3);
    });
  },
};

// clip the line from node `n` toward `toward` to n's box edge (a small gap), so
// the arrowhead lands beside the card rather than under it.
function clipToBox(n, cx, cy, toward) {
  const nx = cx(n), ny = cy(n), tx = cx(toward), ty = cy(toward);
  const dx = tx - nx, dy = ty - ny;
  if (dx === 0 && dy === 0) return [nx, ny];
  const halfW = n.w / 2 + 6, halfH = n.h / 2 + 6;   // box half-extents + gap
  const scale = Math.min(
    dx !== 0 ? halfW / Math.abs(dx) : Infinity,
    dy !== 0 ? halfH / Math.abs(dy) : Infinity
  );
  return [nx + dx * scale, ny + dy * scale];
}

// RECTANGULAR collision (Hallie: "without card collision doesn't work" — circle
// collide on wide cards leaves corners overlapping). Pushes apart any two nodes
// whose w×h boxes (plus padding) overlap, along the smaller-overlap axis. Shared by
// both views via the EDGE layout.
function rectCollide(pad = 16) {
  let nodes;
  function force(alpha) {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const ox = (a.w + b.w) / 2 + pad - Math.abs(dx);   // x-overlap
        const oy = (a.h + b.h) / 2 + pad - Math.abs(dy);   // y-overlap
        if (ox > 0 && oy > 0) {                            // boxes overlap
          if (ox < oy) {                                   // resolve on x (smaller push)
            const push = (dx < 0 ? -ox : ox) / 2 * alpha;
            a.x -= push; b.x += push;
          } else {
            const push = (dy < 0 ? -oy : oy) / 2 * alpha;
            a.y -= push; b.y += push;
          }
        }
      }
    }
  }
  force.initialize = (n) => { nodes = n; };
  return force;
}

// ── "see this as graph" — focused graph: card centered, grounds 2 hops UP,
//    actual commit-events DOWN. Click a card to re-center; the graph is walkable.
let FOCUS_SLUG = null;
async function renderFocus(slug) {
  // STRANGLED → web/src/focusview.ts (window.PenelopeFocus), proven faithful (704 equiv
  // assertions on the pure layout/label model; the d3 force-sim is the thin impure shell).
  // FOCUS_SLUG stays here (the monolith owns it); the shared EDGE renderer + rectCollide +
  // d3 + a recenter callback are handed across the seam.
  FOCUS_SLUG = slug;
  const modal = document.getElementById("focus-modal");
  const svgEl = document.getElementById("focus-svg");
  const titleEl = document.getElementById("focus-title");
  if (!modal || !svgEl || !window.PenelopeFocus) return;
  await window.PenelopeFocus.render(modal, svgEl, slug, {
    api: (path) => api(path).catch(() => null),
    d3, EDGE, rectCollide,
    recenter: (s) => renderFocus(s),
  }, titleEl);
}

// ── detail drawer: inertia, commits-by-lineage, grief-cost ──────────────────
// card-nav history (rem-residual-claude-6-4-of): a back-stack so exploring the
// graph card->card is reversible. openDrawer pushes by default; Back/Origin
// navigate WITHOUT pushing (push=false) so they don't loop. The origin is the
// first card opened in a fresh exploration (stack empty when the drawer was shut).
const DRAWER_STACK = [];
function refreshDrawerNav() {
  const nav = document.getElementById("d-nav");
  const crumb = document.getElementById("d-crumb");
  // depth = how many cards are behind the current one
  const depth = Math.max(0, DRAWER_STACK.length - 1);
  if (depth <= 0) { nav.hidden = true; return; }
  nav.hidden = false;
  document.getElementById("d-back").disabled = depth < 1;
  document.getElementById("d-origin").disabled = depth < 1;
  crumb.textContent = depth === 1 ? "1 card back" : `${depth} cards back`;
}

async function openDrawer(slug, push = true) {
  const drawer = document.getElementById("drawer");
  // a fresh open (drawer was closed) starts a new exploration — reset the stack
  if (push && !drawer.classList.contains("open")) DRAWER_STACK.length = 0;
  if (push && DRAWER_STACK[DRAWER_STACK.length - 1] !== slug) DRAWER_STACK.push(slug);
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

  // ✦ SERVES — the lure(s) this story is under, READ by following prehensions up to
  // the green light (focus.lures_of / GET /stories/{slug}/lures). A story's "why" is
  // not stored on it; it's read off the chain. Each is a clickable sentence that
  // navigates UP to that green light (joins the drawer exploration). Empty state
  // LURES rather than voids — "what is this for?" is a question the tool asks back.
  const sw = document.getElementById("d-serves");
  const trunc = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
  const ls = (lures && lures.lures) || [];
  if (ls.length) {
    sw.innerHTML = ls.map(l => {
      const name = trunc(l.content || l.sublime, 60);
      const how = l.direct ? "directly serves" : "serves";
      const via = (l.via && l.via.length)
        ? ` <span class="serves-via">via ${l.via.map(v => escapeHtml(trunc(STATE.props[v]?.content || v, 24))).join(" → ")}</span>`
        : "";
      return `<div class="serves-line" data-lure="${escapeHtml(l.sublime)}">`
        + `✦ ${how}: <b>${escapeHtml(name)}</b>${via}</div>`;
    }).join("");
    sw.querySelectorAll(".serves-line").forEach(el =>
      el.onclick = () => openDrawer(el.getAttribute("data-lure")));
  } else {
    sw.innerHTML = `<div class="serves-empty">✦ what is this for? — not yet aimed at a green light</div>`;
  }

  document.getElementById("d-inertia").innerHTML = inertia
    ? `phase <b>${inertia.phase ?? p.phase}</b> · inertia <b>${(inertia.inertia ?? 0).toFixed?.(2) ?? inertia.inertia}</b>`
    : `phase <b>${p.phase}</b>`;

  const cwrap = document.getElementById("d-commits");
  const cs = commits.commits || [];
  cwrap.innerHTML = cs.length
    ? cs.map(c => `<div class="commit"><code>${(c.commit_sha || "").slice(0, 8)}</code> ${c.rotation_tag || ""}`
        + (c.remainder ? `<div class="remainder-text">remainder: ${escapeHtml(c.remainder)}</div>` : "") + `</div>`).join("")
    : `<div class="empty">no commits perished toward this yet</div>`;

  document.getElementById("d-grief").innerHTML = grief
    ? `grieving costs <b>${(grief.total_inertia_to_grieve ?? 0).toFixed?.(2) ?? grief.total_inertia_to_grieve}</b> `
      + `across <b>${(grief.dependents || []).length}</b> dependents`
      + (grief.heaviest?.length ? `<br><span class="slug">heaviest: ${grief.heaviest.slice(0,3).map(h => h.slug || h).join(", ")}</span>` : "")
    : `<div class="empty">—</div>`;
}

// ── "⊹ One-table" muslin: the spike grammar served live, read-only. Proves the new
// grammar SAYS what the old one structurally cannot. Grouped by role with `contested`
// FIRST (the laundered-invisible node the old grammar masked, made to glow), and an
// observer toggle that re-reads the SAME board through a different line (phase is
// frame-relative — one stored phase column could never do this). Opt-in; replaces nothing.
const SPIKE_OBSERVERS = ["hallie", "claude", "newcomer"];
let SPIKE_OBSERVER = "hallie";
const SPIKE_ROLE_ORDER = ["contested", "miss", "landing", "lure", "held"];
const SPIKE_ROLE_GLOSS = {
  contested: "landed-on AND still felt as a miss — the contest the old grammar laundered into a calm 'landing'. It glows here.",
  miss: "an open felt-miss — grief still live, not yet divided into a successor.",
  landing: "a hit lands on it — including, now, landing on a remainder (Hit-on-a-miss, unsayable in the old schema).",
  lure: "prehended-toward — a live aim reaches for it.",
  held: "merely held alive — no stronger relation reads off its edges yet.",
};

// STRANGLED → web/src/spikeview.ts (window.PenelopeSpikeView), proven faithful (109 equiv
// assertions, 0 diffs). The head/lane/occasion-card HTML + role grouping + truncation all live
// typed behind the seam; SPIKE_OBSERVER stays a monolith global, threaded in + updated via the
// setObserver callback.
async function renderSpikeView() {
  const root = document.getElementById("spikeview");
  if (!root) return;
  if (!window.PenelopeSpikeView) { root.innerHTML = ""; return; }
  await window.PenelopeSpikeView.render(root, SPIKE_OBSERVER, { api, openDrawer },
    (obs) => { SPIKE_OBSERVER = obs; renderSpikeView(); });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ── wiring ──────────────────────────────────────────────────────────────────
function setView(mode) {  // mode: board | lanes | field | sprints | spike | standup
  document.body.classList.toggle("board-mode", mode === "board");
  document.body.classList.toggle("field-mode", mode === "field");
  document.body.classList.toggle("sprints-mode", mode === "sprints");
  document.body.classList.toggle("spike-mode", mode === "spike");
  document.body.classList.toggle("standup-mode", mode === "standup");
  document.getElementById("view-board").classList.toggle("active", mode === "board");
  document.getElementById("view-lanes").classList.toggle("active", mode === "lanes");
  document.getElementById("view-field").classList.toggle("active", mode === "field");
  document.getElementById("view-sprints").classList.toggle("active", mode === "sprints");
  document.getElementById("view-spike").classList.toggle("active", mode === "spike");
  document.getElementById("view-standup").classList.toggle("active", mode === "standup");
  if (mode === "field") renderField();
  if (mode === "sprints") renderSprintView();
  if (mode === "spike") renderSpikeView();
  if (mode === "standup") renderStandup();
}
document.getElementById("view-standup").onclick = () => setView("standup");
document.getElementById("view-board").onclick = () => setView("board");
document.getElementById("view-lanes").onclick = () => setView("lanes");
document.getElementById("view-field").onclick = () => setView("field");
document.getElementById("view-sprints").onclick = () => setView("sprints");
document.getElementById("view-spike").onclick = () => setView("spike");

// "Start here" legend (r33): dismiss is remembered; a "?" puck brings it back.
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
document.body.classList.add("board-mode");   // default to the aim board
document.getElementById("refresh").onclick = load;
document.getElementById("drawer-close").onclick = () => {
  document.getElementById("drawer").classList.remove("open");
  DRAWER_STACK.length = 0;                        // shutting the drawer ends the exploration
};

// Back: pop the current card, re-open the previous one (no re-push, no loop).
document.getElementById("d-back").onclick = () => {
  if (DRAWER_STACK.length < 2) return;
  DRAWER_STACK.pop();                             // drop current
  const prev = DRAWER_STACK[DRAWER_STACK.length - 1];
  openDrawer(prev, false);
};
// Origin: jump back to the first card of this exploration.
document.getElementById("d-origin").onclick = () => {
  if (DRAWER_STACK.length < 2) return;
  const origin = DRAWER_STACK[0];
  DRAWER_STACK.length = 1;                        // collapse to just the origin
  openDrawer(origin, false);
};

// "See as graph" — focus on the card the drawer is showing. STRANGLER SEAM: prefer
// the typed TS traversal view (window.PenelopeTraversal, from web/src) when it's
// loaded; fall back to the legacy force-physics focus-modal otherwise. This is the
// one line in the monolith that hands off to the new layer — nothing else changes.
document.getElementById("d-see-graph").onclick = () => {
  const slug = document.getElementById("d-slug").textContent;
  if (!slug) return;
  if (window.PenelopeTraversal) window.PenelopeTraversal.open(slug);
  else renderFocus(slug);
};
document.getElementById("focus-close").onclick = () =>
  document.getElementById("focus-modal").classList.remove("open");
document.getElementById("focus-modal").onclick = (e) => {  // click backdrop to close
  if (e.target.id === "focus-modal") e.currentTarget.classList.remove("open");
};

// lens buttons (All stories / My current-sprint work) + new sprint
document.querySelectorAll(".sb-lens").forEach(b => {
  b.onclick = () => {
    LENS = { mode: b.dataset.lens, sprint: null };
    setLensButtons(); load();
  };
});
async function showNewJersey() {
  const list = document.getElementById("nj-list");
  document.getElementById("nj-modal").classList.add("open");
  list.innerHTML = "<div class='empty'>loading…</div>";
  const banished = await api("/new-jersey").catch(() => []);
  if (!banished.length) { list.innerHTML = "<div class='empty'>New Jersey is empty — nothing banished.</div>"; return; }
  list.innerHTML = "";
  banished.forEach(b => {
    const row = document.createElement("div");
    row.className = "nj-row";
    const when = b.surface_at ? new Date(b.surface_at).toLocaleDateString() : "—";
    row.innerHTML = `<span class="nj-title">${escapeHtml(b.title)}</span>`
      + `<span class="nj-when">returns ~${when}</span>`
      + `<button class="nj-recall">↩ recall</button>`;
    row.querySelector(".nj-recall").onclick = async () => {
      await api(`/stories/${b.story}/recall`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
      showNewJersey(); load();
    };
    list.appendChild(row);
  });
}
document.getElementById("sb-newjersey").onclick = showNewJersey;
document.getElementById("nj-close").onclick = () => document.getElementById("nj-modal").classList.remove("open");
document.getElementById("nj-modal").onclick = (e) => { if (e.target.id === "nj-modal") e.currentTarget.classList.remove("open"); };

document.getElementById("sb-new").onclick = async () => {
  const content = prompt("New sprint name (e.g. 2026-W24):");
  if (!content || !content.trim()) return;
  const slug = "sprint-" + content.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
  // chain to the latest existing sprint (society) if there is one
  const pred = STATE.sprints.length ? STATE.sprints[STATE.sprints.length - 1].slug : null;
  await api("/sprints", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ slug, content: content.trim(), predecessor: pred }),
  });
  load();
};

load();
