// Test harness for the Grief Inbox lineage read (the RESTED treatment). The equiv
// harness (grief-inbox.equiv.mjs) already pins the byte-identical open-pile markup;
// THIS proves the NEW, additive contract: a remainder whose `resolved_into` is non-null
// reads as METABOLIZED — it renders "✓ became <resolver>" with a settled treatment and
// settles into a secondary, collapsed section, while the OPEN misses lead the active
// triage pile exactly as before. Read-at-prehension: the view reads resolved_into and
// renders the lineage; it never stamps state.
//
// No test framework (matches field-filter.test.ts): a tiny assert, run on the COMPILED
// js under node from the test build. The render path needs a DOM, so we shim a minimal
// document/element good enough for renderGriefInbox's append-sequence.

// The module self-mounts onto `window` at eval time (the live-app seam). Shim it BEFORE
// the import so the import is side-effect-safe under node, exactly as the equiv harness
// does. A static import hoists above this line, so we pull the module in via dynamic
// import() after the shim is in place.
(globalThis as { window?: unknown }).window = (globalThis as { window?: unknown }).window || {};

import type { RemainderRow, GriefInboxState } from "./grief-inbox.js";
const {
  isRested,
  partitionByRest,
  resolverShortName,
  restedRemainderHtml,
  restedSectionHeadHtml,
  renderGriefInbox,
} = await import("./grief-inbox.js");

// node's process.exit without @types/node (the app build is DOM-only): reach it via
// globalThis, typed locally so the harness compiles under the same strict tsconfig.
const proc = (globalThis as { process?: { exit(code: number): never } }).process;

let failures = 0;
function assert(cond: boolean, msg: string): void {
  if (!cond) {
    failures += 1;
    console.error("  ✗ " + msg);
  } else {
    console.log("  ✓ " + msg);
  }
}

// ── fixtures ─────────────────────────────────────────────────────────────────
const openMiss: RemainderRow = {
  slug: "rem-open",
  content: "the field doesn't scroll to the current sprint",
  reported_by: "hallie",
};
const restedMiss: RemainderRow = {
  slug: "rem-rested",
  content: "cards overflow their cell",
  reported_by: "hallie",
  resolved_into: "story:content-fit-cards — the green-star width+height fit",
};
const restedBareSlug: RemainderRow = {
  slug: "rem-rested-2",
  content: "edge labels overlap on the field",
  reported_by: "claude",
  resolved_into: "rem-the-gravity-field-labels-overlap",
};

// ── isRested: the open/rested read ──────────────────────────────────────────
assert(!isRested(openMiss), "an open miss (no resolved_into) reads as NOT rested");
assert(isRested(restedMiss), "a resolved miss (resolved_into set) reads as rested");
assert(!isRested({ slug: "x", content: "y", resolved_into: null }), "resolved_into=null is open");
assert(!isRested({ slug: "x", content: "y", resolved_into: "" }), "resolved_into='' is open");
assert(!isRested({ slug: "x", content: "y", resolved_into: "   " }), "whitespace resolved_into is open");
assert(isRested({ slug: "x", content: "y", resolved_into: "fix-1" }), "any non-empty resolved_into is rested");

// ── partitionByRest: open leads, rested settles, input order kept ────────────
const { open, rested } = partitionByRest([openMiss, restedMiss, restedBareSlug]);
assert(open.length === 1 && open[0]?.slug === "rem-open", "partition routes the open miss to `open`");
assert(rested.length === 2, "partition routes both resolved misses to `rested`");
assert(
  rested[0]?.slug === "rem-rested" && rested[1]?.slug === "rem-rested-2",
  "partition keeps input order within each side (no reordering)",
);
const allOpen = partitionByRest([openMiss]);
assert(allOpen.open.length === 1 && allOpen.rested.length === 0, "an all-open list yields no rested");

// ── resolverShortName: the "became X" reads as a NAME, not a sentence ────────
assert(resolverShortName("story:content-fit-cards — the green-star fit") === "content-fit-cards",
  "drops a kind: prefix AND an em-dash gloss tail");
assert(resolverShortName("rem-the-gravity-field-labels-overlap") === "rem-the-gravity-field-labels-overlap",
  "a bare slug passes through unchanged");
assert(resolverShortName("  bugfix:thing  ") === "thing", "trims and drops the kind: prefix");
assert(resolverShortName("Foo – en-dash gloss") === "Foo", "drops an en-dash gloss tail too");
assert(resolverShortName("") === "", "empty in, empty out (gate upstream with isRested)");

// ── restedRemainderHtml: the settled lineage markup ─────────────────────────
const restedHtml = restedRemainderHtml(restedMiss);
assert(restedHtml.includes("✓"), "a rested miss renders the ✓ metabolized marker");
assert(restedHtml.includes("became content-fit-cards"),
  "a rested miss renders the 'became <short resolver>' lineage");
