// Typed reads off the Penelope API. Reads only (the traversal view is a pure
// read-projection); any mutation stays in the old path for now (strangle reads
// first). A failed read returns null — the view renders an honest empty state,
// never a lie.

import type { FocusData } from "./types.js";

async function getJSON<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** GET /focus/{slug} — the center + 2-hop grounds + commit events for traversal. */
export function fetchFocus(slug: string): Promise<FocusData | null> {
  return getJSON<FocusData>(`/focus/${encodeURIComponent(slug)}`);
}
