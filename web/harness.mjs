// SHARED EQUIVALENCE-HARNESS SKELETON (imported by web/*.equiv.mjs).
// Extracts the three things every harness re-declared: the canonical escapeHtml
// (verbatim the monolith's / fit.ts's — same 5 entities), the eq(got, want, label)
// comparator with pass/fail counters and diff-printing, and the summary + exit.
// The ORACLES and case batteries stay in each harness file, verbatim — only the
// plumbing lives here. 0 diffs is still the bar.

export const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);
}

// makeHarness — one per harness run. `maxDiffs` caps how many DIFF blocks print
// (the counters always count everything).
export function makeHarness({ maxDiffs = 12 } = {}) {
  let comparisons = 0;
  let diffs = 0;

  const eq = (got, want, label) => {
    comparisons++;
    if (got !== want) {
      diffs++;
      if (diffs <= maxDiffs) console.error(`DIFF [${label}]\n  got:  ${got}\n  want: ${want}`);
    }
  };

  // structural compare: stringify both sides, compare + print the JSON forms
  const eqObj = (got, want, label) => eq(JSON.stringify(got), JSON.stringify(want), label);

  // boolean contract check
  const ok = (cond, label) => eq(!!cond, true, label);

  // summary line + exit 0/1
  const done = () => {
    console.log(`\nEQUIVALENCE: ${comparisons} comparisons, ${diffs} diffs`);
    console.log(diffs === 0 ? `PASS — ${comparisons} assertions, 0 failures` : `FAIL — ${diffs} diffs`);
    process.exit(diffs === 0 ? 0 : 1);
  };

  return {
    eq,
    eqObj,
    ok,
    done,
    get comparisons() { return comparisons; },
    get diffs() { return diffs; },
  };
}
