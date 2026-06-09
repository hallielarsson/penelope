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
function renderSprintBar() {
  const wrap = document.getElementById("sb-sprints");
  if (!wrap) return;
  wrap.innerHTML = "";
  STATE.sprints.forEach(s => {
    const b = document.createElement("button");
    b.className = "sb-sprint" + (s.is_current ? " current" : "")
      + (LENS.mode === "sprint" && LENS.sprint === s.slug ? " active" : "");
    // chip shows the SHORT NAME only (strip "Sprint: " and the "— …" gloss); the full
    // content lives in the tooltip. 14 full-sentence chips made a 405px wall (Hallie:
    // "sprint selector is clogged"). r36.
    b.title = s.content || s.slug;
    b.innerHTML = escapeHtml(sprintShortName(s.content || s.slug))
      + (s.grieving > 0 ? `<span class="grieve" title="grieving · requires reflow">🕯</span>` : "");
    b.onclick = () => { LENS = { mode: "sprint", sprint: s.slug }; setLensButtons(); load(); };
    // double-click to make current (the active lure)
    b.ondblclick = async (e) => {
      e.stopPropagation();
      await api(`/sprints/${s.slug}/current`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
      load();
    };
    wrap.appendChild(b);
  });
}

function setLensButtons() {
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
function bandsBySociety() {
  const all = STATE.sprints || [];
  const sprints = all.filter(s => (s.kind || "sprint") === "sprint");
  const versions = all.filter(s => s.kind === "version");
  const vIdx = Object.fromEntries(all.map((s, i) => [s.slug, i]));

  // SPRINT SOCIETY ordered by its OWN arrow-of-time (the `prehends` chain), not by
  // API/created order — newest (deepest in the chain) at the top so the future sits
  // above and the current sprint anchors the live stack. Sprint-members ONLY: the
  // `prehends` succession is the time-society's own relation; a version's edge must
  // not contaminate the time-depth (panel: process-thinker's guard). The version
  // society keeps its OWN ordering below — two axes, never mixed.
  const sBySlug = Object.fromEntries(sprints.map(s => [s.slug, s]));
  const predecessorOf = {};
  (STATE.prehensions || []).forEach(e => {
    if (e.predicate === "prehends" && sBySlug[e.subject] && sBySlug[e.object])
      predecessorOf[e.subject] = e.object;   // subject is NEWER, prehends the older
  });
  const depth = {};
  const depthOf = (slug, seen = new Set()) => {
    if (slug in depth) return depth[slug];
    if (seen.has(slug)) return 0;            // cycle guard
    seen.add(slug);
    const pred = predecessorOf[slug];
    depth[slug] = pred ? depthOf(pred, seen) + 1 : 0;
    return depth[slug];
  };
  sprints.forEach(s => depthOf(s.slug));
  const sIdx = Object.fromEntries(all.map((s, i) => [s.slug, i]));
  sprints.sort((a, b) =>
    (depth[b.slug] - depth[a.slug]) || (sIdx[b.slug] - sIdx[a.slug]));

  // VERSIONS: in-flight (volatile/fluid) above, shipped (salt) sinks to the bottom as past.
  versions.sort((a, b) =>
    (PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase]) || (vIdx[b.slug] - vIdx[a.slug]));
  return { sprints, versions };
}

function societyHeader(title, sub) {
  const h = document.createElement("div");
  h.className = "sv-society-head";
  h.innerHTML = `<span class="sv-society-title">${escapeHtml(title)}</span>`
    + `<span class="sv-society-sub">${escapeHtml(sub)}</span>`;
  return h;
}

// The PLANNING-TOPOLOGY header (the projection layer): the receding sublimes NJ/CT at the
// TOP of the sprint view — the green lights that LURE the cuts below. This is where you AIM
// the projection: precipitate a sprint from CT (pull a cut from the near-haze, born lured).
// dates/deps render on their bands below. Everything here is a projection, read live.
function renderTopologyHeader(root, topo) {
  const near = (topo.sublimes || []).find(s => s.slug === "sublime-ct-near-future");
  const far  = (topo.sublimes || []).find(s => s.slug === "sublime-nj-all-future");
  if (!near && !far) return;   // topology not laid yet — nothing to head
  const wrap = document.createElement("div");
  wrap.className = "sv-topology";
  wrap.innerHTML = `<div class="sv-topo-head">⌖ the receding horizons`
    + `<span class="sv-topo-sub">sublimes that LURE the cuts below — aim the projection here</span></div>`;
  const lights = document.createElement("div");
  lights.className = "sv-sublimes";
  const sublimeCard = (s, label, hint, canPrecip) => {
    if (!s) return null;
    const n = (topo.precipitated || []).filter(p => p.sublime === s.slug).length;
    const el = document.createElement("div");
    el.className = "sv-sublime";
    el.innerHTML = `<span class="sv-sublime-name">${label}</span>`
      + `<span class="sv-sublime-hint">${hint}</span>`
      + `<span class="sv-sublime-count" title="sprints precipitated from here">${n} precipitated</span>`;
    if (canPrecip) {
      const b = document.createElement("button");
      b.className = "sv-precip-btn";
      b.textContent = "✛ precipitate a sprint";
      b.title = "pull a concrete cut out of this near-haze — a sprint born already-lured";
      b.onclick = async (e) => {
        e.stopPropagation();
        const content = prompt("Precipitate a sprint from CT — what's the cut? (its name/aim)");
        if (!content || !content.trim()) return;
        const slug = "sprint-" + content.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
        await api("/sprints/precipitate", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ slug, content: content.trim(), from_sublime: s.slug }),
        });
        load();
      };
      el.appendChild(b);
    }
    return el;
  };
  const ctCard = sublimeCard(near, "🌫 Connecticut", "Near Future — cuts coalesce here", true);
  const njCard = sublimeCard(far, "🌙 New Jersey", "All Future — the far horizon", false);
  if (ctCard) lights.appendChild(ctCard);
  if (njCard) lights.appendChild(njCard);
  wrap.appendChild(lights);
  root.appendChild(wrap);
}

