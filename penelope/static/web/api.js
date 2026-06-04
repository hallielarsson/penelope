// Typed reads off the Penelope API. Reads only (the traversal view is a pure
// read-projection); any mutation stays in the old path for now (strangle reads
// first). A failed read returns null — the view renders an honest empty state,
// never a lie.
async function getJSON(path) {
    try {
        const res = await fetch(path, { headers: { accept: "application/json" } });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
}
/** GET /focus/{slug} — the center + 2-hop grounds + commit events for traversal. */
export function fetchFocus(slug) {
    return getJSON(`/focus/${encodeURIComponent(slug)}`);
}
//# sourceMappingURL=api.js.map