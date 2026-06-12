/* penelope-common.js — the shared organs of the live pages.
   Plain script; everything hangs off window.PenelopeCommon.
   Extracted 2026-06-12 from mail.html (the canon) for ledger.html / walk.html /
   plans.html. Strangler-style: the module grows organ by organ; pages guard
   with `const C = window.PenelopeCommon || null` and a fallback.

   DRIFT RESOLUTIONS (each names the drift it resolves):

   - THREE ERAS OF PEND ran simultaneously: the ledger kept the retired
     six-second countdown with NO undo door and NO flush-on-overlap (a second
     gesture could lose the first write); the walk and the plans kept
     countdown + flush; the mail writes at once with a REAL /take-back door
     (her ruling 6/12: "we have a full event log, we can just put the old
     state back" — the countdown retires; undo works later too).
     CANONICAL: the mail's. pend(label, door, undoOf, after, onLocalUndo) —
     immediate write; undoOf(responseJson, me) shapes the /take-back body;
     gestures without one just speak; the read after the write IS the
     verification. The walk's local undo (restoring marks and trail when a
     write is taken back) survives as the onLocalUndo hook.

   - THE ?as= FORGERY: only the mail honored the visiting glass — on the
     ledger, the walk and the plans a visitor's gestures signed as the
     resident, because localStorage is origin-wide
     (rem-design-cut-hallie-6-12-fafo). CANONICAL: VISITOR is read from ?as=
     here, once, for every page; whoAmI and viewKey resolve through it.
     The eyes you borrow are session-only; the hands stay yours.

   - FOUR FEEDBACK HOMES: the ledger spoke in the row's word, the walk in
     #pendbar, the plans in the detail pane's pendrow, the mail in #snack.
     CANONICAL: the snackbar — one consistent home for the word on the last
     gesture, wherever it happened (her 14:13). renderSnack manages a #snack
     element (and its style) it creates if the page didn't bring one.

   - KEYS: the localStorage names were string literals scattered across four
     files. The module owns them now: penelope.who, penelope.pins,
     penelope.draft.* (KEYS.draft is the prefix).
*/
window.PenelopeCommon = (function () {
  const KEYS = { who: 'penelope.who', pins: 'penelope.pins', draft: 'penelope.draft.' };

  // THE VISITING GLASS (6/12): ?as=fable lets another pair of hands work a
  // glass in their OWN name — without this, every visiting gesture would sign
  // as the resident. Loud banner stays the page's job; the signing is ours.
  const VISITOR = (new URLSearchParams(location.search).get('as') || '')
    .trim().toLowerCase() || null;

  // who is at the page (ask once, remember — the r96 identity pattern)
  function whoAmI(cb) {
    if (VISITOR) return cb(VISITOR);
    const w = localStorage.getItem(KEYS.who);
    if (w) return cb(w);
    const v = prompt('who are you? (first name)');
    if (!v || !v.trim()) return;
    localStorage.setItem(KEYS.who, v.trim().toLowerCase());
    cb(v.trim().toLowerCase());
  }
  // the reading identity — who the page shows "needs you" to. The mail layers
  // its borrowed eyes (S.viewAs) on top in its own viewKey; this is the base.
  function viewKey() { return VISITOR || localStorage.getItem(KEYS.who); }

  const POST = (path, body) => fetch(path, { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  // ── the write lands at once; ↩ take it back is a REAL door ──────────────
  // The module keeps the pending state (the mail's S.pending, adapted).
  // Pages register their hooks: onRender(fn) re-paints the page around the
  // snack; onReload(fn) is the page's load() — the read after the write IS
  // the verification.
  let pending = null;
  let renderFn = function () {};
  let reloadFn = null;
  function onRender(fn) { renderFn = fn; }
  function onReload(fn) { reloadFn = fn; }
  function renderHere() { renderFn(); renderSnack(); }
  async function reload() { if (reloadFn) await reloadFn(); else renderHere(); }

  // the snackbar: one consistent home for the word on the last gesture (her
  // 14:13). If the page brought its own #snack (the mail), we use it; if not,
  // we lay the element and its dress ourselves — pages get it for free.
  const SNACK_CSS = `
#snack { position: fixed; bottom: 14px; left: 50%; transform: translateX(-50%);
  z-index: 50; background: var(--rail, #0b0f16); border: 1px solid var(--faint, #2a3242);
  border-radius: 6px; padding: 8px 14px; display: none; gap: 12px; align-items: center;
  font-size: 12.5px; color: var(--sight, #b9c6e8); box-shadow: 0 4px 18px rgba(0,0,0,.45);
  animation: snackrise .2s ease-out; max-width: 70vw; }
#snack.on { display: flex; }
#snack.err { color: #b5524a; }
#snack button { background: none; border: 1px solid var(--sight, #b9c6e8);
  color: var(--sight, #b9c6e8); border-radius: 4px; padding: 3px 12px; cursor: pointer;
  font-size: 12px; }
#snack .dismiss { border: none; color: var(--dim, #5a6373); padding: 0 2px; }
@keyframes snackrise { from { opacity: 0; transform: translate(-50%, 8px); } }`;
  function snackEl() {
    let el = document.getElementById('snack');
    if (el) return el;
    const st = document.createElement('style');
    st.id = 'penelope-snack-style'; st.textContent = SNACK_CSS;
    document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'snack';
    document.body.appendChild(el);
    return el;
  }
  function renderSnack() {
    const el = snackEl();
    el.innerHTML = ''; el.classList.remove('err');
    if (!pending) { el.classList.remove('on'); return; }
    el.classList.add('on');
    if (pending.err) el.classList.add('err');
    const w = document.createElement('span');
    w.textContent = pending.writing ? `${pending.label} · writing…` : pending.label;
    el.appendChild(w);
    if (pending.undoBody && !pending.writing) {
      const u = document.createElement('button'); u.textContent = '↩ take it back';
      u.onclick = takeBack; el.appendChild(u);
    }
    if (!pending.writing) {
      const x = document.createElement('button'); x.className = 'dismiss'; x.textContent = '×';
      x.onclick = () => { pending = null; renderSnack(); };
      el.appendChild(x);
    }
  }

  // undoOf(responseJson, me) shapes the /take-back body for this gesture;
  // after(json) runs on a landed write (the balk, the page's own bookkeeping);
  // onLocalUndo runs when a take-back succeeds (the walk's hook — restore
  // marks and trail to where the gesture found them).
  function pend(label, door, undoOf, after, onLocalUndo) {
    (async () => {
      pending = { label, writing: true }; renderHere();
      try {
        const res = await door();
        if (!res.ok) {
          const detail = (await res.json().catch(() => ({}))).detail || res.status;
          pending = { label: `didn’t take — ${JSON.stringify(detail).slice(0, 80)}`, spoke: true, err: true };
          renderHere(); setTimeout(() => { if (pending && pending.spoke && !pending.undoBody) { pending = null; renderHere(); } }, 6000);
          return;
        }
        const json = await res.json().catch(() => ({}));
        // the undo signs as the same hands that gestured — through whoAmI's
        // resolution (the visiting glass caught this path signing as the resident)
        const me = VISITOR || localStorage.getItem(KEYS.who);
        const undoBody = (undoOf && me) ? undoOf(json, me) : null;
        pending = { label, spoke: true, undoBody, onLocalUndo };
        if (after) after(json);
        await reload();   // the read after the write IS the verification
      } catch (e) {
        pending = { label: 'didn’t take — the graph is unreachable', spoke: true, err: true };
        renderHere();
      }
    })();
  }

  async function takeBack() {
    const p = pending;
    const u = p && p.undoBody;
    pending = null;
    if (!u) { renderHere(); return; }
    pending = { label: 'putting the old state back…', writing: true }; renderHere();
    const res = await POST('/take-back', u);
    if (res.ok) {
      pending = { label: 'taken back — the old state is back', spoke: true };
      if (p.onLocalUndo) p.onLocalUndo();
    } else {
      const detail = (await res.json().catch(() => ({}))).detail || res.status;
      pending = { label: `couldn’t take it back — ${JSON.stringify(detail).slice(0, 70)}`, spoke: true, err: true };
    }
    await reload();
  }

  const api = { POST, whoAmI, viewKey, VISITOR, pend, takeBack, renderSnack,
    KEYS, onRender, onReload };
  // the pending word is readable (pages that paint their own echo of it);
  // mutation stays in here.
  Object.defineProperty(api, 'pending', { get: () => pending });
  return api;
})();