// THE STAND UP VIEW (story-standup-*): the Trello-legible board, worked backward from a
// stand-up. Four columns — Done / Blocked / Doing / Next — each a COMPUTED READING of edges
// for the current cut (the sprint the stand-up is about). Cards are the SAME good aimCards.
// The beat frequency: a Scrum board on the surface, prehension underneath; no column is a
// bucket you drop a status-lie into — each falls out of sign-off/depends/owes/assign edges.
const STANDUP_COLS = [
  { key: "done",    label: "Done",    hint: "signed off since last", dot: "done" },
  { key: "blocked", label: "Blocked", hint: "waiting on a dep or a sign-off", dot: "blocked" },
  { key: "doing",   label: "Doing",   hint: "assigned, in flight", dot: "doing" },
  { key: "next",    label: "Next",    hint: "do-able, not started", dot: "next" },
];
// render one card into a stand-up column (shared aimCard + the blocked-reason tag)
function standupCardEl(card, colKey) {
  STATE.assignees[card.slug] = card.assignees || STATE.assignees[card.slug] || [];
  const el = aimCard(card);
  if (colKey === "blocked" && card.blocked_by) {
    const tag = document.createElement("div");
    tag.className = "su-block-why";
    tag.textContent = card.blocked_by === "dependency" ? "⇲ waiting on a dependency" : "✋ awaiting sign-off";
    el.insertBefore(tag, el.firstChild);
  }
  // DRAGGABLE (story-standup-drag-is-reprehension, Hallie's drop-into-a-slot): dragging
  // carries the slug + which column it came from. The card NEVER leaves its column on drop —
  // the target opens a pending SLOT instead (so the drag never lies about being done).
  el.setAttribute("draggable", "true");
  el.addEventListener("dragstart", (ev) => {
    ev.stopPropagation();
    ev.dataTransfer.setData("text/plain", JSON.stringify({ slug: card.slug, from: colKey }));
    ev.dataTransfer.effectAllowed = "move";
    el.classList.add("su-dragging");
  });
  el.addEventListener("dragend", () => el.classList.remove("su-dragging"));
  return el;
}
// render the 4-column strip from a {done,blocked,doing,next} card-map (flat or one lane)
function standupColumns(colMap, { compact = false } = {}) {
  const cols = document.createElement("div");
  cols.className = "su-cols" + (compact ? " su-cols-compact" : "");
  STANDUP_COLS.forEach(c => {
    const list = (colMap && colMap[c.key]) || [];
    const col = document.createElement("div");
    col.className = `su-col su-col-${c.key}`;
    col.innerHTML = `<div class="su-col-head"><span class="su-dot su-dot-${c.dot}"></span>`
      + `${c.label}<span class="su-col-count">${list.length}</span>`
      + (compact ? "" : `<span class="su-col-hint">${c.hint}</span>`);
    const cards = document.createElement("div");
    cards.className = "su-col-cards";
    if (!list.length) {
      const e = document.createElement("div"); e.className = "su-empty"; e.textContent = "—";
      cards.appendChild(e);
    } else {
      list.forEach(card => cards.appendChild(standupCardEl(card, c.key)));
    }
    col.appendChild(cards);
    // DROP TARGET: a card dropped here opens a pending BECOMING-SLOT (fill the act → commit,
    // or cancel → snaps back). The card stays in its source column until commit lands the
    // real edge; the slot is the in-between made VISIBLE, never a faked status.
    col.addEventListener("dragover", (ev) => { ev.preventDefault(); col.classList.add("su-drop-over"); });
    col.addEventListener("dragleave", (ev) => { if (!col.contains(ev.relatedTarget)) col.classList.remove("su-drop-over"); });
    col.addEventListener("drop", (ev) => {
      ev.preventDefault(); col.classList.remove("su-drop-over");
      let payload; try { payload = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
      if (!payload || !payload.slug) return;
      if (payload.from === c.key) return;          // dropped back where it was — no act
      openBecomingSlot(cards, payload.slug, c.key);
    });
    cols.appendChild(col);
  });
  return cols;
}

// THE BECOMING SLOT (Hallie's drop-into-a-slot): a card dragged to a column opens a pending
// slot AT THE TOP of that column. You FILL the act the column means, then Commit (lands the
// real edge, re-read moves the card for real) or Cancel (the slot perishes, nothing moved).
// The card never lied about being in the new column — the slot holds it in superposition.
function openBecomingSlot(colCardsEl, slug, colKey) {
  colCardsEl.querySelectorAll(".su-slot").forEach(s => s.remove());   // one slot per column
  const story = STATE.props[slug];
  const name = story ? (story.content || slug) : slug;
  const slot = document.createElement("div");
  slot.className = `su-slot su-slot-${colKey}`;
  const titleLine = `<div class="su-slot-card">${escapeHtml(name.slice(0, 70))}</div>`;
  let fields = "", verb = "";
  if (colKey === "doing") {
    verb = "assign";
    fields = `<input class="su-slot-who" type="text" placeholder="assign to (name)…">`;
  } else if (colKey === "next") {
    verb = "send to Next";
    fields = `<div class="su-slot-note">unassign — drop this story back to the open pool</div>`;
  } else if (colKey === "done") {
    verb = "sign off";
    fields = `<input class="su-slot-felt" type="text" placeholder="what you felt (Done = a sign-off, needs your read)…">`;
  } else if (colKey === "blocked") {
    verb = "mark blocked";
    fields = `<select class="su-slot-dep"><option value="">— what blocks it? pick a story —</option>`
      + standupOtherStories(slug).map(o => `<option value="${o.slug}">${escapeHtml((o.content||o.slug).slice(0,50))}</option>`).join("")
      + `</select>`;
  }
  slot.innerHTML = titleLine + `<div class="su-slot-fields">${fields}</div>`
    + `<div class="su-slot-acts"><button class="su-commit">✓ commit</button>`
    + `<button class="su-cancel">cancel</button></div>`;
  colCardsEl.insertBefore(slot, colCardsEl.firstChild);
  const cancel = () => slot.remove();
  slot.querySelector(".su-cancel").onclick = (e) => { e.stopPropagation(); cancel(); };
  const felt = slot.querySelector(".su-slot-felt");
  const who = slot.querySelector(".su-slot-who");
  if (felt) felt.focus(); if (who) who.focus();
  slot.querySelector(".su-commit").onclick = async (e) => {
    e.stopPropagation();
    try {
      if (colKey === "doing") {
        const person = (who.value || "").trim();
        if (!person) { who.focus(); return; }
        await api(`/stories/${slug}/assign`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ person }) });
      } else if (colKey === "next") {
        // unassign every current holder (the open-pool move)
        const holders = (STATE.assignees[slug] || []).map(a => a.replace(/^frame-/, ""));
        for (const p of holders.length ? holders : [null]) {
          if (!p) break;
          await api(`/stories/${slug}/unassign`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ person: p }) });
        }
      } else if (colKey === "done") {
        const f = (felt.value || "").trim();
        if (!f) { felt.focus(); return; }                 // Done needs your read — no silent done
        await api(`/stories/${slug}/sign-off`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ by: "hallie", verdict: "hit", felt: f }) });
      } else if (colKey === "blocked") {
        const dep = slot.querySelector(".su-slot-dep").value;
        if (!dep) { slot.querySelector(".su-slot-dep").focus(); return; }
        await api(`/stories/depend`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dependent: slug, dependency: dep }) });
      }
      load();   // re-read: the committed edge moves the card for real
    } catch (err) { console.error("commit failed", err); }
  };
}
// other stories on the board (for the Blocked slot's "what blocks it?" picker)
function standupOtherStories(exclude) {
  const cols = (STATE.board && STATE.board.columns) || {};
  const all = [...(cols.in_progress||[]), ...(cols.up_next||[]), ...(cols.backlog||[])];
  return all.filter(c => c.slug !== exclude).slice(0, 60);
}

// the stand-up's grouping (story-standup-grouped-by-person): "flat" = one 4-column board;
// "person" = a swimlane PER PERSON (whose turn to speak — the round-robin's spatial home),
// each lane its own 4 columns over only that person's cards, 'unclaimed' (no holder) last.
let STANDUP_BY = "flat";
async function renderStandup() {
  const root = document.getElementById("standupview");
  if (!root) return;
  root.innerHTML = "<div class='sv-loading'>reading the stand-up…</div>";
  const data = await api("/standup").catch(() => ({ cut: null, columns: { done: [], blocked: [], doing: [], next: [] }, lanes: [] }));
  root.innerHTML = "";
  // the header names the CUT the stand-up runs on (story-standup-runs-on-the-cut) + the toggle
  const cutName = data.cut ? (STATE.props[data.cut]?.content || data.cut) : null;
  const head = document.createElement("div");
  head.className = "su-head";
  head.innerHTML = cutName
    ? `<span class="su-title">🧍 Stand Up</span><span class="su-cut">on “${escapeHtml(sprintShortName(cutName))}”`
      + (data.fallback ? ` <span class="su-nocut">(no current set — showing the most-aimed cut)</span>` : "")
      + `</span>`
    : `<span class="su-title">🧍 Stand Up</span><span class="su-cut su-nocut">no cut to stand up on — precipitate one from CT (Sprints), then aim stories into it</span>`;
  // group-by toggle (flat board ⇄ a lane per person, the round-robin)
  const toggle = document.createElement("div");
  toggle.className = "su-groupby";
  toggle.innerHTML =
    `<button class="su-gb ${STANDUP_BY==='flat'?'active':''}" data-by="flat">▦ Board</button>`
    + `<button class="su-gb ${STANDUP_BY==='person'?'active':''}" data-by="person">🧍 By person</button>`;
  toggle.querySelectorAll(".su-gb").forEach(b => b.onclick = () => { STANDUP_BY = b.dataset.by; renderStandup(); });
  head.appendChild(toggle);
  root.appendChild(head);

  if (STANDUP_BY === "person" && (data.lanes || []).length) {
    // a swimlane per person; each lane its own 4-column strip over that person's cards
    data.lanes.forEach(lane => {
      const n = lane.done.length + lane.blocked.length + lane.doing.length + lane.next.length;
      const laneEl = document.createElement("div");
      laneEl.className = "su-lane" + (lane.who === "unclaimed" ? " su-lane-unclaimed" : "");
      const who = lane.who === "unclaimed" ? "◌ unclaimed" : "◗ " + lane.who.replace(/^frame-/, "");
      laneEl.innerHTML = `<div class="su-lane-head">${escapeHtml(who)}<span class="su-lane-count">${n}</span></div>`;
      laneEl.appendChild(standupColumns(lane, { compact: true }));
      root.appendChild(laneEl);
    });
  } else {
    root.appendChild(standupColumns(data.columns));
  }
}

