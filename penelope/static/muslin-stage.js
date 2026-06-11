/* muslin-stage.js — the shared horizon stage for the muslins.
   Plain script; everything hangs off window.MuslinStage.
   Extracted 2026-06-11 from muslin-the-horizon.html / muslin-first-light.html /
   muslin-the-reading.html. Load muslin-palette.css alongside — the stage
   assumes its vars (--star, --sight, --shadow…) and the twinkle keyframes.

   DRIFT RESOLUTIONS (each names the drift it resolves):

   - HAZE: the horizon kept it as an object ({slug: 'ct'|'nj'} — the values were
     never read, only truthiness); the reading kept a Set. CANONICAL: Set.
     Membership is the only question anyone asks of it; callers say HAZE.has(slug).

   - SEATS fallback: the horizon seated unfamiliar stars at
     [10 + hash%80, 12 + hash%18]; the reading at [10 + hash%80, 11 + hash%16].
     CANONICAL: 12 + hash%18 — the horizon's (the second fitting, the newest
     hand on the sky); it keeps strangers below the named field, above the haze.

   - SEATS table: the horizon's py values sit one to two ticks lower than the
     reading's (the second fitting pulled the horizon nearer and reseated the
     stars to match). CANONICAL: the horizon's table.

   - depthY: the horizon took (t, hy) and read the feet line from a page global;
     first light and the reading baked their feet lines into closures
     (FEET, H*0.62). CANONICAL: depthY(t, hy, H) — all three inputs explicit.
     hy is the horizon's y; H is the feet line, the y where t = 0 stands.

   - ground gradient: the reading's gnd stops drifted (0.3 / #10141c vs the
     horizon's 0.25 / #131720). CANONICAL: the horizon/first-light stops.

   - sky dust: counts and opacities drifted (36 @ .14 hash-seeded in the
     horizon, 30 @ .12 lcg-seeded in first light, 30 @ .13 in the reading).
     CANONICAL default: 36 dots at .14, hash-seeded; override via opts.dust.

   - star geometry: the horizon drew the pole at r 3.6 with a 15px halo and
     ±9 cross-arms, label at y−10, magnitude-scaled minors; the reading used
     3.4 / 13 / ±8 / y−9 and flat 2.1 minors. CANONICAL defaults: the
     horizon's; everything is overridable through drawStar's opts.
*/
window.MuslinStage = (function () {
  const NS = 'http://www.w3.org/2000/svg';

  let stage = null;
  // Remember the page's stage svg; el() falls back to it when no parent given.
  function setStage(svg) { stage = svg; return svg; }

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    (parent || stage).appendChild(e); return e;
  }
  function nice(slug) { return slug.replace(/^(sublime|sprint|story|bugfix)-/, '').replace(/-/g, ' '); }
  function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }

  // Depth → screen. t in [0,1]: 0 at your feet, 1 at the horizon.
  function depthY(t, hy, H) { return hy + (H - hy) * Math.pow(1 - t, 1.6); }
  function depthScale(t) { return 0.62 + (1 - t) * 0.72; }

  // Where the named stars sit, in percent of the viewport.
  const SEATS = {
    'sublime-the-good':                   [50,  8],
    'sublime-perfect-penelope':           [37, 19],
    'sublime-perfect-frankenstein':       [65, 17],
    'sublime-perfect-agent-tasking-loom': [76, 24],
    'sublime-least-code':                 [26, 24],
    'sublime-work-from-the-graph-view':   [85, 15],
    'sublime-quaker-spices-clear-code':   [16, 15],
    'sublime-penelope-runs-the-automations': [58, 25],
    'sublime-learntech-tickets':          [30, 29],
    'sublime-perfect-sprint-planning':    [44, 29],
    'sublime-perfect-t':                  [52, 30],
  };
  function seatFor(slug) { return SEATS[slug] || [10 + hash(slug) % 80, 12 + hash(slug) % 18]; }

  const HAZE = new Set(['sublime-ct-near-future', 'sublime-nj-all-future']);
  // Everything in the graph sets except the pole's direct chain (Hallie's law, 6/11).
  const CIRCUMPOLAR = new Set(['sublime-the-good', 'sublime-perfect-penelope']);

  const BASE_DEFS = `
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#070b12"/><stop offset="0.8" stop-color="#0d1420"/>
      <stop offset="1" stop-color="#13203a"/></linearGradient>
    <linearGradient id="gnd" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0e1320"/><stop offset="0.25" stop-color="#0c1018"/>
      <stop offset="1" stop-color="#131720"/></linearGradient>
    <linearGradient id="cardface" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#202a3d"/><stop offset="1" stop-color="#171e2c"/></linearGradient>`;

  // Sky above, ground below, dust for texture. opts:
  //   extraDefs — string of extra gradient markup appended to the shared defs
  //   dust — false for none, or { count, opacity }; default 36 @ .14
  function drawSkyAndGround(svg, W, H, hy, opts) {
    opts = opts || {};
    const defs = el('defs', {}, svg);
    defs.innerHTML = BASE_DEFS + (opts.extraDefs || '');
    el('rect', { x: 0, y: 0, width: W, height: hy, fill: 'url(#sky)' }, svg);
    el('rect', { x: 0, y: hy, width: W, height: H - hy, fill: 'url(#gnd)' }, svg);
    const dust = opts.dust === false ? null : (opts.dust || { count: 36, opacity: 0.14 });
    if (dust) for (let i = 0; i < dust.count; i++) {
      el('circle', { cx: (hash('d' + i) % 1000) / 1000 * W, cy: (hash('y' + i) % 800) / 1000 * hy * 0.9,
        r: 0.7, fill: 'var(--star)', opacity: dust.opacity }, svg);
    }
    return defs;
  }

  function drawHorizonLine(svg, W, hy) {
    return el('line', { x1: 0, y1: hy, x2: W, y2: hy, stroke: '#46557a', 'stroke-width': 1 }, svg);
  }

  // A star's resting radius: the pole is fixed; the rest grow with how much they lure.
  function starRadius(slug, mag) {
    return slug === 'sublime-the-good' ? 3.6 : 1.8 + Math.min(1.6, (mag || 0) * 0.12);
  }

  // Draw a star into g. star: { slug, x, y, mag }. opts (all default to the
  // horizon's cut): haloR, crossArm, labelDy, poleLabel, r.
  // Returns { dot, label, pole } so the page can answer hover and clearSail.
  function drawStar(g, star, opts) {
    opts = opts || {};
    const { slug, x, y } = star;
    const pole = slug === 'sublime-the-good';
    if (pole) el('circle', { cx: x, cy: y, r: opts.haloR || 15, fill: '#e8ecf41a' }, g);
    const dot = el('circle', { cx: x, cy: y,
      r: opts.r !== undefined ? opts.r : starRadius(slug, star.mag), fill: 'var(--star)' }, g);
    dot.style.animation = `twinkle ${3 + (hash(slug) % 40) / 10}s ease-in-out infinite`;
    if (pole) {
      const a = opts.crossArm || 9;
      el('line', { x1: x - a, y1: y, x2: x + a, y2: y, stroke: '#e8ecf466', 'stroke-width': .7 }, g);
      el('line', { x1: x, y1: y - a, x2: x, y2: y + a, stroke: '#e8ecf466', 'stroke-width': .7 }, g);
    }
    const label = el('text', { x: x, y: y + (opts.labelDy !== undefined ? opts.labelDy : -10),
      'text-anchor': 'middle', class: 'starlabel' }, g);
    label.textContent = pole ? (opts.poleLabel || 'the good · agathon') : nice(slug);
    return { dot, label, pole };
  }

  // The dotted sight-line a card sails by. opts: stroke, opacity.
  function sightLine(parent, x1, y1, x2, y2, opts) {
    opts = opts || {};
    return el('line', { x1: x1, y1: y1, x2: x2, y2: y2,
      stroke: opts.stroke || 'var(--sight)', 'stroke-width': .8, 'stroke-dasharray': '1 5',
      opacity: opts.opacity !== undefined ? opts.opacity : .75 }, parent);
  }

  return { NS, setStage, el, nice, hash, depthY, depthScale,
    SEATS, seatFor, HAZE, CIRCUMPOLAR,
    drawSkyAndGround, drawHorizonLine, starRadius, drawStar, sightLine };
})();
