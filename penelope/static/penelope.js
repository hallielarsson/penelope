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

async function load() {
  const [props, rerack, remainders, prehensions] = await Promise.all([
    api("/propositions"),
    api("/rerack"),
    api("/remainders").catch(() => []),       // tolerate older backends
    api("/prehensions").catch(() => []),      // tolerate older backends
  ]);
  STATE.props = Object.fromEntries(props.map(p => [p.slug, p]));
  STATE.rerack = rerack;
  STATE.remainders = remainders;
  STATE.prehensions = prehensions;
  renderLanes();
  if (document.body.classList.contains("field-mode")) renderField();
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

  board.appendChild(laneEl("doable", "Do-able now", r.do_able_now, s => cardEl(s)));

  board.appendChild(laneEl("concresce", "Concrescing", r.concrescing, s => {
    const unmet = (s.unmet || []).length;
    return cardEl(s, `<span>distance ${s.distance ?? unmet}</span>`);
  }));

  board.appendChild(laneEl("invalid", "Invalidated", r.invalidated, s => {
    const diss = (s.dissolved_ground || s.invalidated_by || []).join(", ");
    return cardEl(s, diss ? `<span class="dissolved">leaned on ✕ ${diss}</span>` : "");
  }));

  // the raw-remainder lane, with a composer to drop "this doesn't work right"
  const remLane = laneEl("remainder", "Remainders (raw misses)", STATE.remainders,
    rem => {
      const el = document.createElement("div");
      el.className = "card";
      el.innerHTML = `<div class="title">${escapeHtml(rem.content)}</div>`
        + `<div class="meta"><span>${rem.reported_by || "anon"}</span></div>`;
      return el;
    });
  remLane.querySelector(".cards").appendChild(composer());
  board.appendChild(remLane);
}

function composer() {
  const wrap = document.createElement("div");
  wrap.className = "composer";
  wrap.innerHTML = `<textarea placeholder="this doesn't work right…"></textarea><button>Drop remainder</button>`;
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

// ── gravity field (d3-force) — nodes are Trello-card / UML boxes, prehensions
//    are UML association lines (predicate as the edge label). Heavy facts sink.
const CARD_W = 168;
function cardHeight(mass) { return 40 + Math.min(mass, 5) * 4; }  // mass adds a little height

function renderField() {
  const svg = d3.select("#field");
  svg.selectAll("*").remove();
  const W = svg.node().clientWidth, H = svg.node().clientHeight;

  const bucketOf = {};
  const r = STATE.rerack || {};
  (r.do_able_now || []).forEach(s => bucketOf[s.slug] = "doable");
  (r.concrescing || []).forEach(s => bucketOf[s.slug] = "concresce");
  (r.invalidated || []).forEach(s => bucketOf[s.slug] = "invalid");

  const nodes = Object.values(STATE.props).map(p => ({
    slug: p.slug, content: p.content, phase: p.phase, kind: p.kind,
    mass: (p.prehension_density ?? 0) + 1,
    bucket: bucketOf[p.slug],
    w: CARD_W, h: cardHeight((p.prehension_density ?? 0) + 1),
  }));
  const byslug = Object.fromEntries(nodes.map(n => [n.slug, n]));
  const links = (STATE.prehensions || [])
    .filter(e => byslug[e.subject] && byslug[e.object])
    .map(e => ({ source: e.subject, target: e.object, predicate: e.predicate }));

  const maxMass = Math.max(1, ...nodes.map(n => n.mass));
  const sim = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(links).id(d => d.slug).distance(170).strength(0.4))
    .force("charge", d3.forceManyBody().strength(-900))      // boxes are big; push apart hard
    .force("center", d3.forceCenter(W / 2, H / 2))
    .force("x", d3.forceX(W / 2).strength(0.05))
    .force("y", d3.forceY(d =>                                // heavier = lower (gravity)
        H * 0.22 + (d.mass / maxMass) * H * 0.55).strength(0.16))
    .force("collide", d3.forceCollide(d => Math.hypot(d.w, d.h) / 2 + 14))
    .alpha(1).alphaDecay(0.018);

  // arrowhead marker (UML association direction: subject → object)
  const defs = svg.append("defs");
  defs.append("marker").attr("id", "arrow").attr("viewBox", "0 -5 10 10")
    .attr("refX", 9).attr("refY", 0).attr("markerWidth", 6).attr("markerHeight", 6)
    .attr("orient", "auto").append("path").attr("d", "M0,-5L10,0L0,5").attr("fill", "rgba(255,255,255,.55)");

  const g = svg.append("g");

  const link = g.append("g").selectAll("g.link").data(links).join("g").attr("class", "link");
  link.append("line")
    .attr("stroke", "rgba(255,255,255,.45)").attr("stroke-width", 1.5)
    .attr("marker-end", "url(#arrow)");
  link.append("text").attr("class", "edge-label")
    .attr("fill", "rgba(255,255,255,.8)").attr("font-size", 9).attr("text-anchor", "middle")
    .text(d => d.predicate);

  // nodes as foreignObject Trello/UML cards (reuse the .card look)
  const node = g.append("g").selectAll("foreignObject").data(nodes).join("foreignObject")
    .attr("width", d => d.w).attr("height", d => d.h)
    .style("overflow", "visible").style("cursor", "pointer")
    .on("click", (e, d) => openDrawer(d.slug))
    .call(d3.drag()
      .on("start", (e, d) => { if (!e.active) sim.alphaTarget(0.2).restart(); d.fx = d.x; d.fy = d.y; })
      .on("drag", (e, d) => { d.fx = e.x; d.fy = e.y; })
      .on("end", (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));

  node.html(d => {
    const cls = d.bucket === "doable" ? "fld-doable" : d.bucket === "invalid" ? "fld-invalid" : "";
    return `<div class="fld-card ${cls}" data-phase="${d.phase}">
        <div class="fld-kind">${d.kind || "proposition"}</div>
        <div class="fld-title">${escapeHtml((d.content || d.slug).slice(0, 60))}</div>
        <div class="fld-foot"><span class="chip phase-${d.phase}">${d.phase}</span><span>mass ${d.mass - 1}</span></div>
      </div>`;
  });

  sim.on("tick", () => {
    const cx = d => Math.max(d.w / 2, Math.min(W - d.w / 2, d.x));
    const cy = d => Math.max(d.h / 2, Math.min(H - d.h / 2, d.y));
    link.select("line")
      .attr("x1", d => cx(d.source)).attr("y1", d => cy(d.source))
      .attr("x2", d => cx(d.target)).attr("y2", d => cy(d.target));
    link.select("text")
      .attr("x", d => (cx(d.source) + cx(d.target)) / 2)
      .attr("y", d => (cy(d.source) + cy(d.target)) / 2 - 3);
    node.attr("x", d => cx(d) - d.w / 2).attr("y", d => cy(d) - d.h / 2);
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
document.getElementById("view-lanes").onclick = (e) => {
  document.body.classList.remove("field-mode");
  e.target.classList.add("active"); document.getElementById("view-field").classList.remove("active");
};
document.getElementById("view-field").onclick = (e) => {
  document.body.classList.add("field-mode");
  e.target.classList.add("active"); document.getElementById("view-lanes").classList.remove("active");
  renderField();
};
document.getElementById("refresh").onclick = load;
document.getElementById("drawer-close").onclick = () => document.getElementById("drawer").classList.remove("open");

load();