async function renderSprintView() {
  const root = document.getElementById("sprintview");
  if (!root) return;
  root.innerHTML = "<div class='sv-loading'>reading the society…</div>";

  const { sprints, versions } = bandsBySociety();
  const bands = [...sprints, ...versions];
  // fetch each band's planned stories (small N; the societies are short) + the topology
  const [planned, topo] = await Promise.all([
    Promise.all(bands.map(s =>
      api(`/view/sprint/${s.slug}`).then(v => v.stories || []).catch(() => []))),
    api("/topology").catch(() => ({ sublimes: [], precipitated: [], dates: [], deps: [] })),
  ]);
  // index dates by sprint so each band can show its by-when (a projected prehension)
  const datesBySprint = {};
  (topo.dates || []).forEach(d => (datesBySprint[d.sprint] = datesBySprint[d.sprint] || []).push(d));

  root.innerHTML = "";
  renderTopologyHeader(root, topo);   // the receding sublimes + precipitate control, up top
  const curIdx = bands.findIndex(s => s.is_current);
  const firstVersionIdx = sprints.length;   // where the version-society begins

  bands.forEach((sprint, i) => {
    // society section headers — make the two axes legible (sprint!=version)
    if (i === 0) root.appendChild(societyHeader("⏱ Sprints", "the time axis — calendar windows we stand in"));
    if (i === firstVersionIdx) root.appendChild(societyHeader("✦ Versions", "the perfection axis — each project's ladder toward its horizon"));

    const stories = planned[i];
    const kind = sprint.kind || "sprint";
    // a SHIPPED version (salt) is past — the perished rung the ladder is built from
    const isShipped = kind === "version" && sprint.phase === "salt";
    const isPast = isShipped || (kind === "sprint" && curIdx >= 0 && i > curIdx);
    const band = document.createElement("section");
    band.className = "sv-band"
      + (sprint.is_current ? " current" : "")
      + (` society-${kind}`)
      + (isShipped ? " shipped" : "")
      + (isPast ? " past" : "");

    // band header — the sprint as a lure, with its grieving candle if reflow is owed, and
    // its PREDICTED DATES (date --predicts--> sprint, the by-when — a projection, not the
    // sprint's shape). Sprint-society bands also carry a predict-date control.
    const myDates = datesBySprint[sprint.slug] || [];
    const head = document.createElement("div");
    head.className = "sv-head";
    head.innerHTML = `<span class="sv-name">${escapeHtml(sprint.content || sprint.slug)}</span>`
      + (sprint.is_current ? `<span class="sv-tag now">▸ standing here now</span>` : "")
      + (isShipped ? `<span class="sv-tag shipped-tag">✓ shipped</span>` : "")
      + (sprint.grieving > 0 ? `<span class="grieve" title="grieving · requires reflow">🕯 reflow owed</span>` : "")
      + myDates.map(d => `<span class="sv-date" title="a predicted date (projection) — re-predict if it slips">📅 ${escapeHtml(d.when || d.date)}</span>`).join("")
      + `<span class="sv-count">${stories.length}</span>`;
    // a predict-date control on real sprint bands (time lives in a Date, not the shape)
    if (kind === "sprint" && !isShipped) {
      const pd = document.createElement("button");
      pd.className = "sv-predict-btn";
      pd.textContent = "📅 by…";
      pd.title = "give this sprint a by-when — a Date that predicts it (a projection, not its shape)";
      pd.onclick = async (e) => {
        e.stopPropagation();
        const when = prompt("By when? (e.g. 2026-W27, end of June) — a projected date, revisable");
        if (!when || !when.trim()) return;
        await api("/sprints/predict-date", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ sprint: sprint.slug, when: when.trim() }),
        });
        load();
      };
      head.appendChild(pd);
      // aim a story INTO this cut (story-precipitated-sprint-is-fillable): the reverse of the
      // card's move-menu — from the band, pull an unaimed story in. A fresh precipitated cut
      // (born empty from CT) gets filled here. plan_story = sprint --plans--> story.
      const aim = document.createElement("button");
      aim.className = "sv-aim-btn";
      aim.textContent = "✛ aim a story here";
      aim.title = "pull an unaimed story into this cut — the sprint lures it (plan)";
      aim.onclick = (e) => { e.stopPropagation(); openAimMenu(head, sprint.slug); };
      head.appendChild(aim);
    }
    // double-click the band header to make it the current lure (parity with the bar)
    head.ondblclick = async () => {
      await api(`/sprints/${sprint.slug}/current`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
      load();
    };
    band.appendChild(head);

    // bulkhead body: sub-group this sprint's stories by their rerack VERDICT
    const buckets = { doable: [], concrescing: [], blocked: [], open: [] };
    stories.forEach(st => {
      // carry assignees so the card factory shows seats
      STATE.assignees[st.slug] = st.assignees || STATE.assignees[st.slug] || [];
      const s = stateOf(st.slug);
      if (s.kind === "doable") buckets.doable.push(st);
      else if (s.kind === "blocked") buckets.blocked.push({ ...st, _waiting: s.waiting });
      else buckets.open.push(st);
    });

    const body = document.createElement("div");
    body.className = "sv-body";
    if (!stories.length) {
      body.innerHTML = isShipped
        ? `<div class="sv-empty">shipped — its stories perished into it</div>`
        : `<div class="sv-empty">this ${kind} lures toward nothing yet — aim a story at it</div>`;
    } else {
      const sub = (key, label, list, extra) => {
        if (!list.length) return;
        const g = document.createElement("div");
        g.className = `sv-sub sv-sub-${key}`;
        g.innerHTML = `<div class="sv-sub-head"><span class="dot dot-${key}"></span>${label}<span class="sv-sub-count">${list.length}</span></div>`;
        const cards = document.createElement("div");
        cards.className = "sv-cards";
        list.forEach(st => cards.appendChild(cardEl(st, extra ? extra(st) : "")));
        g.appendChild(cards);
        body.appendChild(g);
      };
      sub("doable", "Do-able now", buckets.doable);
      sub("blocked", "Concrescing · blocked", buckets.blocked,
        st => st._waiting && st._waiting.length
          ? `<span class="dissolved">waiting on ${escapeHtml(humanizeGrounds(st._waiting).join(", ") || "grounds")}</span>` : "");
      sub("open", "Not yet aimed / open", buckets.open);
    }
    band.appendChild(body);
    root.appendChild(band);

    // ── the NOW-line: right after the current band, drop the horizon between
    // future (above) and past (below). If nothing has perished into the past
    // yet, render an empty past-region so CURRENT pivots to the visual middle
    // instead of sinking to the floor (story-sprint-view-seats-current-at).
    if (sprint.is_current) {
      // only sprint-society members count as past time-windows below the now-line
      const pastBands = sprints.slice(i + 1);
      const line = document.createElement("div");
      line.className = "sv-nowline";
      line.innerHTML = `<span class="sv-nowline-label">▾ the present · below is the past ▾</span>`;
      root.appendChild(line);
      if (!pastBands.length) {
        const empty = document.createElement("div");
        empty.className = "sv-pastvoid";
        empty.innerHTML = `<span>no sprint has perished yet — the past is empty.<br>`
          + `as sprints salt and drop off, they'll settle here, beneath now.</span>`;
        root.appendChild(empty);
      }
    }
  });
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

function renderAimBoard() {
  const board = document.getElementById("aimboard");
  board.innerHTML = "";
  const data = STATE.board || { columns: { backlog: [], up_next: [], in_progress: [] } };

  AIM_COLS.forEach(col => {
    const cards = data.columns[col.key] || [];
    const el = document.createElement("div");
    el.className = "aimcol";
    el.dataset.col = col.key;
    el.innerHTML = `<h2>${col.label}<span class="count">${cards.length}</span>`
      + `<button class="why" title="why?">?</button></h2>`
      + `<div class="col-gloss">${escapeHtml(col.gloss)} <em>${escapeHtml(col.why)}</em></div>`;
    const cardsWrap = document.createElement("div");
    cardsWrap.className = "cards";
    cards.forEach(c => cardsWrap.appendChild(aimCard(c)));
    el.appendChild(cardsWrap);

    // the on-demand tell: click ? to reveal the process translation
    el.querySelector(".why").onclick = (e) => { e.stopPropagation(); el.classList.toggle("show-why"); };

    // drag target: dropping re-aims (a real re-plan)
    el.ondragover = (e) => { e.preventDefault(); el.classList.add("dragover"); };
    el.ondragleave = () => el.classList.remove("dragover");
    el.ondrop = async (e) => {
      e.preventDefault(); el.classList.remove("dragover");
      const slug = e.dataTransfer.getData("text/plain");
      if (!slug) return;
      await api(`/stories/${slug}/aim`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: col.key }),
      }).catch(err => alert("Can't aim there: " + err.message));
      load();
    };
    board.appendChild(el);
  });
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

