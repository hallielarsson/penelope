/* Penelope board. Two reads of one live graph:
   - Lanes: Trello-style lists = the rerack buckets (do-able-now glows,
     invalidated detaches). The manager-legible view.
   - Gravity field: d3-force. Node mass = inertia (heavy facts sink), phase =
     temperature, do-able-now glows. The signature view.
   Both are PURE READS of /rerack + /propositions — never a stored status (§7). */

const api = (path, opts) => fetch(path, opts).then(r => {
  if (!r.ok) throw new Error(`${path} → ${r.status}`);
  return r.json();
});

const PHASE_ORDER = { volatile: 0, fluid: 1, salt: 2, locked: 3 };

// ── shared state: the last rerack + propositions, so both views render the same
let STATE = { props: {}, rerack: null, remainders: [] };

let LENS = { mode: "all", sprint: null };   // all | sprint | current-assigned

async function load() {
  const [props, rerack, remainders, prehensions, sprintData] = await Promise.all([
    api("/propositions"),
    api("/rerack"),
    api("/remainders").catch(() => []),       // tolerate older backends
    api("/prehensions").catch(() => []),      // tolerate older backends
    api("/sprints").catch(() => ({ current: null, sprints: [] })),
  ]);
  STATE.props = Object.fromEntries(props.map(p => [p.slug, p]));
  STATE.rerack = rerack;
  STATE.remainders = remainders;
  STATE.prehensions = prehensions;
  STATE.sprints = sprintData.sprints || [];
  STATE.currentSprint = sprintData.current;
  STATE.board = await api("/board").catch(() => ({ columns: { backlog: [], up_next: [], in_progress: [] } }));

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
}

// apply the active lens to a list of rerack story-states
function applyLens(states) {
  if (!STATE.lensFilter) return states;
  return states.filter(s => STATE.lensFilter.has(s.slug));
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
    b.innerHTML = escapeHtml(s.content || s.slug)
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
  const slug = story.slug;
  const p = STATE.props[slug] || {};
  const phase = p.phase || "volatile";
  const el = document.createElement("div");
  el.className = "card";
  el.dataset.phase = phase;
  el.dataset.slug = slug;
  // inertia → rail thickness: heavier facts read heavier
  const density = p.prehension_density ?? 0;
  el.style.borderLeftWidth = `${4 + Math.min(density, 6) * 2}px`;

  const title = document.createElement("div");
  title.className = "title";
  title.textContent = p.content || slug;
  el.appendChild(title);

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.innerHTML = `<span class="chip phase-${phase}">${phase}</span>`
    + `<span>mass ${density}</span>`
    + (extra || "");
  el.appendChild(meta);

  // assign control — dead simple. Seats shown as chips; ＋ to assign. (Underneath
  // it's a projected completion-event the story prehends, but the UI never says so.)
  if (story.kind === "user-story" || p.kind === "user-story") {
    const seats = (STATE.assignees && STATE.assignees[slug]) || story.assignees || [];
    const row = document.createElement("div");
    row.className = "assign-row";
    seats.forEach(seat => {
      const name = seat.replace(/^frame-/, "");
      const chip = document.createElement("span");
      chip.className = "seat";
      chip.innerHTML = `◗ ${escapeHtml(name)} <span class="x" title="unassign">×</span>`;
      chip.querySelector(".x").onclick = async (e) => {
        e.stopPropagation();
        await api(`/stories/${slug}/unassign`, {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ person: name }),
        });
        load();
      };
      row.appendChild(chip);
    });
    const add = document.createElement("button");
    add.className = "assign-add";
    add.textContent = "＋ assign";
    add.onclick = async (e) => {
      e.stopPropagation();
      const person = prompt("Assign to (name):");
      if (!person || !person.trim()) return;
      await api(`/stories/${slug}/assign`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ person: person.trim() }),
      });
      load();
    };
    row.appendChild(add);
    el.appendChild(row);
  }

  el.onclick = () => openDrawer(slug);
  return el;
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

