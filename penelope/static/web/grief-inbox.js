// THE GRIEF LEDGER (Q1-A · Q2-C — Hallie picked them).
//
// Two panes: left = grouped glance list (Confirmed ready / Fresh / Deep / records shelf);
// right = selected grief, Story Sentence (Q2-C) + full content + VERBS.
// Band meter top strip: "today: N hits · M griefs · band R".
// Red appears ONLY on the not-this confirm. Age + heat carried by position + type weight.
// Keyboard: up/down moves selection, enter focuses verbs. No framework.
//
// Pure functions (exported) are kept / extended so grief-inbox.test.ts stays green.
// The Ledger mounts via window.PenelopeGriefInbox.render (same seam as before);
// renderLanes in app.ts calls it with the new /grief response shape.
//
// Ontology grounding (ontology.ts): a remainder is an OCCASION, named by a Slug.
import { escapeHtml } from "./fit.js";
import { asSlug, getSociety, asPhase } from "./ontology.js";
export function asRemainder(r) {
    return {
        slug: asSlug(r.slug),
        content: r.content,
        reporter: getSociety(r.reported_by),
        backlog: r.backlog ?? null,
        phase: asPhase(r.phase),
        resolvedInto: r.resolved_into ? asSlug(r.resolved_into) : null,
    };
}
export function metabolizedCount(stats) {
    return (stats && stats.resolved) || null;
}
export function groupByReporter(rems) {
    const byReporter = {};
    rems.forEach((r) => {
        const k = r.reported_by || "anon";
        (byReporter[k] || (byReporter[k] = [])).push(r);
    });
    return Object.entries(byReporter).sort((a, b) => b[1].length - a[1].length);
}
export function isRested(r) {
    return typeof r.resolved_into === "string" && r.resolved_into.trim().length > 0;
}
export function readsConfirmed(r) {
    return (!isRested(r) &&
        typeof r.confirmed_by === "string" &&
        r.confirmed_by.trim().length > 0);
}
export function partitionByRest(rems) {
    const open = [];
    const confirmed = [];
    const rested = [];
    rems.forEach((r) => {
        if (isRested(r))
            rested.push(r);
        else if (readsConfirmed(r))
            confirmed.push(r);
        else
            open.push(r);
    });
    return { open, confirmed, rested };
}
export function resolverShortName(resolvedInto) {
    let s = resolvedInto.trim();
    const colon = s.indexOf(":");
    if (colon > 0 && colon < 16)
        s = s.slice(colon + 1);
    const dash = s.search(/\s[—–-]\s/);
    if (dash > 0)
        s = s.slice(0, dash);
    s = s.trim();
    return s.length > 0 ? s : resolvedInto.trim();
}
export function restedSectionHeadHtml(restedCount) {
    return `<h2><span class="dot"></span>Rested (metabolized misses)`
        + `<span class="count">${restedCount}</span></h2>`
        + `<p class="gi-rested-note">These misses didn't vanish — each <b>became</b> its `
        + `successor. Read the lineage; don't bury it.</p>`;
}
export function readyToRestHeadHtml(count) {
    return `<h2><span class="dot"></span>Ready to rest`
        + `<span class="count">${count}</span></h2>`
        + `<p class="gi-ready-note">A hit confirms each of these landed — but a miss rests only `
        + `when <b>you</b> say what it became. Read the confirming hit; rest it into the fix, or `
        + `leave it open if it isn't truly done. (The machine never rests your grief for you.)</p>`;
}
export function readyToRestHtml(rem) {
    const hit = resolverShortName(rem.confirmed_by ?? "");
    return `<div class="gi-ready" data-slug="${escapeHtml(rem.slug)}" data-confirmed-by="${escapeHtml(rem.confirmed_by ?? "")}"`
        + ` style="padding:7px 2px;border-bottom:1px solid rgba(9,30,66,.06);display:flex;align-items:center;gap:8px">`
        + `<span class="gi-ready-mark" style="color:var(--phase-salt,#1a7f4b);font-weight:700" title="a hit confirms this landed">▲</span> `
        + `<span class="gi-ready-content" style="flex:1">${escapeHtml(rem.content)}</span> `
        + `<span class="gi-ready-hit" style="color:#5e6c84;font-size:11px" title="the hit that confirms it">confirmed by ${escapeHtml(hit)}</span> `
        + `<button class="gi-rest-btn" data-slug="${escapeHtml(rem.slug)}" style="border:1px solid #1a7f4b;background:#1a7f4b;color:#fff;border-radius:4px;font-size:11px;padding:2px 10px;cursor:pointer">Rest it ✓</button>`
        + `</div>`;
}
export function restedRemainderHtml(rem) {
    const resolver = resolverShortName(rem.resolved_into ?? "");
    return `<div class="gi-rested" style="opacity:.62;padding:6px 2px;border-bottom:1px solid rgba(9,30,66,.06)">`
        + `<span class="gi-rested-mark" style="color:var(--phase-salt,#5e6c84);font-weight:700" title="metabolized">✓</span> `
        + `<span class="gi-rested-content" style="text-decoration:line-through;color:#5e6c84">${escapeHtml(rem.content)}</span> `
        + `<span class="gi-became" style="color:var(--phase-salt,#5e6c84);font-weight:600">became ${escapeHtml(resolver)}</span>`
        + `</div>`;
}
export function inboxHeadHtml(openCount, metabolized) {
    return `<h2>🕯 Grief Inbox</h2>`
        + `<p>The raw misses — "this doesn't work right." <b>${openCount} open</b>`
        + (metabolized != null ? ` · <span class="gi-done">${metabolized} already metabolized</span>` : ``)
        + `. Promote a miss into a fix, or skip it to the Shadow Realm. (Aims live on the <b>Board</b>.)</p>`;
}
export function laneHeadHtml(openCount) {
    return `<h2><span class="dot"></span>Remainders (raw misses)<span class="count">${openCount}</span></h2>`;
}
export function groupHeadHtml(reporter, count) {
    return `<span class="gi-reporter">${escapeHtml(reporter)}</span>`
        + `<span class="gi-group-count">${count}</span>`;
}
export function renderGriefInbox(board, state, composer, remainderCard, onRest) {
    board.innerHTML = "";
    board.classList.remove("gl-mode");
    const rems = state.remainders || [];
    const { open, confirmed, rested } = partitionByRest(rems);
    const openCount = open.length;
    const metabolized = metabolizedCount(state.remainderStats);
    const head = document.createElement("div");
    head.className = "grief-inbox-head";
    head.innerHTML = inboxHeadHtml(openCount, metabolized);
    board.appendChild(head);
    const remLane = document.createElement("div");
    remLane.className = "lane lane-remainder";
    remLane.innerHTML = laneHeadHtml(openCount);
    const cardsWrap = document.createElement("div");
    cardsWrap.className = "cards";
    cardsWrap.appendChild(composer());
    if (!open.length) {
        const e = document.createElement("div");
        e.className = "empty";
        e.textContent = "— no open misses —";
        cardsWrap.appendChild(e);
    }
    else {
        groupByReporter(open).forEach(([reporter, group]) => {
            const sub = document.createElement("div");
            sub.className = "gi-group-head";
            sub.innerHTML = groupHeadHtml(reporter, group.length);
            cardsWrap.appendChild(sub);
            group.forEach((rem) => cardsWrap.appendChild(remainderCard(rem)));
        });
    }
    remLane.appendChild(cardsWrap);
    board.appendChild(remLane);
    if (confirmed.length && onRest) {
        const readyLane = document.createElement("div");
        readyLane.className = "lane lane-remainder gi-ready-section";
        readyLane.innerHTML = readyToRestHeadHtml(confirmed.length);
        const readyWrap = document.createElement("div");
        readyWrap.className = "cards gi-ready-cards";
        confirmed.forEach((rem) => {
            const card = document.createElement("div");
            card.innerHTML = readyToRestHtml(rem);
            const el = card.firstElementChild ?? card;
            const btn = el.querySelector?.(".gi-rest-btn");
            if (btn)
                btn.onclick = () => onRest(rem.slug);
            readyWrap.appendChild(el);
        });
        readyLane.appendChild(readyWrap);
        board.appendChild(readyLane);
    }
    if (rested.length) {
        const restedLane = document.createElement("details");
        restedLane.className = "lane lane-remainder gi-rested-section";
        const summary = document.createElement("summary");
        summary.innerHTML = restedSectionHeadHtml(rested.length);
        restedLane.appendChild(summary);
        const restedWrap = document.createElement("div");
        restedWrap.className = "cards gi-rested-cards";
        rested.forEach((rem) => {
            const card = document.createElement("div");
            card.innerHTML = restedRemainderHtml(rem);
            restedWrap.appendChild(card.firstElementChild ?? card);
        });
        restedLane.appendChild(restedWrap);
        board.appendChild(restedLane);
    }
}
// ── helpers ──────────────────────────────────────────────────────────────────
function fmtDate(iso) {
    if (!iso)
        return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime()))
        return iso;
    return `${d.getMonth() + 1}/${d.getDate()}`;
}
function firstSentence(text) {
    const m = text.match(/^[^.!?]+[.!?]/);
    return m ? m[0].trim() : (text.length > 120 ? text.slice(0, 120) + "…" : text);
}
function glanceName(item) {
    const sn = (item.short_name || "").trim();
    if (sn)
        return sn;
    return item.content.length > 50 ? item.content.slice(0, 50) + "…" : item.content;
}
// ── THE LEDGER RENDER ─────────────────────────────────────────────────────────
export function renderLedger(board, data, deps) {
    board.innerHTML = "";
    board.classList.add("gl-mode");
    // collect all items in order: ready → fresh → deep → records
    const allItems = [
        ...data.groups.ready.map((item) => ({ item, group: "ready" })),
        ...data.groups.fresh.map((item) => ({ item, group: "fresh" })),
        ...data.groups.deep.map((item) => ({ item, group: "deep" })),
        ...data.groups.records.map((item) => ({ item, group: "records" })),
    ];
    let selectedIdx = allItems.length > 0 ? 0 : -1;
    // ── BAND METER ──────────────────────────────────────────────────────────────
    const band = data.band;
    const ratio = band.ratio;
    const inBand = ratio >= 1 / Math.E && ratio <= Math.E;
    const bandEl = document.createElement("div");
    bandEl.className = "gl-band-meter";
    const ratioStr = isFinite(ratio) ? ratio.toFixed(2) : "—";
    const ratioColor = inBand ? "var(--phase-salt, #61bd4f)" : "var(--phase-fluid, #ffab4a)";
    bandEl.innerHTML =
        `today: <b>${band.hits_today} hits</b> · ${band.griefs_today} griefs · band `
            + `<b style="color:${ratioColor}">${ratioStr}${inBand ? " ✓" : " !"}</b>`;
    board.appendChild(bandEl);
    // ── TWO-PANE LAYOUT ─────────────────────────────────────────────────────────
    const panes = document.createElement("div");
    panes.className = "gl-panes";
    const leftPane = document.createElement("div");
    leftPane.className = "gl-left";
    const rightPane = document.createElement("div");
    rightPane.className = "gl-right";
    panes.appendChild(leftPane);
    panes.appendChild(rightPane);
    board.appendChild(panes);
    // ── LEFT PANE: grouped glance list ──────────────────────────────────────────
    function renderLeft() {
        leftPane.innerHTML = "";
        const renderGroup = (label, items, group, globalOffset) => {
            if (!items.length && group !== "records")
                return;
            const hd = document.createElement("div");
            hd.className = "gl-group-head";
            hd.textContent = `${label} (${items.length})`;
            leftPane.appendChild(hd);
            items.forEach((item, i) => {
                const globalI = globalOffset + i;
                const row = document.createElement("div");
                row.className = "gl-row" + (globalI === selectedIdx ? " gl-row-sel" : "");
                row.dataset["idx"] = String(globalI);
                const name = document.createElement("span");
                name.className = "gl-name";
                name.textContent = glanceName(item);
                row.appendChild(name);
                const meta = document.createElement("span");
                meta.className = "gl-meta";
                const parts = [];
                if (item.reported_at)
                    parts.push(fmtDate(item.reported_at));
                if (item.reported_by)
                    parts.push(item.reported_by);
                if (item.confirmed_by)
                    parts.push("hit vouches");
                meta.textContent = parts.join(" · ");
                row.appendChild(meta);
                row.onclick = () => { selectedIdx = globalI; renderLeft(); renderRight(); };
                leftPane.appendChild(row);
            });
        };
        let offset = 0;
        renderGroup("Confirmed, ready", data.groups.ready, "ready", offset);
        offset += data.groups.ready.length;
        renderGroup("Fresh", data.groups.fresh, "fresh", offset);
        offset += data.groups.fresh.length;
        renderGroup("Deep", data.groups.deep, "deep", offset);
        offset += data.groups.deep.length;
        // records shelf (folded)
        const shelf = document.createElement("div");
        shelf.className = "gl-shelf";
        const recCount = data.groups.records.length;
        shelf.innerHTML = `▸ records — just true (${recCount}) · awaiting the salt-record read`;
        leftPane.appendChild(shelf);
    }
    // ── RIGHT PANE: story sentence + full content + verbs ──────────────────────
    function renderRight() {
        rightPane.innerHTML = "";
        if (selectedIdx < 0 || selectedIdx >= allItems.length) {
            rightPane.innerHTML = `<div class="gl-empty">— select a grief to read it —</div>`;
            return;
        }
        const entry = allItems[selectedIdx];
        if (!entry) {
            rightPane.innerHTML = `<div class="gl-empty">— select a grief to read it —</div>`;
            return;
        }
        const { item } = entry;
        // load lineage asynchronously
        rightPane.innerHTML = `<div class="gl-loading">reading lineage…</div>`;
        deps.api(`/remainders/${item.slug}/lineage`)
            .then((raw) => {
            if (rightPane.dataset["slug"] !== item.slug)
                return; // a different grief was selected meanwhile
            buildDetail(item, raw);
        })
            .catch(() => {
            buildDetail(item, null);
        });
        rightPane.dataset["slug"] = item.slug;
    }
    function buildDetail(item, lineage) {
        rightPane.innerHTML = "";
        rightPane.dataset["slug"] = item.slug;
        // RIBBON (collapsed chips) — only when lineage has a story or hit
        const hasDivided = lineage?.divided_into;
        const firstHit = (lineage?.hits || [])[0];
        if (hasDivided || firstHit) {
            const ribbon = document.createElement("div");
            ribbon.className = "gl-ribbon";
            const missChip = document.createElement("span");
            missChip.className = "gl-rb gl-rb-miss";
            missChip.textContent = `miss · ${fmtDate(item.reported_at)}`;
            ribbon.appendChild(missChip);
            if (hasDivided) {
                const arrow = document.createElement("span");
                arrow.className = "gl-arrow";
                arrow.textContent = " → ";
                ribbon.appendChild(arrow);
                const storyChip = document.createElement("span");
                storyChip.className = "gl-rb gl-rb-story";
                storyChip.textContent = glanceName(hasDivided);
                ribbon.appendChild(storyChip);
            }
            if (firstHit) {
                const arrow2 = document.createElement("span");
                arrow2.className = "gl-arrow";
                arrow2.textContent = " → ";
                ribbon.appendChild(arrow2);
                const hitChip = document.createElement("span");
                hitChip.className = "gl-rb gl-rb-hit";
                const hitName = (firstHit.short_name || "").trim()
                    || (firstHit.content ? firstSentence(firstHit.content) : "✓ hit");
                hitChip.textContent = `✓ ${hitName}`;
                ribbon.appendChild(hitChip);
            }
            rightPane.appendChild(ribbon);
        }
        // TITLE
        const title = document.createElement("div");
        title.className = "gl-title";
        title.textContent = glanceName(item);
        rightPane.appendChild(title);
        // STORY SENTENCE (Q2-C)
        const prose = document.createElement("div");
        prose.className = "gl-prose";
        prose.appendChild(buildStorySentence(item, lineage));
        rightPane.appendChild(prose);
        // FULL CONTENT (scrollable, pre-wrap)
        const fullWrap = document.createElement("div");
        fullWrap.className = "gl-full-content";
        fullWrap.textContent = item.content;
        rightPane.appendChild(fullWrap);
        // VERBS ROW
        rightPane.appendChild(buildVerbsRow(item, deps));
    }
    function buildStorySentence(item, lineage) {
        const frag = document.createDocumentFragment();
        const add = (text, cls) => {
            if (!text)
                return;
            if (cls) {
                const s = document.createElement("span");
                s.className = cls;
                s.textContent = text;
                frag.appendChild(s);
            }
            else {
                frag.appendChild(document.createTextNode(text));
            }
        };
        // "Felt by {reported_by} on {date} — {first sentence}."
        add("Felt by ");
        add(item.reported_by || "someone", "gl-who");
        add(` on ${fmtDate(item.reported_at)}`);
        if (item.content) {
            add(" — ");
            add(firstSentence(item.content));
        }
        if (lineage?.divided_into) {
            const div = lineage.divided_into;
            add(` ${glanceName(div)}`, "gl-who");
            add(` divided into it`);
            if (div.reported_at)
                add(` on ${fmtDate(div.reported_at)}`);
            add(".");
        }
        const firstHit = (lineage?.hits || [])[0];
        if (firstHit) {
            add(" ");
            add("A hit vouches", "gl-joy");
            const hitText = (firstHit.content || "").trim();
            if (hitText) {
                add(`: "${firstSentence(hitText)}"`);
            }
            else if (firstHit.short_name) {
                add(`: ${firstHit.short_name}`);
            }
            add(".");
        }
        // thin data fallback — if no lineage at all, show plain fields
        if (!lineage) {
            if (item.reported_by)
                add(` Reported by ${item.reported_by}.`);
            if (item.confirmed_by) {
                add(" ");
                add("A hit confirms it.", "gl-joy");
            }
        }
        return frag;
    }
    // ── VERBS ROW ────────────────────────────────────────────────────────────────
    function buildVerbsRow(item, _deps) {
        const row = document.createElement("div");
        row.className = "gl-verbs";
        // [rest into…] — THE OFFERING: fetch candidates, render with why-chips,
        // top preselected, Enter commits. 404 degrades to the existing type-to-filter.
        // SCOPE WALL: standup Blocked picker and re-aim get the offering in the next
        // iteration — hook at buildVerbsRow calls for those two verbs.
        const restBtn = document.createElement("button");
        restBtn.className = "gl-verb gl-verb-rest";
        restBtn.textContent = "rest into…";
        row.appendChild(restBtn);
        let pickerOpen = false;
        let pickerEl = null;
        const doResolve = async (value) => {
            pickerEl?.remove();
            pickerOpen = false;
            pickerEl = null;
            try {
                await _deps.api(`/remainders/${item.slug}/resolve`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ into_slug: value }),
                });
                _deps.onMutate();
            }
            catch (e) {
                showVerbErr(row, `couldn't rest: ${String(e)}`);
            }
        };
        const openFallbackPicker = () => {
            const options = _deps.restOptions();
            pickerEl = buildPicker(options, doResolve);
            row.parentElement.insertBefore(pickerEl, row.nextSibling);
            pickerEl.querySelector(".gl-pick-input")?.focus();
        };
        restBtn.onclick = () => {
            if (pickerOpen && pickerEl) {
                pickerEl.remove();
                pickerOpen = false;
                pickerEl = null;
                return;
            }
            pickerOpen = true;
            // show a loading placeholder while fetching
            pickerEl = document.createElement("div");
            pickerEl.className = "gl-pick-wrap pk-loading";
            pickerEl.textContent = "finding resting places…";
            row.parentElement.insertBefore(pickerEl, row.nextSibling);
            _deps.api(`/remainders/${item.slug}/rest-candidates`)
                .then((raw) => {
                if (!pickerOpen)
                    return; // cancelled while loading
                pickerEl?.remove();
                const res = raw;
                const candidates = res?.candidates || [];
                // the offering always renders: with no candidates the make-row leads —
                // grief usually needs a place that doesn't exist yet (rem-the-deeper-miss-hallie-6-10)
                pickerEl = buildOffering(candidates, doResolve, _deps, item);
                row.parentElement.insertBefore(pickerEl, row.nextSibling);
                // focus first: the offering preselects top, so focus the panel
                pickerEl.querySelector(".pk-offer-sel")?.focus();
            })
                .catch((e) => {
                if (!pickerOpen)
                    return;
                pickerEl?.remove();
                // 404 → degrade honestly to type-to-filter
                const msg = String(e);
                if (msg.includes("404") || msg.includes("Not Found")) {
                    openFallbackPicker();
                }
                else {
                    // other error: degrade + quiet note
                    const options = _deps.restOptions();
                    pickerEl = buildPicker(options, doResolve);
                    row.parentElement.insertBefore(pickerEl, row.nextSibling);
                    pickerEl.querySelector(".gl-pick-input")?.focus();
                }
            });
        };
        // [not-this] — small inline why-input + by from identity chip
        const notBtn = document.createElement("button");
        notBtn.className = "gl-verb gl-verb-not";
        notBtn.textContent = "not-this";
        row.appendChild(notBtn);
        let notFormEl = null;
        notBtn.onclick = () => {
            if (notFormEl) {
                notFormEl.remove();
                notFormEl = null;
                return;
            }
            notFormEl = buildNotThisForm(item, _deps, row, () => { notFormEl = null; });
            row.parentElement.insertBefore(notFormEl, row.nextSibling);
            notFormEl.querySelector(".gl-not-why")?.focus();
        };
        // [🌙 defer]
        const deferBtn = document.createElement("button");
        deferBtn.className = "gl-verb";
        deferBtn.textContent = "🌙 defer";
        deferBtn.onclick = async () => {
            try {
                await _deps.api(`/remainders/${item.slug}/defer`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({}),
                });
                _deps.onMutate();
            }
            catch (e) {
                showVerbErr(row, `defer failed: ${String(e)}`);
            }
        };
        row.appendChild(deferBtn);
        // [⤴ re-aim] — promote door with kind picker + short_name
        const aimBtn = document.createElement("button");
        aimBtn.className = "gl-verb";
        aimBtn.textContent = "⤴ re-aim";
        row.appendChild(aimBtn);
        let aimFormEl = null;
        aimBtn.onclick = () => {
            if (aimFormEl) {
                aimFormEl.remove();
                aimFormEl = null;
                return;
            }
            aimFormEl = buildReAimForm(item, _deps, row, () => { aimFormEl = null; });
            row.parentElement.insertBefore(aimFormEl, row.nextSibling);
        };
        return row;
    }
    // ── type-to-filter picker (su-pick pattern, second home) ─────────────────────
    function buildPicker(options, onPick, emptyNote) {
        const wrap = document.createElement("div");
        wrap.className = "gl-pick-wrap";
        const note = emptyNote
            ? `<div class="pk-empty-note">${escapeHtml(emptyNote)}</div>`
            : "";
        wrap.innerHTML =
            note
                + `<input class="gl-pick-input" type="text" placeholder="none of these — type to search all…" autocomplete="off">`
                + `<div class="gl-pick-list"></div>`;
        const input = wrap.querySelector(".gl-pick-input");
        const list = wrap.querySelector(".gl-pick-list");
        let activeIdx = -1;
        const MAX_ROWS = 12;
        const renderList = (query) => {
            const q = query.trim().toLowerCase();
            const matched = q
                ? options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
                : options;
            const rows = matched.slice(0, MAX_ROWS);
            activeIdx = -1;
            if (!rows.length) {
                list.innerHTML = `<div class="gl-pick-empty">no match — keep typing</div>`;
            }
            else {
                list.innerHTML = rows.map((o, i) => `<div class="gl-pick-row" data-value="${escapeHtml(o.value)}" data-idx="${i}">`
                    + `${escapeHtml(o.label.length > 60 ? o.label.slice(0, 57) + "…" : o.label)}`
                    + `</div>`).join("");
                list.querySelectorAll(".gl-pick-row").forEach((row) => {
                    row.addEventListener("mousedown", (e) => {
                        e.preventDefault();
                        onPick(row.dataset["value"] || "");
                    });
                });
            }
        };
        const moveCursor = (delta) => {
            const rows = list.querySelectorAll(".gl-pick-row");
            if (!rows.length)
                return;
            rows[activeIdx]?.classList.remove("gl-pick-active");
            activeIdx = Math.max(0, Math.min(rows.length - 1, activeIdx + delta));
            rows[activeIdx]?.classList.add("gl-pick-active");
            rows[activeIdx]?.scrollIntoView({ block: "nearest" });
        };
        input.oninput = () => renderList(input.value);
        input.onkeydown = (e) => {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                moveCursor(1);
            }
            else if (e.key === "ArrowUp") {
                e.preventDefault();
                moveCursor(-1);
            }
            else if (e.key === "Enter") {
                e.preventDefault();
                const active = list.querySelector(".gl-pick-active");
                if (active)
                    onPick(active.dataset["value"] || "");
            }
            else if (e.key === "Escape") {
                wrap.remove();
            }
        };
        renderList("");
        return wrap;
    }
    // ── THE OFFERING (muslin option A) ────────────────────────────────────────────
    // Ranked candidates with why-chips, top preselected, Enter commits,
    // type-to-search beneath as refinement. Arrow keys move through offers then typebar.
    // flip a miss toward its aim: strip the report-markers so the title starts at the matter
    function deriveAimSeed(grief) {
        const strip = (t) => t.replace(/^\s*(MISS|UAT( BUG)?|JANK|HAMARTIA|FINDING|BUG|NOTE|DESIGN[ A-Z]*|LANDING|CORRECTION|POINTER|QUIBBLE|OBS[A-Z ]*)\b[^:—-]*[:—-]\s*/i, "")
            .replace(/^\s*\(([^)]*)\)\s*/, "")
            .trim();
        const firstSentence = (t) => (t.split(/(?<=[.!?])\s/)[0] || t).slice(0, 140);
        const name = strip(grief.short_name || "").slice(0, 60) || firstSentence(strip(grief.content)).slice(0, 60);
        const title = firstSentence(strip(grief.content)) || name;
        return { title, name };
    }
    function buildOffering(candidates, onPick, deps, grief) {
        const wrap = document.createElement("div");
        wrap.className = "gl-pick-wrap pk-offering";
        // offer rows section
        const offerSection = document.createElement("div");
        offerSection.className = "pk-offer-section";
        wrap.appendChild(offerSection);
        // fallback search (type-to-filter beneath)
        const searchLabel = document.createElement("div");
        searchLabel.className = "pk-search-label";
        searchLabel.textContent = "none of these — type to search all…";
        wrap.appendChild(searchLabel);
        const searchInput = document.createElement("input");
        searchInput.className = "gl-pick-input pk-search-input";
        searchInput.type = "text";
        searchInput.placeholder = "search all stories…";
        searchInput.autocomplete = "off";
        wrap.appendChild(searchInput);
        const searchList = document.createElement("div");
        searchList.className = "gl-pick-list pk-search-list";
        searchList.style.display = "none";
        wrap.appendChild(searchList);
        // build offer rows
        let selectedOfferIdx = 0; // top preselected
        const offerEls = [];
        const renderOffers = () => {
            offerSection.innerHTML = "";
            offerEls.length = 0;
            candidates.forEach((c, i) => {
                const row = document.createElement("div");
                row.className = "pk-offer" + (i === selectedOfferIdx ? " pk-offer-sel" : "");
                row.tabIndex = -1;
                row.dataset["slug"] = c.slug;
                // is-strong-pointer chip: "already gathers this miss" → strong/green; others soft-blue
                const isStrong = c.why.toLowerCase().includes("already gathers")
                    || c.why.toLowerCase().includes("gathers this miss")
                    || c.score >= 0.8;
                const chip = document.createElement("span");
                chip.className = "pk-why" + (isStrong ? " pk-why-strong" : " pk-why-soft");
                chip.textContent = c.why || "related";
                chip.title = c.why;
                const nameEl = document.createElement("span");
                nameEl.className = "pk-offer-name";
                nameEl.textContent = c.short_name || c.content_clip || c.slug;
                row.appendChild(nameEl);
                row.appendChild(chip);
                row.addEventListener("mousedown", (e) => {
                    e.preventDefault();
                    onPick(c.slug);
                });
                row.addEventListener("focus", () => {
                    selectedOfferIdx = i;
                    highlightOffers();
                });
                offerSection.appendChild(row);
                offerEls.push(row);
            });
            // the standing offer: grief usually needs a place that doesn't exist yet.
            // promote IS rest — the story is born already gathering this miss.
            const makeRow = document.createElement("div");
            makeRow.className = "pk-offer pk-offer-make" + (candidates.length === 0 ? " pk-offer-sel" : "");
            makeRow.tabIndex = -1;
            const mkName = document.createElement("span");
            mkName.className = "pk-offer-name";
            mkName.textContent = "✛ make the story this becomes…";
            const mkChip = document.createElement("span");
            mkChip.className = "pk-why pk-why-make";
            mkChip.textContent = "born from this grief";
            makeRow.appendChild(mkName);
            makeRow.appendChild(mkChip);
            makeRow.addEventListener("mousedown", (e) => { e.preventDefault(); openMakeForm(); });
            makeRow.addEventListener("focus", () => { selectedOfferIdx = candidates.length; highlightOffers(); });
            offerSection.appendChild(makeRow);
            offerEls.push(makeRow);
        };
        const openMakeForm = () => {
            const seed = deriveAimSeed(grief);
            wrap.innerHTML = "";
            const form = document.createElement("div");
            form.className = "pk-make-form";
            const kindRow = document.createElement("div");
            kindRow.className = "pk-make-kinds";
            let kind = "story";
            const kindBtns = [];
            for (const k of ["story", "bugfix"]) {
                const b = document.createElement("button");
                b.className = "pk-make-kind" + (k === kind ? " active" : "");
                b.textContent = k === "story" ? "a new clarity" : "a fix";
                b.onclick = () => { kind = k; kindBtns.forEach((x, j) => x.classList.toggle("active", ["story", "bugfix"][j] === k)); };
                kindBtns.push(b);
                kindRow.appendChild(b);
            }
            const nameIn = document.createElement("input");
            nameIn.className = "pk-make-name";
            nameIn.placeholder = "its name (the glance)";
            nameIn.value = seed.name;
            const titleIn = document.createElement("textarea");
            titleIn.className = "pk-make-title";
            titleIn.placeholder = "what it becomes — the aim the miss was pointing at";
            titleIn.value = seed.title;
            titleIn.rows = 3;
            const btnRow = document.createElement("div");
            btnRow.className = "pk-make-btns";
            const goBtn = document.createElement("button");
            goBtn.className = "pk-make-go";
            goBtn.textContent = "✛ make it — the grief rests into it";
            const backBtn = document.createElement("button");
            backBtn.className = "pk-make-back";
            backBtn.textContent = "back";
            const errEl = document.createElement("div");
            errEl.className = "pk-make-err";
            backBtn.onclick = () => { wrap.innerHTML = ""; rebuildOffering(); };
            goBtn.onclick = async () => {
                if (!titleIn.value.trim()) {
                    titleIn.focus();
                    return;
                }
                goBtn.disabled = true;
                try {
                    await deps.api(`/remainders/${grief.slug}/promote`, {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({ kind, title: titleIn.value.trim(),
                            short_name: nameIn.value.trim() || null }),
                    });
                    deps.onMutate();
                }
                catch (e) {
                    goBtn.disabled = false;
                    errEl.textContent = `couldn't make it: ${String(e)}`;
                }
            };
            btnRow.appendChild(goBtn);
            btnRow.appendChild(backBtn);
            form.appendChild(kindRow);
            form.appendChild(nameIn);
            form.appendChild(titleIn);
            form.appendChild(btnRow);
            form.appendChild(errEl);
            wrap.appendChild(form);
            nameIn.focus();
            nameIn.select();
        };
        const rebuildOffering = () => {
            wrap.appendChild(offerSection);
            wrap.appendChild(searchLabel);
            wrap.appendChild(searchInput);
            wrap.appendChild(searchList);
            renderOffers();
        };
        const highlightOffers = () => {
            offerEls.forEach((el, i) => {
                el.classList.toggle("pk-offer-sel", i === selectedOfferIdx);
            });
        };
        renderOffers();
        // ── search-beneath (filter mode) ──────────────────────────────────────────
        const allOptions = deps.restOptions();
        let searchActiveIdx = -1;
        const MAX_SEARCH = 12;
        const renderSearch = (query) => {
            if (!query.trim()) {
                searchList.style.display = "none";
                searchList.innerHTML = "";
                offerSection.style.display = "";
                searchLabel.style.display = "";
                return;
            }
            // switch to filter-mode: hide offer rows, show search list
            offerSection.style.display = "none";
            searchLabel.style.display = "none";
            searchList.style.display = "";
            const q = query.trim().toLowerCase();
            const matched = allOptions.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)).slice(0, MAX_SEARCH);
            searchActiveIdx = -1;
            if (!matched.length) {
                searchList.innerHTML = `<div class="gl-pick-empty">no match — keep typing</div>`;
            }
            else {
                searchList.innerHTML = matched.map((o, i) => `<div class="gl-pick-row" data-value="${escapeHtml(o.value)}" data-idx="${i}">`
                    + `${escapeHtml(o.label.length > 60 ? o.label.slice(0, 57) + "…" : o.label)}`
                    + `</div>`).join("");
                searchList.querySelectorAll(".gl-pick-row").forEach((row) => {
                    row.addEventListener("mousedown", (e) => {
                        e.preventDefault();
                        onPick(row.dataset["value"] || "");
                    });
                });
            }
        };
        const moveSearchCursor = (delta) => {
            const rows = searchList.querySelectorAll(".gl-pick-row");
            if (!rows.length)
                return;
            rows[searchActiveIdx]?.classList.remove("gl-pick-active");
            searchActiveIdx = Math.max(0, Math.min(rows.length - 1, searchActiveIdx + delta));
            rows[searchActiveIdx]?.classList.add("gl-pick-active");
            rows[searchActiveIdx]?.scrollIntoView({ block: "nearest" });
        };
        searchInput.oninput = () => renderSearch(searchInput.value);
        // ── keyboard: arrow through offers → into typebar, Escape cancels ─────────
        wrap.addEventListener("keydown", (e) => {
            const inSearch = document.activeElement === searchInput;
            const searchVisible = searchList.style.display !== "none";
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                wrap.remove();
                return;
            }
            if (inSearch) {
                if (searchVisible) {
                    if (e.key === "ArrowDown") {
                        e.preventDefault();
                        moveSearchCursor(1);
                    }
                    else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        moveSearchCursor(-1);
                    }
                    else if (e.key === "Enter") {
                        e.preventDefault();
                        const active = searchList.querySelector(".gl-pick-active");
                        if (active)
                            onPick(active.dataset["value"] || "");
                    }
                }
                // if search is empty, ArrowUp could go back to offers
                if (!searchVisible && e.key === "ArrowUp") {
                    e.preventDefault();
                    searchInput.blur();
                    selectedOfferIdx = Math.max(0, candidates.length - 1);
                    highlightOffers();
                    offerEls[selectedOfferIdx]?.focus();
                }
                return;
            }
            // focus is on an offer row or within offer section
            if (e.key === "ArrowDown") {
                e.preventDefault();
                if (selectedOfferIdx < offerEls.length - 1) {
                    selectedOfferIdx++;
                    highlightOffers();
                    offerEls[selectedOfferIdx]?.focus();
                }
                else {
                    // move into typebar
                    searchInput.focus();
                }
            }
            else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (selectedOfferIdx > 0) {
                    selectedOfferIdx--;
                    highlightOffers();
                    offerEls[selectedOfferIdx]?.focus();
                }
            }
            else if (e.key === "Enter") {
                e.preventDefault();
                const c = candidates[selectedOfferIdx];
                if (c)
                    onPick(c.slug);
                else
                    openMakeForm(); // the make-row sits past the candidates
            }
        });
        return wrap;
    }
    // ── not-this form ─────────────────────────────────────────────────────────────
    function buildNotThisForm(item, _deps, _row, onClose) {
        const wrap = document.createElement("div");
        wrap.className = "gl-not-form";
        wrap.innerHTML =
            `<input class="gl-not-why" type="text" placeholder="why not-this? (one felt line)" autocomplete="off">`
                + `<button class="gl-not-confirm" style="background:var(--remainder,#de350b);color:#fff;border:none;border-radius:4px;padding:3px 12px;cursor:pointer;font-weight:600">confirm not-this</button>`
                + `<button class="gl-not-cancel" style="background:none;border:none;color:var(--ink-soft);cursor:pointer">cancel</button>`;
        wrap.querySelector(".gl-not-cancel").onclick = () => {
            wrap.remove();
            onClose();
        };
        wrap.querySelector(".gl-not-confirm").onclick = async () => {
            const why = wrap.querySelector(".gl-not-why").value.trim();
            if (!why) {
                wrap.querySelector(".gl-not-why").focus();
                return;
            }
            const by = await _deps.requireSigner();
            if (!by)
                return;
            try {
                await _deps.api(`/remainders/${item.slug}/not-this`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ why, by }),
                });
                wrap.remove();
                onClose();
                _deps.onMutate();
            }
            catch (e) {
                showVerbErr(_row, `not-this failed: ${String(e)}`);
            }
        };
        return wrap;
    }
    // ── re-aim form ────────────────────────────────────────────────────────────────
    function buildReAimForm(item, _deps, _row, onClose) {
        const wrap = document.createElement("div");
        wrap.className = "gl-reaim-form";
        wrap.innerHTML =
            `<select class="gl-reaim-kind">`
                + `<option value="bugfix">bugfix</option>`
                + `<option value="story">story</option>`
                + `</select>`
                + `<input class="gl-reaim-name" type="text" placeholder="short name for the new story (optional)" autocomplete="off">`
                + `<button class="gl-reaim-confirm">⤴ promote</button>`
                + `<button class="gl-reaim-cancel" style="background:none;border:none;color:var(--ink-soft);cursor:pointer">cancel</button>`;
        wrap.querySelector(".gl-reaim-cancel").onclick = () => {
            wrap.remove();
            onClose();
        };
        wrap.querySelector(".gl-reaim-confirm").onclick = async () => {
            const kind = wrap.querySelector(".gl-reaim-kind").value;
            const short_name = wrap.querySelector(".gl-reaim-name").value.trim() || null;
            try {
                await _deps.api(`/remainders/${item.slug}/promote`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ kind, ...(short_name ? { short_name } : {}) }),
                });
                wrap.remove();
                onClose();
                _deps.onMutate();
            }
            catch (e) {
                showVerbErr(_row, `promote failed: ${String(e)}`);
            }
        };
        return wrap;
    }
    function showVerbErr(row, msg) {
        let errEl = row.querySelector(".gl-verb-err");
        if (!errEl) {
            errEl = document.createElement("div");
            errEl.className = "gl-verb-err";
            row.appendChild(errEl);
        }
        errEl.textContent = msg;
        setTimeout(() => errEl?.remove(), 5000);
    }
    // ── keyboard: up/down moves selection, enter focuses first verb ──────────────
    const keyHandler = (e) => {
        const total = allItems.length;
        if (!total)
            return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const delta = e.key === "ArrowDown" ? 1 : -1;
            selectedIdx = Math.max(0, Math.min(total - 1, selectedIdx + delta));
            renderLeft();
            renderRight();
        }
        else if (e.key === "Enter") {
            const firstVerb = rightPane.querySelector(".gl-verb");
            if (firstVerb) {
                e.preventDefault();
                firstVerb.focus();
            }
        }
    };
    // remove old handler if re-rendering
    board.__glKeyHandler && document.removeEventListener("keydown", board.__glKeyHandler);
    board.__glKeyHandler = keyHandler;
    document.addEventListener("keydown", keyHandler);
    // initial render
    renderLeft();
    renderRight();
}
window.PenelopeGriefInbox = {
    render: renderGriefInbox,
    renderLedger,
};
//# sourceMappingURL=grief-inbox.js.map