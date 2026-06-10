// EQUIVALENCE HARNESS for the path-of-sin slice (run: node web/sinpath.equiv.mjs).
// Proves sinPath walks the EXACT predicates in the EXACT directions the graph
// holds (story --divides-into--> rem, story --prehends--> rem, sprint --plans-->
// story, sublime --lures--> sprint/story — the inner occasion is always the
// SUBJECT), that partial paths and cycles come back as results not errors, and
// that sinEdges bolds exactly the hops. Pure data, no DOM. 0 diffs is the bar.

import { sinPath, sinEdges } from "../penelope/static/web/sinpath.js";

let comparisons = 0, diffs = 0;
const eq = (got, want, label) => {
  comparisons++;
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) { diffs++; if (diffs <= 12) console.error(`DIFF [${label}]\n  got:  ${g}\n  want: ${w}`); }
};
const E = (subject, predicate, object) => ({ subject, predicate, object });

// ── full path: miss → story → sprint → sublime ──────────────────────────────
// Shaped like the live chain rem-banish-predicate-cut-hallie-6-10 →
// bugfix-banish-goes-native… → sprint-what-the-morning-found → sublime-ct-near-future.
const full = [
  E("frame-hallie", "felt-miss", "rem-banished"),                 // not a hop
  E("story-banish", "divides-into", "rem-banished"),
  E("story-banish", "prehends", "rem-banished"),                  // rest edge outranks this
  E("sprint-morning", "plans", "story-banish"),
  E("sublime-ct", "lures", "sprint-morning"),
  E("sublime-ct", "lures", "story-banish"),                       // direct lure, not taken: sprint exists
  E("rem-banished", "prehends", "story-banish"),                  // REVERSED decoy — never a hop
];
eq(sinPath(full, "rem-banished"), [
  { slug: "rem-banished", via: null },
  { slug: "story-banish", via: "divides-into" },
  { slug: "sprint-morning", via: "plans" },
  { slug: "sublime-ct", via: "lures" },
], "full path miss→story→sprint→sublime");

// ── partial: open miss, nothing gathers it — the SHORT path is the signal ───
eq(sinPath([E("frame-hallie", "felt-miss", "rem-alone")], "rem-alone"),
  [{ slug: "rem-alone", via: null }],
  "open miss alone — path of length 1");

// ── partial: open miss + a story that PREHENDS it as origin (no rest yet) ───
// The live worked example before its rest: grief.py's "records" group.
eq(sinPath([
  E("story-gathers", "prehends", "rem-open"),
], "rem-open"), [
  { slug: "rem-open", via: null },
  { slug: "story-gathers", via: "prehends" },
], "open miss gathered but not rested — via prehends");

// ── live worked example, transcribed: rem-the-deeper-miss-hallie-6-10 ───────
// GET /remainders/rem-the-deeper-miss-hallie-6-10/lineage: divided_into =
// story-the-picker-offers-to-make-the; that story has no sprint and no sublime.
const deeper = [
  E("frame-hallie", "felt-miss", "rem-the-deeper-miss-hallie-6-10"),
  E("story-the-picker-offers-to-make-the", "divides-into", "rem-the-deeper-miss-hallie-6-10"),
  E("story-the-picker-offers-to-make-the", "prehends", "rem-the-deeper-miss-hallie-6-10"),
  E("hit-hit-fable-the-glass-r103-end", "lands-on", "story-the-picker-offers-to-make-the"),
];
eq(sinPath(deeper, "rem-the-deeper-miss-hallie-6-10"), [
  { slug: "rem-the-deeper-miss-hallie-6-10", via: null },
  { slug: "story-the-picker-offers-to-make-the", via: "divides-into" },
], "live worked example — rested, unplanned, no horizon yet");

// ── multiple gatherers: divides-into wins over prehends; else last-in-list ──
eq(sinPath([
  E("story-early", "prehends", "rem-m"),
  E("story-rest", "divides-into", "rem-m"),
  E("story-late", "prehends", "rem-m"),
], "rem-m")[1], { slug: "story-rest", via: "divides-into" },
  "rest edge outranks gathering");
eq(sinPath([
  E("story-early", "prehends", "rem-m"),
  E("story-late", "prehends", "rem-m"),
], "rem-m")[1], { slug: "story-late", via: "prehends" },
  "no rest edge — most recent (last-listed) gatherer");

// ── unplanned story, sublime lures it DIRECTLY (sublime --lures--> story) ───
eq(sinPath([
  E("story-s", "divides-into", "rem-m"),
  E("sublime-nj", "lures", "story-s"),
], "rem-m"), [
  { slug: "rem-m", via: null },
  { slug: "story-s", via: "divides-into" },
  { slug: "sublime-nj", via: "lures" },
], "no sprint — the sublime lures the story directly");

// ── a sprint gathers the miss itself: the plans hop is already stood in ─────
eq(sinPath([
  E("sprint-cut", "prehends", "rem-m"),
  E("sublime-ct", "lures", "sprint-cut"),
], "rem-m"), [
  { slug: "rem-m", via: null },
  { slug: "sprint-cut", via: "prehends" },
  { slug: "sublime-ct", via: "lures" },
], "sprint gathers the miss directly");

// ── cycle guard: a loop in the graph ends the walk, never spirals ───────────
eq(sinPath([
  E("story-loop", "divides-into", "rem-m"),
  E("sprint-loop", "plans", "story-loop"),
  E("rem-m", "lures", "sprint-loop"),       // wrong-prefix subject: not a sublime, ignored
  E("sublime-ok", "lures", "sprint-loop"),
], "rem-m"), [
  { slug: "rem-m", via: null },
  { slug: "story-loop", via: "divides-into" },
  { slug: "sprint-loop", via: "plans" },
  { slug: "sublime-ok", via: "lures" },
], "loop edge back to the miss is not walked");
// and a true self-referencing tangle terminates
const tangle = [
  E("story-a", "prehends", "rem-m"),
  E("sprint-b", "plans", "story-a"),
  E("sublime-c", "lures", "sprint-b"),
  E("story-a", "divides-into", "rem-m"),
];
eq(sinPath(tangle, "rem-m").length, 4, "tangle terminates at 4 steps");

// ── sinEdges: one boolean per edge, only the hops are true ──────────────────
const path = sinPath(full, "rem-banished");
eq(sinEdges(full, path), [
  false,  // felt-miss — not a hop
  true,   // story-banish --divides-into--> rem-banished
  false,  // prehends gatherer edge — the rest edge carried us, this one didn't
  true,   // sprint-morning --plans--> story-banish
  true,   // sublime-ct --lures--> sprint-morning
  false,  // sublime-ct --lures--> story-banish — real edge, off the path taken
  false,  // reversed decoy — direction is intentional, never matched backwards
], "sinEdges bolds exactly the hops");

// sinEdges over a length-1 path: nothing bolds
eq(sinEdges(full, [{ slug: "rem-alone", via: null }]),
  [false, false, false, false, false, false, false],
  "length-1 path bolds nothing");

console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
process.exit(diffs === 0 ? 0 : 1);
