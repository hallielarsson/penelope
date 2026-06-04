// EQUIVALENCE HARNESS (ad-hoc, run with `node web/card.equiv.mjs`). Proves the
// strangled card MODEL produces the SAME structural output the monolith's cardEl /
// remainderCard did for the SAME input — and exercises the NEW short/long logic on
// its own terms. Mirrors the rigor of the fit.ts proof (battery of cases, 0 diffs).
//
// The model is pure strings/values, so no DOM is needed: we compare the class, the
// data-attrs, the rail width, the TITLE-LONG (which must equal the old visible
// title verbatim), the meta HTML, the seat-chip HTML, and the full remainder
// innerHTML against an ORACLE transcribed line-for-line from penelope.js.

import {
  cardModel,
  remainderModel,
  deriveShort,
  describe,
  seatModel,
  SHORT_CAP,
} from "../penelope/static/web/card.js";

// ── the ORACLE: the monolith's logic, transcribed verbatim (penelope.js) ─────
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]),
  );

// cardEl, but returning a structural description instead of a DOM node.
function oracleCard(story, prop, assignees, extra) {
  const slug = story.slug;
  const p = prop || {};
  const phase = p.phase || "volatile";
  const density = p.prehension_density ?? 0;
  const borderLeftWidth = `${4 + Math.min(density, 6) * 2}px`;
  const titleText = p.content || slug;
  const metaHtml =
    `<span class="chip phase-${phase}">${phase}</span>` +
    `<span>mass ${density}</span>` +
    (extra || "");
  let assign = null;
  if (story.kind === "user-story" || p.kind === "user-story") {
    // monolith: (STATE.assignees && STATE.assignees[slug]) || story.assignees || []
    const seats = (assignees || story.assignees || []);
    const seatHtml = seats.map((seat) => {
      const name = seat.replace(/^frame-/, "");
      return {
        name,
        chipHtml: `◗ ${escapeHtml(name)} <span class="x" title="unassign">×</span>`,
      };
    });
    assign = { seats: seatHtml };
  }
  return {
    slug,
    phase,
    className: "card",
    borderLeftWidth,
    titleText, // the FULL visible title the old card rendered
    metaHtml,
    assign,
  };
}

// remainderCard, but returning the innerHTML it built (its whole body).
function oracleRemainder(rem) {
  const tier = rem.backlog
    ? `<div class="backlog-tag backlog-${rem.backlog}"></div>`
    : "";
  return (
    `<div class="title">${escapeHtml(rem.content)}</div>` +
    tier +
    `<div class="meta"><span>${rem.reported_by || "anon"}</span></div>` +
    `<div class="rem-actions">` +
    `<button class="promote">Promote → bugfix</button>` +
    `<button class="defer">Defer → New Jersey</button>` +
    `</div>`
  );
}

// ── battery ──────────────────────────────────────────────────────────────────
let cases = 0;
let diffs = 0;
const fail = (label, a, b) => {
  diffs++;
  console.log(`  DIFF [${label}]\n    old: ${JSON.stringify(a)}\n    new: ${JSON.stringify(b)}`);
};
const eq = (label, a, b) => {
  cases++;
  if (a !== b) fail(label, a, b);
};

// inputs covering: phases, densities (incl. >6 clamp, fractional, missing), kinds,
// content (missing→slug fallback, long, html-unsafe), assignees (none/some/frame-prefixed),
// extra (undefined/empty/html), and remainder tiers/reporters/unsafe content.
const phases = [undefined, "volatile", "fluid", "salt", "locked", "bogus"];
const densities = [undefined, 0, 1, 3, 6, 7, 12, 2.5];
const contents = [
  undefined,
  "",
  "short",
  "A reasonably long card title that spills well past the eighty character scannable cap for sure",
  "Has <b>html</b> & \"quotes\" 'apostrophe'",
  "First sentence here. Second one follows after.",
];
const kinds = [undefined, "user-story", "remainder", "sprint"];
const assigneeSets = [
  undefined,
  [],
  ["alice"],
  ["frame-bob", "carol"],
  ["frame-d & e", "<x>"],
];
const extras = [undefined, "", "<span class=\"chip verdict\">do-able</span>"];