function renderLanes() {
  const board = document.getElementById("board");
  board.innerHTML = "";
  const r = STATE.rerack || { do_able_now: [], concrescing: [], invalidated: [] };

  board.appendChild(laneEl("doable", "Do-able now", applyLens(r.do_able_now), s => cardEl(s)));

  board.appendChild(laneEl("concresce", "Concrescing", applyLens(r.concrescing), s => {
    const unmet = (s.unmet || []).length;
    return cardEl(s, `<span>distance ${s.distance ?? unmet}</span>`);
  }));

  board.appendChild(laneEl("invalid", "Invalidated", applyLens(r.invalidated), s => {
    const diss = (s.dissolved_ground || s.invalidated_by || []).join(", ");
    return cardEl(s, diss ? `<span class="dissolved">leaned on ✕ ${diss}</span>` : "");
  }));

  // the raw-remainder lane: a composer to record "this doesn't work right", and
  // per-remainder carry-forward actions so a miss isn't forgotten (remainder #2/#3).
  const remLane = laneEl("remainder", "Remainders (raw misses)", STATE.remainders,
    rem => {
      const el = document.createElement("div");
      el.className = "card";
      const tier = rem.backlog ? `<div class="backlog-tag backlog-${rem.backlog}"></div>` : "";
      el.innerHTML = `<div class="title">${escapeHtml(rem.content)}</div>`
        + tier
        + `<div class="meta"><span>${rem.reported_by || "anon"}</span></div>`
        + `<div class="rem-actions">`
        +   `<button class="promote">Promote → bugfix</button>`
        +   `<button class="defer">Defer → New Jersey</button>`
        + `</div>`;
      el.querySelector(".promote").onclick = async (e) => {
        e.stopPropagation();
        await api(`/remainders/${rem.slug}/promote`, {
          method: "POST", headers: { "content-type": "application/json" }, body: "{}",
        });
        load();
      };
      el.querySelector(".defer").onclick = async (e) => {
        e.stopPropagation();
        await api(`/remainders/${rem.slug}/defer`, {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ tier: "elder", snooze_days: 14 }),
        });
        load();
      };
      return el;
    });
  remLane.querySelector(".cards").appendChild(composer());
  board.appendChild(remLane);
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

  el.innerHTML = titleHtml
    + `<div class="state-row">${stateBadges}</div>`
    + `<div class="row-btns">`
    +   `<button class="assignb">＋ assign</button>`
    +   `<button class="banish" title="send to New Jersey — out of sight until it resurfaces">🌙 New Jersey</button>`
    + `</div>`;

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
  el.onclick = () => openDrawer(c.slug);
  return el;
}