// AIM-INTO-CUT menu (story-precipitated-sprint-is-fillable): from a sprint band, pick an
// UNAIMED story to pull in — sprint --plans--> story. The reverse of openMoveMenu (there a
// card picks a sprint; here a cut picks a story). Lists the backlog (unaimed) first so a
// fresh precipitated cut fills from the open pool. Reuses the move-menu shape + dismiss.
async function openAimMenu(anchorEl, sprintSlug) {
  document.querySelectorAll(".move-menu").forEach(m => m.remove());
  const board = STATE.board && STATE.board.columns;
  // unaimed stories = the backlog (planned by no sprint yet); fall back to up_next if thin
  const pool = [ ...((board && board.backlog) || []), ...((board && board.up_next) || []) ];
  const menu = document.createElement("div");
  menu.className = "move-menu";
  menu.setAttribute("role", "menu");
  menu.innerHTML = `<div class="mm-head">Aim a story into “${escapeHtml(sprintShortName(sprintSlug))}”</div>`;
  if (!pool.length) {
    menu.innerHTML += `<div class="mm-empty">no unaimed stories — the backlog is empty</div>`;
  }
  pool.slice(0, 60).forEach(c => {
    const item = document.createElement("button");
    item.className = "mm-item";
    item.setAttribute("role", "menuitem");
    item.innerHTML = escapeHtml((c.content || c.slug).slice(0, 70));
    item.onclick = async (ev) => {
      ev.stopPropagation();
      await api(`/sprints/${sprintSlug}/plan`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ story_slug: c.slug }),
      });
      menu.remove();
      load();
    };
    menu.appendChild(item);
  });
  anchorEl.appendChild(menu);
  const onAway = (ev) => { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener("mousedown", onAway); } };
  setTimeout(() => document.addEventListener("mousedown", onAway), 0);
  menu.addEventListener("keydown", (ev) => { if (ev.key === "Escape") menu.remove(); });
  const first = menu.querySelector(".mm-item");
  if (first) first.focus();
}

// a small, keyboard-operable menu of sprints; picking one POSTs /sprints/{t}/plan.
function openMoveMenu(cardEl, slug) {
  document.querySelectorAll(".move-menu").forEach(m => m.remove());   // one at a time
  const planning = new Set(sprintsPlanning(slug));
  const sprints = (STATE.sprints || []).filter(s => s.kind === "sprint" || s.kind === "version" || s.is_current || true);
  const menu = document.createElement("div");
  menu.className = "move-menu";
  menu.setAttribute("role", "menu");
  menu.innerHTML = `<div class="mm-head">Move “${escapeHtml((slug || "").slice(0, 28))}” into a sprint</div>`;
  (STATE.sprints || []).forEach(s => {
    const here = planning.has(s.slug);
    const item = document.createElement("button");
    item.className = "mm-item" + (here ? " mm-here" : "");
    item.setAttribute("role", "menuitem");
    item.dataset.target = s.slug;
    item.innerHTML = `${here ? "✓ " : ""}${escapeHtml(s.content || s.slug)}`
      + (s.is_current ? ` <span class="mm-cur">current</span>` : "");
    item.onclick = async (ev) => {
      ev.stopPropagation();
      if (here) { menu.remove(); return; }                  // already planned here — no-op
      await api(`/sprints/${s.slug}/plan`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ story_slug: slug }),
      });
      menu.remove();
      load();
    };
    menu.appendChild(item);
  });
  // position near the card; dismiss on outside-click or Escape
  cardEl.appendChild(menu);
  const onAway = (ev) => { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener("mousedown", onAway); } };
  setTimeout(() => document.addEventListener("mousedown", onAway), 0);
  menu.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { menu.remove(); } });
  const first = menu.querySelector(".mm-item");
  if (first) first.focus();
}

// the DEPENDS-ON picker (the 3rd topology door): pick another story this one leans on.
// `dependent --depends-on--> dependency` — a change in the dependency re-racks the dependent.
// Cross-sprint by nature (the dep is between stories, not their sprints). Reuses the
// move-menu shape; lists the OTHER stories on the board; ✓ marks ones already depended on.
async function openDependsMenu(cardEl, slug) {
  document.querySelectorAll(".move-menu").forEach(m => m.remove());   // one at a time
  // gather the other stories from the board columns (the pickable grounds)
  const cols = (STATE.board && STATE.board.columns) || {};
  const others = [];
  ["in_progress", "up_next", "backlog"].forEach(k => (cols[k] || []).forEach(c => {
    if (c.slug !== slug) others.push(c);
  }));
  // current deps for this story (✓ the ones already laid)
  const topo = await api("/topology").catch(() => ({ deps: [] }));
  const already = new Set((topo.deps || []).filter(d => d.dependent === slug).map(d => d.dependency));
  const menu = document.createElement("div");
  menu.className = "move-menu";
  menu.setAttribute("role", "menu");
  menu.innerHTML = `<div class="mm-head">“${escapeHtml((slug || "").slice(0, 24))}” depends on…</div>`;
  if (!others.length) {
    menu.innerHTML += `<div class="mm-empty">no other stories to depend on</div>`;
  }
  others.forEach(c => {
    const here = already.has(c.slug);
    const item = document.createElement("button");
    item.className = "mm-item" + (here ? " mm-here" : "");
    item.setAttribute("role", "menuitem");
    item.innerHTML = `${here ? "✓ " : ""}${escapeHtml(c.content || c.slug)}`;
    item.onclick = async (ev) => {
      ev.stopPropagation();
      if (here) {                                   // toggle off — drop the dep
        await api("/stories/undepend", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ dependent: slug, dependency: c.slug }),
        });
      } else {
        await api("/stories/depend", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ dependent: slug, dependency: c.slug }),
        });
      }
      menu.remove();
      load();
    };
    menu.appendChild(item);
  });
  cardEl.appendChild(menu);
  const onAway = (ev) => { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener("mousedown", onAway); } };
  setTimeout(() => document.addEventListener("mousedown", onAway), 0);
  menu.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { menu.remove(); } });
  const first = menu.querySelector(".mm-item");
  if (first) first.focus();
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