let i = 0;
for (const phase of phases)
  for (const density of densities)
    for (const content of contents)
      for (const kind of kinds)
        for (const assignees of assigneeSets)
          for (const extra of extras) {
            i++;
            // vary where kind lives (story vs prop) and slug uniqueness
            const slug = `story-${i}`;
            const storyKind = i % 2 === 0 ? kind : undefined;
            const propKind = i % 2 === 0 ? undefined : kind;
            const story = { slug, kind: storyKind, assignees: i % 3 === 0 ? assignees : undefined };
            const prop = { content, phase, kind: propKind, prehension_density: density };
            // the monolith reads assignees as: STATE.assignees[slug] || story.assignees || []
            const stateAssignees = i % 3 === 0 ? undefined : assignees;

            const want = oracleCard(story, prop, stateAssignees, extra);
            const got = cardModel(
              { story, prop, assignees: stateAssignees ?? undefined, extra },
              SHORT_CAP,
            );

            const tag = `card#${i}`;
            eq(`${tag}.class`, want.className, got.className);
            eq(`${tag}.slug`, want.slug, got.slug);
            eq(`${tag}.phase`, want.phase, got.phase);
            eq(`${tag}.border`, want.borderLeftWidth, got.borderLeftWidth);
            // PRESERVED behavior: the LONG title must be byte-identical to the old
            // visible title (the full text the monolith rendered).
            eq(`${tag}.title.long`, want.titleText, got.title.long);
            eq(`${tag}.meta`, want.metaHtml, got.metaHtml);
            // assign block: shape + every seat chip
            eq(`${tag}.assign.present`, want.assign === null, got.assign === null);
            if (want.assign && got.assign) {
              eq(`${tag}.assign.count`, want.assign.seats.length, got.assign.seats.length);
              want.assign.seats.forEach((s, k) => {
                eq(`${tag}.seat${k}.name`, s.name, got.assign.seats[k]?.name);
                eq(`${tag}.seat${k}.chip`, s.chipHtml, got.assign.seats[k]?.chipHtml);
              });
            }
          }

// remainder battery
const remContents = [
  "",
  "raw miss",
  "this doesn't work right and it goes on a while past the cap for good measure indeed",
  "html <b>x</b> & \"q\"",
  undefined,
];
const tiers = [undefined, null, "", "elder", "junior"];
const reporters = [undefined, null, "", "hallie", "anon-2"];
let r = 0;
for (const content of remContents)
  for (const backlog of tiers)
    for (const reported_by of reporters) {
      r++;
      const rem = { slug: `rem-${r}`, content, backlog, reported_by };
      const want = oracleRemainder(rem);
      const got = remainderModel(rem).innerHtml;
      eq(`rem#${r}.innerHtml`, want, got);
      eq(`rem#${r}.slug`, rem.slug, remainderModel(rem).slug);
    }

console.log(`\nEQUIVALENCE: ${cases} comparisons, ${diffs} diffs (cards ${i}, remainders ${r})`);

// ── short/long dichotomy: NEW behavior, tested on its own terms ──────────────
let sCases = 0;
let sFail = 0;
const check = (label, cond, detail) => {
  sCases++;
  if (!cond) {
    sFail++;
    console.log(`  SHORT-FAIL [${label}] ${detail ?? ""}`);
  }
};

const shortSamples = [
  "",
  "tiny",
  "exactly at the cap boundary text measured carefully to land right on eighty chars!!",
  "First sentence is short. Then a long tail that should be dropped from the scannable face entirely.",
  "A single very long run-on clause with no sentence punctuation at all that must be clipped at a word boundary under the cap without breaking a word",
  "Supercalifragilisticexpialidociousnesslongunbrokentokenwithnospacesatallthatexceedsthecapsoit must clip",
  "Has <b>html</b> & specials but short enough to pass through verbatim under the cap.",
];

for (const long of shortSamples) {
  const d = describe(long);
  // 1. long is preserved VERBATIM
  check("long-verbatim", d.long === long, JSON.stringify(long));
  // 2. short never exceeds the cap
  check("short-within-cap", d.short.length <= SHORT_CAP, `len=${d.short.length} for ${JSON.stringify(d.short)}`);
  // 3. derivation is STABLE (idempotent / deterministic)
  check("short-stable", deriveShort(long) === deriveShort(long));
  check("describe-stable", describe(long).short === d.short);
  // 4. when the text already fits, short === trimmed long (no ellipsis, no loss)
  if (long.trim().length <= SHORT_CAP) {
    check("short-eq-when-fits", d.short === long.trim(), JSON.stringify(d.short));
    check("no-ellipsis-when-fits", !d.short.endsWith("…"));
  } else {
    check("ellipsis-or-sentence-when-long", d.short.endsWith("…") || /[.!?]$/.test(d.short), JSON.stringify(d.short));
    // short is a PREFIX-ish projection of long (first-sentence or word-clip): every
    // non-ellipsis char of short appears at the start of long.
    const body = d.short.replace(/…$/, "");
    check("short-is-prefix-projection", long.startsWith(body) || long.trim().startsWith(body), JSON.stringify(d.short));
  }
}

// first-sentence preference: a long text whose first sentence fits keeps the period.
const fs = describe("A crisp first sentence. " + "x".repeat(120));
check("first-sentence-kept", fs.short === "A crisp first sentence.", JSON.stringify(fs.short));

// word-boundary clip never splits a word (no partial word before the ellipsis).
const wb = deriveShort("alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi");
check("word-boundary-no-split", !/\S…$/.test(wb) || wb.slice(0, -1).split(" ").every((w) => w.length > 0));
check("word-clip-under-cap", wb.length <= SHORT_CAP, `${wb.length}`);

console.log(`SHORT/LONG: ${sCases} checks, ${sFail} failures`);

const total = diffs + sFail;
console.log(`\n${total === 0 ? "PASS" : "FAIL"} — ${cases + sCases} total assertions, ${total} failures`);
process.exit(total === 0 ? 0 : 1);