// ── gravity field (d3-force) — nodes are Trello-card / UML boxes, prehensions
//    are UML association lines (predicate as the edge label). Heavy facts sink.
const CARD_W = 168;
function cardHeight(mass) { return 40 + Math.min(mass, 5) * 4; }  // mass adds a little height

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
  const nodes = Object.values(STATE.props).map(p => ({
    slug: p.slug, content: p.content, phase: p.phase, kind: p.kind,
    mass: isLure(p) ? Infinity : (p.prehension_density ?? 0) + 1,   // lures = ∞ mass
    horizon: isHorizon(p),
    bucket: bucketOf[p.slug],
    w: isHorizon(p) ? 280 : CARD_W,
    h: isHorizon(p) ? 34 : cardHeight((p.prehension_density ?? 0) + 1),
  }));
  const byslug = Object.fromEntries(nodes.map(n => [n.slug, n]));
  // edges via the ONE shared renderer (EDGE.flip). RESOLVE endpoints to node objects
  // (no force sim to do it for us — without this the lines have no coords = no arrows).
  const links = (STATE.prehensions || [])
    .filter(e => byslug[e.subject] && byslug[e.object])
    .map(e => EDGE.flip(e))
    .map(l => ({ source: byslug[l.source], target: byslug[l.target], predicate: l.predicate }));

  // DEPENDENCY-GRAPH layout (Hallie: "think: dependency graph"). A layered DAG: rank
  // each node by dependency depth (longest path along prehension), lay ranks as rows
  // that FIT THE WIDTH, scroll vertically. Deterministic one-shot solve — position
  // MEANS something (the dependency axis = future↔past), stable, no force jitter.
  dependencyLayout(nodes, STATE.prehensions || [], byslug, W);   // bounded width
  const H2 = Math.max(H, Math.max(...nodes.map(n => n.y + n.h / 2)) + 60);  // grow down, scroll
  svg.attr("width", W).attr("height", H2);

  EDGE.defs(svg);
  const g = svg.append("g");
  const link = EDGE.draw(g, links);

  const node = g.append("g").selectAll("foreignObject").data(nodes).join("foreignObject")
    .attr("width", d => d.w).attr("height", d => d.h)
    .style("overflow", "visible").style("cursor", "pointer")
    .attr("x", d => d.x - d.w / 2).attr("y", d => d.y - d.h / 2)
    .on("click", (e, d) => openDrawer(d.slug));

  node.html(d => {
    if (d.horizon) {
      return `<div class="fld-horizon">✦ Event Horizon ✦
        <span class="sub">the green light · ∞ mass · recedes as you near it</span></div>`;
    }
    // Sublime conceptions render as GREEN STARS (the receding green light / The Star
    // tarot) — a thing you sail toward that was never quite the true goal (Hallie).
    if (d.kind === "sublime") {
      return `<div class="fld-greenstar" title="a Sublime conception — a green light that recedes">
        <span class="gs-star">✦</span>
        <span class="gs-title">${escapeHtml((d.content || d.slug).slice(0, 60))}</span></div>`;
    }
    const cls = d.bucket === "doable" ? "fld-doable" : d.bucket === "invalid" ? "fld-invalid" : "";
    return `<div class="fld-card ${cls}" data-phase="${d.phase}">
        <div class="fld-kind">${d.kind || "proposition"}</div>
        <div class="fld-title">${escapeHtml((d.content || d.slug).slice(0, 60))}</div>
        <div class="fld-foot"><span class="chip phase-${d.phase}">${d.phase}</span><span>mass ${d.mass - 1}</span></div>
      </div>`;
  });

  // static: positions are fixed by dependencyLayout, so draw edges once (no loop).
  EDGE.tick(link);
}