assert(restedHtml.includes("line-through"), "rested content is struck (settled treatment)");
assert(restedHtml.includes("opacity:.62"), "rested miss is dimmed (settled treatment)");
assert(restedHtml.includes("cards overflow their cell"), "the miss's own content is still shown (not erased)");
// escaping: a resolver/content with HTML must not break out
const evilHtml = restedRemainderHtml({
  slug: "e", content: "<b>x</b>", resolved_into: "story:<script>",
});
assert(!evilHtml.includes("<script>") && evilHtml.includes("&lt;script&gt;"),
  "resolver name is HTML-escaped");
assert(!evilHtml.includes("<b>x</b>") && evilHtml.includes("&lt;b&gt;x&lt;/b&gt;"),
  "miss content is HTML-escaped");

// the section header names it as metabolized, not erased
const head = restedSectionHeadHtml(2);
assert(head.includes("Rested") && head.includes("metabolized"), "rested section header names it 'metabolized'");
assert(head.includes(">2<"), "rested section header carries the count");

// ── renderGriefInbox: open leads, rested settles in a collapsed section ──────
// A minimal DOM shim — just enough for the append-sequence renderGriefInbox runs.
class El {
  tagName: string;
  className = "";
  innerHTML = "";
  textContent = "";
  children: El[] = [];
  constructor(tag: string) { this.tagName = tag.toUpperCase(); }
  appendChild(c: El): El { this.children.push(c); return c; }
  get firstElementChild(): El | null { return this.children[0] ?? null; }
  // crude outerHTML for assertion: tag + innerHTML + recursive children
  render(): string {
    const kids = this.children.map((c) => c.render()).join("");
    return `<${this.tagName.toLowerCase()} class="${this.className}">${this.innerHTML}${kids}</${this.tagName.toLowerCase()}>`;
  }
}
const fakeDoc = {
  createElement: (tag: string): El => new El(tag),
};
(globalThis as { document?: unknown }).document = fakeDoc;

const board = new El("div");
const state: GriefInboxState = {
  remainders: [openMiss, restedMiss, restedBareSlug],
  remainderStats: { resolved: 2 },
};
const composer = (): El => new El("form");
const remainderCard = (rem: RemainderRow): El => {
  const c = new El("div");
  c.className = "rem-card";
  c.textContent = rem.content;
  c.innerHTML = `[card:${rem.slug}]`;
  return c;
};
// the shim's Node is structurally our El; the signature wants Node, so cast at the seam.
renderGriefInbox(
  board as unknown as HTMLElement,
  state,
  composer as unknown as () => Node,
  remainderCard as unknown as (rem: RemainderRow) => Node,
);

const rendered = (board as unknown as El).render();
// open misses lead: the open card renders, in the active remainder lane, before the rested section
const openCardIdx = rendered.indexOf("[card:rem-open]");
const restedSectionIdx = rendered.indexOf("gi-rested-section");
assert(openCardIdx > -1, "the OPEN miss renders as an active triage card");
assert(restedSectionIdx > -1, "a collapsed <details> rested section is mounted");
assert(openCardIdx < restedSectionIdx, "OPEN misses LEAD — the rested section comes after");
// the inbox head counts ONLY the open misses (1), not the 3 total
assert(rendered.includes("<b>1 open</b>"), "the head's open-count excludes the metabolized misses");
// the rested section is a <details> (collapsed-by-default), carrying both lineages
const detailsMounted = (board as unknown as El).children.some(
  (c) => c.tagName === "DETAILS" && c.className.includes("gi-rested-section"),
);
assert(detailsMounted, "the rested section is a <details> element (folded, present-but-settled)");
assert(rendered.includes("became content-fit-cards"), "rested section shows the first lineage");
assert(rendered.includes("became rem-the-gravity-field-labels-overlap"), "rested section shows the second lineage");
// the resolved misses are NOT in the active card pile
assert(!rendered.includes("[card:rem-rested]"), "a rested miss is NOT rendered as an active triage card");

// an all-open inbox mounts no rested section (only shows when there's something settled)
const board2 = new El("div");
renderGriefInbox(
  board2 as unknown as HTMLElement,
  { remainders: [openMiss], remainderStats: null },
  composer as unknown as () => Node,
  remainderCard as unknown as (rem: RemainderRow) => Node,
);
assert(!(board2 as unknown as El).render().includes("gi-rested-section"),
  "an all-open inbox mounts NO rested section");

if (failures > 0) {
  console.error(`\nFAILED: ${failures} assertion(s)`);
  proc?.exit(1);
}
console.log("\nALL PASS — rested misses read their lineage; open misses lead the inbox");