function renderField() {
  const svg = d3.select("#field");
  // WIDTH-BOUNDED to the viewport (Hallie's legible=testable: the field renders fine,
  // it was just 2.8× wider than the screen — a width problem mis-read as a render bug).
  // Bind W to the actual container width BEFORE resizing; the layout wraps and the
  // page scrolls VERTICALLY. Now both human and AI can see/verify it.
  const W = Math.max(640, (svg.node().parentElement?.clientWidth || svg.node().clientWidth || 1000) - 24);
  svg.selectAll("*").remove();
  const H = 520;                                   // grown later to fit content height
  svg.attr("width", W).attr("height", H).attr("viewBox", null);

  const bucketOf = {};
  const r = STATE.rerack || {};
  (r.do_able_now || []).forEach(s => bucketOf[s.slug] = "doable");
  (r.concrescing || []).forEach(s => bucketOf[s.slug] = "concresce");
  (r.invalidated || []).forEach(s => bucketOf[s.slug] = "invalid");

  // the cascade: event-horizon (the one bound) renders as the wide bar; sublimes
  // (mid-level green lights) render as green stars; both are ∞-mass lures.
  const isHorizon = p => p.kind === "event-horizon";
  const isLure = p => p.kind === "event-horizon" || p.kind === "sublime";

  // FUZZ (r31, Hallie): a projection renders at a FIDELITY that = how actual it is.
  // Crisp = salted + grounded (near-actual). Fuzzy = volatile + ungrounded (far,
  // speculative, lightly held — the apophatic haze rendered honestly). Computed
  // ONLY from what the graph already holds: phase (inertia) + grounding density +
  // whether its ground has dissolved (invalidated). fuzz ∈ [0,1]; 0 = sharp.
  const PHASE_FUZZ = { salt: 0, locked: 0, fluid: 0.4, volatile: 0.75 };
  function fuzzOf(p) {
    if (isLure(p)) return 0;                 // green lights stay iconic-crisp (they recede in POSITION, not focus)
    let f = PHASE_FUZZ[p.phase] ?? 0.6;
    const density = p.prehension_density ?? 0;
    f += density >= 3 ? 0 : (3 - density) * 0.08;   // ungrounded → fuzzier (max +0.24)
    if (bucketOf[p.slug] === "invalid") f += 0.15;  // leaning on dissolved ground → less real
    return Math.max(0, Math.min(1, f));
  }

  // DECLUTTER the ribbon (r37): the field was 8983px tall (7.7:1) because all 24 sprints
  // — most of them SALTED past sprints with no live work — each claimed a stratum. A
  // salted sprint that plans nothing live is perished history; drop it from the live
  // field (same precedent as list_sprints dropping salt from the bar). The seriality
  // arrow stays intact among the sprints that remain.
  const sprintPlansLive = new Set();
  (STATE.prehensions || []).forEach(e => {
    if (e.predicate === "plans") {
      const child = STATE.props[e.object];
      if (child && child.phase !== "salt") sprintPlansLive.add(e.subject);
    }
  });
  const dropSprint = p => p.kind === "sprint" && p.phase === "salt" && !sprintPlansLive.has(p.slug);
  // FIELD FILTER (rem-graph-view-is-fine-ok). The filter DECISION is strangled out into
  // web/src/field-filter.ts as typed predicate logic (window.PenelopeFieldFilter): two
  // orthogonal axes reasoning over the inertia/actuality of each node —
  //   · showPast      — hide shipped/perished (salt) work-nodes for a live birds-eye.
  //   · structureOnly — collapse the volatile haze to the live SKELETON (sprints/
  //                     versions/lures/grounded work), the detail one toggle back.
  // Lures (∞ mass) always stay. The seam is called per node with {phase,kind,fuzz};
  // if it isn't wired (old path), we fall back to the inline past-salt predicate so the
  // field still renders — the structure axis is simply unavailable until the seam loads.
  const isPastSalt = p => p.phase === "salt" && !isLure(p)
    && (p.kind === "user-story" || p.kind === "version" || p.kind === "proposition" || p.kind === "artifact");
  const FF = window.PenelopeFieldFilter;
  const filtered = p => FF
    ? FF.survives({ phase: p.phase, kind: p.kind, fuzz: fuzzOf(p), resolved_into: p.resolved_into ?? null }, FIELD_FILTER)
    : (FIELD_FILTER.showPast || !isPastSalt(p));   // graceful fallback if the seam is absent

  const nodes = Object.values(STATE.props).filter(p => !dropSprint(p) && filtered(p)).map(p => ({
    slug: p.slug, content: p.content, phase: p.phase, kind: p.kind,
    mass: isLure(p) ? Infinity : (p.prehension_density ?? 0) + 1,   // lures = ∞ mass
    horizon: isHorizon(p),
    bucket: bucketOf[p.slug],
    fuzz: fuzzOf(p),
    // sizing per kind: horizon = wide banner; sublime green-stars are wider (the star
    // eats width + they read as one short phrase) and sized for their flex layout;
    // everything else = standard card, height grows to fit its text.
    w: isHorizon(p) ? 300 : p.kind === "sublime" ? sublimeFitWidth(p.content || p.slug) : CARD_W,
    h: isHorizon(p) ? 40
       : p.kind === "sublime" ? sublimeFitHeight(p.content || p.slug)
       : cardFitHeight(p.content || p.slug, p.kind),
  }));
  const byslug = Object.fromEntries(nodes.map(n => [n.slug, n]));
  // edges via the ONE shared renderer (EDGE.flip). RESOLVE endpoints to node objects
  // (no force sim to do it for us — without this the lines have no coords = no arrows).
  const links = (STATE.prehensions || [])
    .filter(e => byslug[e.subject] && byslug[e.object])
    .map(e => EDGE.flip(e))
    .map(l => ({ source: byslug[l.source], target: byslug[l.target], predicate: l.predicate }));

  // SPRINT-STRATIFIED layout (Hallie r30): the field's vertical axis IS the sprint
  // society in time AND the lure-cascade depth, unified. Top→bottom:
  //   ✦ Event Horizon · sublimes  (the green lights all strata lure toward)
  //   ─ latest sprint → its versions → stories → features  (a stratum)
  //   ─ … earlier sprints, each its own stratum …
  //   ◇ hamartia / remainders  (past actual events — the origins everything grounds on)
  // Within a stratum, a node's depth = its PREHENSION HOP-DISTANCE from the sprint
  // (so versions/stories/features fall out of the edges, not a hardcoded ladder —
  // handling Hallie's cases: multi-version sprints, version-less stories, etc).
  sprintStratifiedLayout(nodes, STATE.prehensions || [], byslug, W, STATE.sprints || []);
  const H2 = Math.max(H, Math.max(...nodes.map(n => n.y + n.h / 2)) + 60);  // grow down, scroll
  svg.attr("width", W).attr("height", H2);

  // ACCESSIBLE NAV (story-add-accessible-navigation): the field is a tree of lures.
  // role/aria-label/tabindex make it navigable by a screen reader AND by a non-visual
  // agent (DOM-queryable: [role=treeitem][data-slug] with a full aria-label). Also the
  // honest fix for "the harness can't reliably click the svg" — you query, don't click.
  svg.attr("role", "tree")
     .attr("aria-label", `Gravity field — ${nodes.length} nodes, the dependency graph of lures (read top=future to bottom=past)`)
     .attr("tabindex", "0");

  // field filter toggle — hide/show shipped past (rem-graph-view-is-fine-ok). A floating
  // control so a newcomer gets the live birds-eye, history one click away.
  let fc = document.getElementById("field-filter");
  if (!fc) {
    fc = document.createElement("button");
    fc.id = "field-filter";
    fc.onclick = () => { FIELD_FILTER.showPast = !FIELD_FILTER.showPast; renderField(); };
    document.body.appendChild(fc);
  }
  fc.className = "field-filter" + (FIELD_FILTER.showPast ? " showing-past" : "");
  fc.textContent = FIELD_FILTER.showPast ? "✓ showing shipped past" : "◌ hiding shipped past";
  fc.title = FIELD_FILTER.showPast
    ? "click to hide perished/shipped (salt) nodes for a live birds-eye"
    : "click to reveal the shipped/perished past (the full history)";

  // STRUCTURE-ONLY toggle (the new axis): collapse the volatile haze to the live
  // skeleton. Only meaningful through the typed seam (window.PenelopeFieldFilter),
  // which owns the actuality predicate — so the button only appears when wired. Sits
  // beside the showPast toggle; the detail is one click away, never deleted.
  if (FF) {
    let sc = document.getElementById("field-structure");
    if (!sc) {
      sc = document.createElement("button");
      sc.id = "field-structure";
      sc.onclick = () => { FIELD_FILTER.structureOnly = !FIELD_FILTER.structureOnly; renderField(); };
      document.body.appendChild(sc);
    }
    sc.className = "field-filter field-structure" + (FIELD_FILTER.structureOnly ? " showing-structure" : "");
    sc.textContent = FIELD_FILTER.structureOnly ? "✦ skeleton only" : "◌ show full haze";
    sc.title = FIELD_FILTER.structureOnly
      ? "click to reveal the volatile haze (raw remainders + unpromoted stories) — the full field"
      : "click to collapse the volatile haze to the live skeleton (sprints/versions/lures/grounded work)";
  }

  EDGE.defs(svg);
  const g = svg.append("g");
  const link = EDGE.draw(g, links);

  const node = g.append("g").selectAll("foreignObject").data(nodes).join("foreignObject")
    .attr("width", d => d.w).attr("height", d => d.h)
    .style("overflow", "visible").style("cursor", "pointer")
    .attr("x", d => d.x - d.w / 2).attr("y", d => d.y - d.h / 2)
    // FUZZ → fidelity, but NOT via blur (Hallie r32: blur is a good concept that
    // DEFEATS legibility — 67% of nodes were smeared). Drop the blur. Express fuzz as
    // a slightly WIDER SHADOW-EDGE (a soft halo that grows with speculativeness) plus a
    // gentle opacity fade — text stays crisp at every level. data-fuzz keeps it testable.
    .attr("data-fuzz", d => d.fuzz.toFixed(2))
    .style("opacity", d => (1 - d.fuzz * 0.4).toFixed(2))   // gentler fade, always readable
    // the shadow-EDGE: drop-shadow blurs only the HALO, never the text — so a
    // speculative node reads soft-edged / less-settled while staying fully legible.
    // grows from 1px (crisp/actual) to ~8px (far/speculative). (Hallie r32.)
    .style("filter", d => d.fuzz > 0.05
      ? `drop-shadow(0 0 ${(1 + d.fuzz * 7).toFixed(1)}px rgba(0,0,0,${(0.15 + d.fuzz * 0.25).toFixed(2)}))`
      : null)
    .on("click", (e, d) => openDrawer(d.slug))
    // accessible, DOM-queryable node: role + slug + a full-text aria-label + keyboard focus
    .attr("role", "treeitem")
    .attr("data-slug", d => d.slug)
    .attr("data-kind", d => d.kind || "note")
    .attr("data-phase", d => d.phase)
    .attr("tabindex", "-1")
    .attr("aria-label", d =>
      `${d.kind || "note"}${d.is_current ? " (current)" : ""}: `
      + `${d.content || d.slug} — phase ${d.phase}`)
    .on("keydown", function (e, d) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDrawer(d.slug); } });

  // COMPLETE THE ARIA TREE + KEYBOARD TRAVERSAL (rem-diagnosis-claude-6-4-story).
  // A role=tree needs aria-level/posinset/setsize or it's malformed and a screen
  // reader can't convey the dependency hierarchy. The visual ROWS already ARE the
  // tree levels (top=future rows, descending=past — the lure cascade), so derive
  // level from each node's final y: group nodes into rows by y, level = row index+1
  // (top row = level 1). This is layout-agnostic (works for either layout). Then
  // wire roving-tabindex arrow traversal so the tree is keyboard-walkable, not just
  // queryable. The DOM order already follows the rows (d3 join preserves data order,
  // and nodes are laid out top-to-bottom), but we order the nav list by (y, x) to be
  // honest about reading order regardless of data order.
  {
    const items = node.nodes();                      // the foreignObject treeitems
    // group by row: nodes sharing (rounded) y are one row = one tree level
    const byRow = new Map();
    items.forEach(el => {
      const d = el.__data__;
      const ry = Math.round((d.y || 0) / 8) * 8;     // tolerance so a row coheres
      (byRow.get(ry) || byRow.set(ry, []).get(ry)).push(el);
    });
    const rowKeys = [...byRow.keys()].sort((a, b) => a - b);   // top → bottom
    rowKeys.forEach((ry, level) => {
      const row = byRow.get(ry).sort((a, b) => (a.__data__.x || 0) - (b.__data__.x || 0));
      row.forEach((el, i) => {
        el.setAttribute("aria-level", String(level + 1));      // 1-based, top=future=1
        el.setAttribute("aria-setsize", String(row.length));    // siblings in this level
        el.setAttribute("aria-posinset", String(i + 1));        // position within level
      });
    });
    // reading order for arrow traversal: row-major (top→bottom, left→right)
    const order = rowKeys.flatMap(ry =>
      byRow.get(ry).slice().sort((a, b) => (a.__data__.x || 0) - (b.__data__.x || 0)));
    // roving tabindex: exactly one item is tab-reachable at a time (ARIA tree pattern)
    let active = 0;
    const setActive = (i, focus = true) => {
      if (!order.length) return;
      i = Math.max(0, Math.min(order.length - 1, i));
      order[active]?.setAttribute("tabindex", "-1");
      active = i;
      const el = order[active];
      el.setAttribute("tabindex", "0");
      if (focus) el.focus({ preventScroll: false });
    };
    if (order.length) order[0].setAttribute("tabindex", "0");   // seed the rover
    // arrow / Home / End walk the tree from the svg OR from any focused item
    const onKey = (e) => {
      // keep the active index synced to whatever treeitem actually holds focus
      const ai = order.indexOf(document.activeElement);
      if (ai >= 0) active = ai;
      switch (e.key) {
        case "ArrowDown": case "ArrowRight": e.preventDefault(); setActive(active + 1); break;
        case "ArrowUp":   case "ArrowLeft":  e.preventDefault(); setActive(active - 1); break;
        case "Home": e.preventDefault(); setActive(0); break;
        case "End":  e.preventDefault(); setActive(order.length - 1); break;
        default: return;
      }
    };
    svg.on("keydown", onKey);
    node.on("keydown", function (e, d) {
      // node-local Enter/Space opens; arrows bubble to the svg-level traversal
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDrawer(d.slug); }
      else onKey(e);
    });
    // expose a tiny DOM-queryable traversal API for a non-visual agent (me): no
    // clicking, no key dispatch needed — read/move the tree programmatically.
    svg.node().__a11yTree = {
      items: order.map(el => el.getAttribute("data-slug")),
      level: s => { const el = order.find(e => e.getAttribute("data-slug") === s);
                    return el ? +el.getAttribute("aria-level") : null; },
      focusSlug: s => { const i = order.findIndex(e => e.getAttribute("data-slug") === s);
                        if (i >= 0) setActive(i); return i >= 0; },
      activeSlug: () => order[active]?.getAttribute("data-slug") || null,
    };
  }

  // truncate at a WORD boundary with an ellipsis — never mid-word ("…horizon of ma").
  // the full text is always in the card's title attr, so nothing is lost. (r35)
  const clip = (s, n) => {
    s = s || "";
    if (s.length <= n) return s;
    const cut = s.slice(0, n);
    const sp = cut.lastIndexOf(" ");
    return (sp > n * 0.6 ? cut.slice(0, sp) : cut).trimEnd() + "…";
  };
  // plain-language KIND labels for the newcomer; the poetic meaning lives in the title attr.
  const KIND_LABEL = {
    "user-story": "story", "sprint": "sprint", "sublime": "goal",
    "event-horizon": "goal", "remainder": "miss", "artifact": "artifact",
    "projection": "plan", "proposition": "note", "user-frame": "person",
  };
  node.html(d => {
    if (d.horizon) {
      // NOT teleological (Hallie r37: "The Goal Everything Aims Toward" smuggles telos
      // back in). It's an apophatic BOUND — the limit of what can be foreseen — not a
      // destiny. The philosophy (green light · ∞ mass · recedes) lives in the title.
      return `<div class="fld-horizon" title="The Event Horizon — the apophatic bound · ∞ mass · recedes as you near it; not a goal, a limit">
        ✦ The Event Horizon of the Knowable Future ✦</div>`;
    }
    // Sublime conceptions render as GREEN STARS (the receding green light / The Star
    // tarot) — a thing you sail toward that was never quite the true goal (Hallie).
    if (d.kind === "sublime") {
      return `<div class="fld-greenstar" title="${escapeHtml(d.content || d.slug)} — a guiding goal that recedes as you near it">
        <span class="gs-star">✦</span>
        <span class="gs-title">${escapeHtml(clip(d.content || d.slug, 90))}</span></div>`;
    }
    const cls = d.bucket === "doable" ? "fld-doable" : d.bucket === "invalid" ? "fld-invalid" : "";
    return `<div class="fld-card ${cls}" data-phase="${d.phase}" title="${escapeHtml(d.content || d.slug)}">
        <div class="fld-kind">${KIND_LABEL[d.kind] || d.kind || "note"}</div>
        <div class="fld-title">${escapeHtml(clip(d.content || d.slug, 90))}</div>
        <div class="fld-foot"><span class="chip phase-${d.phase}">${d.phase}</span></div>
      </div>`;
  });

  // static: positions are fixed by dependencyLayout, so draw edges once (no loop).
  EDGE.tick(link);

  // land a newcomer on NOW, not the top of a tall ribbon (story-newcomer-delta mitigation
  // while the layout rewrite is deferred). Scroll the current sprint into the middle.
  // The current flag lives on STATE.sprints (list_sprints), not STATE.props.
  const curSlug = (STATE.sprints || []).find(s => s.is_current)?.slug;
  if (curSlug) requestAnimationFrame(() => {
    const cur = svg.node()?.querySelector(`[role=treeitem][data-slug="${curSlug}"]`);
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "center", behavior: "auto" });
  });
}