// DEPENDENCY-GRAPH layout — a layered DAG (Hallie: "think: dependency graph").
// Rank each node by DEPENDENCY DEPTH (longest path along prehension: what you lure
// toward is shallow/up, what you're built from is deep/down), lay ranks as rows that
// FIT THE WIDTH (wrapping within a rank if a row overflows), scroll vertically.
// Deterministic one-shot — position means the dependency axis (= future↔past).
function dependencyLayout(nodes, prehensions, byslug, W) {
  // outgoing prehension targets per node (what it depends on / leans toward)
  const out = {};
  nodes.forEach(n => { out[n.slug] = []; });
  prehensions.forEach(e => {
    if (byslug[e.subject] && byslug[e.object]) out[e.subject].push(e.object);
  });
  // longest dependency path = rank (memoized, cycle-safe)
  const rankOf = {}, visiting = new Set();
  function rank(slug) {
    if (rankOf[slug] != null) return rankOf[slug];
    if (visiting.has(slug)) return 0;
    visiting.add(slug);
    const deps = out[slug] || [];
    const r = deps.length ? 1 + Math.max(...deps.map(rank)) : 0;
    visiting.delete(slug);
    return (rankOf[slug] = r);
  }
  nodes.forEach(n => rank(n.slug));
  const maxRank = Math.max(...nodes.map(n => rankOf[n.slug]));
  // group into bands; deeper deps go DOWN (invert so rank 0 = top). The CASCADE OF
  // LURES (Hallie): the one Event Horizon at the very top (band 0), then the sublimes
  // it lures (band 1, the mid-level green lights), then everything else by dependency
  // rank below. Horizon lures sublimes lure finite projections.
  const bands = {};
  nodes.forEach(n => {
    let r;
    if (n.kind === "event-horizon") r = 0;          // the one bound, top
    else if (n.kind === "sublime") r = 1;           // mid-level green lights
    else r = maxRank - rankOf[n.slug] + 2;          // projections below, by dep depth
    (bands[r] ??= []).push(n);
  });
  const ranks = Object.keys(bands).map(Number).sort((a, b) => a - b);
  const gapX = 24, gapY = 34, pad = 24;
  let y = 50;
  ranks.forEach(r => {
    const row = bands[r];
    // wrap this rank into sub-rows that fit W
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
    y += 18;  // a little extra between ranks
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
      .attr("font-size", 9).attr("text-anchor", "middle").text(d => d.predicate);
    return link;
  },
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
  const isOrigin = n => n.kind === "remainder";
  const center = { ...data.center, id: data.center.slug, role: "center", w: 180, h: 52 };
  const related = data.grounds.map(g => ({
    ...g, id: g.slug, w: 168, h: 46,
    role: isOrigin(g) ? "origin" : "lure",
  }));
  const events = data.events.map(e => ({ ...e, role: "event", w: 168, h: 50 }));
  const nodes = [center, ...related, ...events];
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  // edges via the ONE shared renderer (EDGE.flip) — same rule as the field.
  const links = data.edges.filter(e => byId[e.source] && byId[e.target]).map(e => EDGE.flip(e));

  // up = lure (future/ideal), down = origin + events (past/actual), center mid.
  const yFor = d => d.role === "lure" ? H * 0.16
    : (d.role === "origin" || d.role === "event") ? H * 0.84
    : H * 0.5;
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
async function openDrawer(slug) {
  const drawer = document.getElementById("drawer");
  drawer.classList.add("open");
  const p = STATE.props[slug] || {};
  document.getElementById("d-title").textContent = p.content || slug;
  document.getElementById("d-slug").textContent = slug;
  document.getElementById("d-inertia").textContent = "loading…";
  document.getElementById("d-commits").textContent = "loading…";
  document.getElementById("d-grief").textContent = "loading…";

  const [inertia, commits, grief] = await Promise.all([
    api(`/inertia/${slug}`).catch(() => null),
    api(`/propositions/${slug}/commits`).catch(() => ({ commits: [] })),
    api(`/grief-cost/${slug}`).catch(() => null),
  ]);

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

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ── wiring ──────────────────────────────────────────────────────────────────
function setView(mode) {  // mode: board | lanes | field
  document.body.classList.toggle("board-mode", mode === "board");
  document.body.classList.toggle("field-mode", mode === "field");
  document.getElementById("view-board").classList.toggle("active", mode === "board");
  document.getElementById("view-lanes").classList.toggle("active", mode === "lanes");
  document.getElementById("view-field").classList.toggle("active", mode === "field");
  if (mode === "field") renderField();
}
document.getElementById("view-board").onclick = () => setView("board");
document.getElementById("view-lanes").onclick = () => setView("lanes");
document.getElementById("view-field").onclick = () => setView("field");
document.body.classList.add("board-mode");   // default to the aim board
document.getElementById("refresh").onclick = load;
document.getElementById("drawer-close").onclick = () => document.getElementById("drawer").classList.remove("open");

// "See as graph" — focus on the card the drawer is showing
document.getElementById("d-see-graph").onclick = () => {
  const slug = document.getElementById("d-slug").textContent;
  if (slug) renderFocus(slug);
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