// ── SPRINT-STRATIFIED layout (r30) — the gravity field organized by the sprint
// society in time + lure-cascade depth. Replaces the dependency rank with:
//   horizon (top) → sublimes → [latest sprint stratum] … [earliest stratum] → hamartia.
// A stratum's internal depth = prehension hop-distance from that sprint, so the
// sprint→version→story→feature ordering emerges from the live edges, not a fixed ladder.
function sprintStratifiedLayout(nodes, prehensions, byslug, W, sprintList) {
  // outgoing edges (subject → object): what a node leans toward / lures / plans.
  const out = {};
  nodes.forEach(n => { out[n.slug] = []; });
  prehensions.forEach(e => {
    if (byslug[e.subject] && byslug[e.object]) out[e.subject].push(e.object);
  });

  const isLure = s => { const k = byslug[s]?.kind; return k === "event-horizon" || k === "sublime"; };
  const isPast = s => { const k = byslug[s]?.kind; return k === "remainder" || k === "hamartia"; };
  const isSprint = s => byslug[s]?.kind === "sprint";

  // Strata order from the SOCIETY's arrow of SERIALITY only — NOT clock time
  // (Hallie: "TIME is not a thing. SOCIETY and Arrow of seriality is a thing.").
  // Each sprint `prehends` its predecessor; seriality-depth = position along that
  // chain. DEEPER (more predecessors behind it) = LATER in the serial order = HIGHER
  // (stratum 0 = the latest seriated sprint). A sprint with NO predecessor-edge is
  // simply unseriated — it has no place in the arrow, so it groups at the chain's
  // head among the other roots (depth 0), not slotted by any timestamp.
  const allSprints = nodes.filter(n => n.kind === "sprint").map(n => n.slug);
  const predecessorOf = {};
  prehensions.forEach(e => {
    if (e.predicate === "prehends" && isSprint(e.subject) && isSprint(e.object))
      predecessorOf[e.subject] = e.object;     // subject is the LATER member (prehends the earlier)
  });
  const seriality = {};                        // position along the arrow of seriality
  function serial(s, seen = new Set()) {
    if (s in seriality) return seriality[s];
    if (seen.has(s)) return 0;                 // cycle guard
    seen.add(s);
    const p = predecessorOf[s];
    return (seriality[s] = (p && isSprint(p)) ? serial(p, seen) + 1 : 0);
  }
  allSprints.forEach(s => serial(s));
  // deeper seriality = later = higher (stratum 0). Unseriated roots share depth 0;
  // among equals, slug order — a stable, substance-free tiebreak (no clock).
  const sprintOrder = [...allSprints].sort((a, b) =>
    (seriality[b] - seriality[a]) || (a < b ? -1 : 1));
  const stratumOf = Object.fromEntries(sprintOrder.map((s, i) => [s, i]));
  const nStrata = Math.max(sprintOrder.length, 1);

  // For every node, find its OWNING SPRINT and HOP-DISTANCE: BFS from each sprint
  // outward along its edges; the first sprint to reach a node (fewest hops) owns it.
  // (A node reachable from several sprints lands in the nearest/latest-reaching one.)
  const owner = {}, hop = {};
  // seed: each sprint owns itself at hop 0
  sprintOrder.forEach(s => { owner[s] = s; hop[s] = 0; });
  // BFS in stratum order so earlier-in-order (later) sprints claim shared nodes first
  let frontier = sprintOrder.map(s => s);
  let dist = 0;
  const seen = new Set(sprintOrder);
  while (frontier.length) {
    const next = [];
    dist += 1;
    frontier.forEach(cur => {
      (out[cur] || []).forEach(t => {
        if (seen.has(t)) return;
        if (isSprint(t) || isLure(t)) return;        // sprints/lures aren't owned by a sprint
        seen.add(t);
        owner[t] = owner[cur];
        hop[t] = dist;
        next.push(t);
      });
    });
    frontier = next;
  }

  // assign a global RANK: ONE band per sprint stratum (r38 — the tall-ribbon fix).
  // Before, a sprint's owned nodes spread across hop-indexed SUB-ranks, so each sprint
  // ate 2-3 vertical rows and the field was a 7.6:1 ribbon. Now the sprint AND all its
  // owned stories share ONE rank — they flow left→right across the full width (the
  // placement loop already wraps a rank to fit W). ~70 ranks collapse to ~24 bands.
  //   horizon = 0, sublimes = 1, sprint strata = 2+stratumIndex, past at the floor.
  const SUBLIME_ROWS = 2;
  const PAST_RANK = SUBLIME_ROWS + nStrata + 1;      // everything past sinks here
  function rankOf(n) {
    if (n.kind === "event-horizon") return 0;
    if (n.kind === "sublime") return 1;
    if (isPast(n.slug)) return PAST_RANK;
    const s = owner[n.slug];
    if (s == null) return PAST_RANK - 1;             // unowned non-past — just above the floor
    return SUBLIME_ROWS + stratumOf[s];              // the sprint + its stories share this rank
  }

  const bands = {};
  nodes.forEach(n => { const r = rankOf(n); (bands[r] ??= []).push(n); });
  // within a band, the SPRINT leads (left), then its owned stories by hop-distance, so
  // the row reads sprint → its near work → its deeper work, left to right.
  Object.values(bands).forEach(row => row.sort((a, b) =>
    (a.kind === "sprint" ? 0 : 1) - (b.kind === "sprint" ? 0 : 1)
    || (hop[a.slug] || 0) - (hop[b.slug] || 0)));

  // ── place ranks top→bottom, wrapping each rank to fit W, scroll vertically. ──────
  const ranks = Object.keys(bands).map(Number).sort((a, b) => a - b);
  const gapX = 24, gapY = 34, pad = 24;
  let y = 50;
  ranks.forEach(r => {
    const row = bands[r];
    let lineW = pad, lines = [[]];
    row.forEach(n => {
      if (lineW + n.w + gapX > W - pad && lines[lines.length - 1].length) { lines.push([]); lineW = pad; }
      lines[lines.length - 1].push(n); lineW += n.w + gapX;
    });
    lines.forEach(line => {
      const total = line.reduce((s, n) => s + n.w + gapX, 0) - gapX;
      let x = Math.max(pad, (W - total) / 2);
      const rowH = Math.max(...line.map(n => n.h));
      line.forEach(n => { n.x = x + n.w / 2; n.y = y + rowH / 2; x += n.w + gapX; });
      y += rowH + gapY;
    });
    y += 18;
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
  FOCUS_SLUG = slug;
  const modal = document.getElementById("focus-modal");
  modal.classList.add("open");
  document.getElementById("focus-title").textContent = `focus: ${slug}`;
  const data = await api(`/focus/${slug}`).catch(() => null);
  const svg = d3.select("#focus-svg");
  svg.selectAll("*").remove();
  if (!data) return;
  // virtual canvas sized to node count → spreads + scrolls, not crushed (Hallie).
  const fn = 1 + (data.grounds?.length || 0) + (data.events?.length || 0);
  const W = Math.max(svg.node().clientWidth, 600 + fn * 70);
  const H = Math.max(svg.node().clientHeight, 480 + fn * 30);
  svg.attr("width", W).attr("height", H);

  // STANDING SPATIAL GRAMMAR (Hallie): UP = future / ideal / the lure; DOWN = past /
  // origin / the actual. Position reads the story, not the arrows. So a prehended
  // node is placed by WHAT IT IS to the story:
  //   · a LURE it aims at (sublime/horizon, version/Best-Possible, an artifact/
  //     feature it still needs) floats UP;
  //   · an ORIGIN it came from (a remainder it was born from — an observation, the
  //     past) sinks DOWN, alongside the commit-events.
  // role is now read from WHICH WALK returned the node, not guessed from kind (the old
  // isOrigin-by-kind always read "origin" because every ground was a remainder, so the
  // lure half never populated — rem-garmonbozia-root-cause). The backend now walks both
  // directions: data.lures = occasions prehending the center (UP), data.grounds = what
  // the center prehends (origins, DOWN), data.events = commit-perishings (DOWN).
  const center = { ...data.center, id: data.center.slug, role: "center", w: 180, h: 52 };
  const lures = (data.lures || []).map(l => ({ ...l, id: l.slug, w: 168, h: 46, role: "lure" }));
  const related = (data.grounds || []).map(g => ({ ...g, id: g.slug, w: 168, h: 46, role: "origin" }));
  const events = data.events.map(e => ({ ...e, role: "event", w: 168, h: 50 }));
  const nodes = [center, ...lures, ...related, ...events];
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  // edges via the ONE shared renderer (EDGE.flip) — same rule as the field.
  const links = data.edges.filter(e => byId[e.source] && byId[e.target]).map(e => EDGE.flip(e));

  // up = lure (future/ideal), down = origin + events (past/actual), center mid.
  const yFor = d => d.role === "lure" ? H * 0.16
    : (d.role === "origin" || d.role === "event") ? H * 0.84
    : H * 0.5;
  // SEED each node at its band + spread across x, so the sim starts in-band instead of
  // migrating from (0,0) and stalling before it reaches the target (the collapse-to-top
  // half of rem-garmonbozia). forceY then only has to refine, not transport.
  nodes.forEach((d, i) => { d.y = yFor(d); d.x = W / 2 + (i % 2 ? 1 : -1) * (40 + (i % 5) * 30); });
  const sim = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(links).id(d => d.id).distance(130).strength(0.3))
    .force("charge", d3.forceManyBody().strength(-120).distanceMax(240))  // local nudge, not a blast
    .force("x", d3.forceX(W / 2).strength(0.15))     // firm centering so nodes don't escape
    .force("y", d3.forceY(yFor).strength(0.45))
    .force("rect", rectCollide(16))                  // real box collision (shared) — does separation
    .alpha(1).alphaDecay(0.025);

  EDGE.defs(svg);
  const g = svg.append("g");
  // axis labels — the standing convention, so position is self-explaining
  g.append("text").attr("x", W / 2).attr("y", 16).attr("text-anchor", "middle")
    .attr("fill", "rgba(255,255,255,.5)").attr("font-size", 11).attr("font-style", "italic")
    .text("↑ future · ideal · the lure");
  g.append("text").attr("x", W / 2).attr("y", H - 8).attr("text-anchor", "middle")
    .attr("fill", "rgba(255,255,255,.5)").attr("font-size", 11).attr("font-style", "italic")
    .text("↓ origin · past · the actual (what it came from)");

  const link = EDGE.draw(g, links);

  const node = g.append("g").selectAll("foreignObject").data(nodes).join("foreignObject")
    .attr("width", d => d.w).attr("height", d => d.h).style("overflow", "visible")
    .style("cursor", d => d.role === "event" ? "default" : "pointer")
    .on("click", (e, d) => { if (d.role !== "event") renderFocus(d.slug); });  // re-center on a card

  node.html(d => {
    if (d.role === "event") {
      return `<div class="evt-node">
          <div class="evt-sha">◆ ${(d.commit_sha || "").slice(0, 8)}</div>
          <div class="evt-tag">${d.rotation_tag || "(untagged)"}</div>
          ${d.remainder ? `<div class="evt-rem">remainder: ${escapeHtml(d.remainder.slice(0, 70))}</div>` : ""}
        </div>`;
    }
    if (d.kind === "sublime") {
      return `<div class="fld-greenstar" title="a Sublime conception — a green light that recedes">
        <span class="gs-star">✦</span>
        <span class="gs-title">${escapeHtml((d.content || d.slug).slice(0, 56))}</span></div>`;
    }
    const ring = d.role === "center" ? "box-shadow:0 0 0 2px #fff,0 0 18px rgba(255,255,255,.5);" : "";
    return `<div class="fld-card" data-phase="${d.phase}" style="${ring}">
        <div class="fld-kind">${d.kind || "proposition"}</div>
        <div class="fld-title">${escapeHtml((d.content || d.slug).slice(0, 56))}</div>
      </div>`;
  });

  sim.on("tick", () => {
    EDGE.tick(link);
    node.attr("x", d => d.x - d.w / 2).attr("y", d => d.y - d.h / 2);  // no clamp
  });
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

async function renderSpikeView() {
  const root = document.getElementById("spikeview");
  if (!root) return;
  root.innerHTML = `<div class="sv-loading">reading the one-table grammar…</div>`;
  let rows;
  try {
    // plan_only: keep the muslin to the live plan; the spike_test fixtures (ct-*/nv-*/
    // h*/c*) are the acceptance test's society, not the plan's — they stay in spike but
    // aren't this view's subject (rem-spike-view-fixture-pollution).
    rows = await api(`/spike/board?observer=${encodeURIComponent(SPIKE_OBSERVER)}&plan_only=true`);
  } catch (e) {
    root.innerHTML = `<div class="empty">the spike grammar is not reachable (honest empty). ${escapeHtml(String(e))}</div>`;
    return;
  }
  if (!Array.isArray(rows) || !rows.length) {
    root.innerHTML = `<div class="grief-inbox-head"><h2>⊹ One-table grammar</h2>`
      + `<p>The spike schema is absent or empty from this role — <b>honest empty</b>, not an error. The live tool is unaffected.</p></div>`;
    return;
  }
  // group by role (read live off edges), contested first.
  const byRole = {};
  rows.forEach(r => { (byRole[r.role] ||= []).push(r); });
  const roleCounts = SPIKE_ROLE_ORDER.map(k => `${k}:${(byRole[k] || []).length}`).join(" · ");
  const contestedN = (byRole.contested || []).length;

  const obsBtns = SPIKE_OBSERVERS.map(o =>
    `<button class="sv-obs${o === SPIKE_OBSERVER ? " active" : ""}" data-obs="${o}">${o}</button>`).join("");

  let html = `<div class="grief-inbox-head spikeview-head">`
    + `<h2>⊹ One-table grammar <span class="spikeview-sub">— every occasion in one table; modality READ at the prehension, never stored</span></h2>`
    + `<p>The same plan as the Board, said in the new grammar: a story, a miss, and a hit are all <b>occasions</b> (the FK wall is gone). `
    + `Role, phase, yield, contested — all <b>read live from the edges</b>, not columns. <span class="spikeview-counts">${escapeHtml(roleCounts)}</span></p>`
    + `<div class="sv-observer"><span class="sv-obs-label">read this board as:</span> ${obsBtns}`
    + ` <span class="sv-obs-note">phase is frame-relative — the same occasion reads a different phase to a different line. (One stored phase column could never.)</span></div>`
    + (contestedN
        ? `<p class="spikeview-contested-flag">⚠ <b>${contestedN} contested</b> — a fix landed AND it is still felt as a miss. The old grammar laundered this into a serene 'landing'. Here it glows.</p>`
        : `<p class="spikeview-contested-flag none">no contested nodes in the current plan — but the grammar can say it (see the acceptance test).</p>`)
    + `</div>`;

  SPIKE_ROLE_ORDER.forEach(role => {
    const group = byRole[role];
    if (!group || !group.length) return;
    html += `<div class="lane sv-role-lane sv-role-${role}">`
      + `<h2><span class="dot"></span>${role}<span class="count">${group.length}</span>`
      + `<span class="sv-role-gloss">${escapeHtml(SPIKE_ROLE_GLOSS[role] || "")}</span></h2>`
      + `<div class="cards sv-occ-cards">`;
    group.slice(0, role === "held" ? 40 : 200).forEach(r => {
      const phase = escapeHtml(r.phase || "—");
      const yld = (r.yield_score === 0 || r.yield_score) ? r.yield_score : "—";
      html += `<div class="sv-occ sv-occ-${role}" data-slug="${escapeHtml(r.slug)}" tabindex="0" role="listitem"`
        + ` aria-label="${escapeHtml(role)}: ${escapeHtml((r.content || r.slug).slice(0, 80))} — phase ${phase}, yield ${yld}">`
        + `<span class="sv-occ-content">${escapeHtml((r.content || r.slug).slice(0, 110))}</span>`
        + `<span class="sv-occ-meta">`
        + `<span class="sv-chip sv-phase-${phase}">${phase}</span>`
        + `<span class="sv-chip sv-yield" title="yield (computed, never stored)">yield ${yld}</span>`
        + (r.contested ? `<span class="sv-chip sv-contested-chip" title="landings=${r.landings} open_misses=${r.open_misses}">⚠ contested</span>` : ``)
        + (r.landings ? `<span class="sv-chip sv-landings">▲${r.landings}</span>` : ``)
        + (r.open_misses ? `<span class="sv-chip sv-openmiss">▽${r.open_misses}</span>` : ``)
        + `<span class="sv-chip sv-density" title="live prehensions holding it">·${r.density}</span>`
        + `</span></div>`;
    });
    if (group.length > (role === "held" ? 40 : 200))
      html += `<div class="sv-more">… +${group.length - (role === "held" ? 40 : 200)} more ${escapeHtml(role)} (truncated for legibility)</div>`;
    html += `</div></div>`;
  });

  root.innerHTML = html;
  // observer toggle: re-read the SAME board through a different line.
  root.querySelectorAll(".sv-obs").forEach(b => {
    b.onclick = () => { SPIKE_OBSERVER = b.dataset.obs; renderSpikeView(); };
  });
  // clicking an occasion opens the existing drawer (the slug is shared across grammars).
  root.querySelectorAll(".sv-occ").forEach(c => {
    c.onclick = () => openDrawer(c.dataset.slug);
  });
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
