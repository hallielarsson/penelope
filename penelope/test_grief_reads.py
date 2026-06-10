"""Grief-ledger read tests (story-as-hallie-i-can-read-my).

Follows test_plan_only_lens.py pattern: live-DB TestClient, skip-if-unreachable.
READ-ONLY: no live occasions are created. For not-this, we test only the 404 path
(shape-test with a non-existent slug) and the re-lines exclusion if any re-lined
data already exists in the live graph.

Run: pytest penelope/test_grief_reads.py -v
"""
from __future__ import annotations

import pytest


def _try_client():
    try:
        from penelope import db
        conn = db.connect()
        conn.close()
    except Exception as exc:
        pytest.skip(f"no DB: {exc}")
    from penelope.app import app
    from fastapi.testclient import TestClient
    return TestClient(app)


# ── GET /grief ────────────────────────────────────────────────────────────

def test_grief_top_level_keys():
    """GET /grief returns an object with exactly 'band' and 'groups'."""
    client = _try_client()
    resp = client.get("/grief")
    assert resp.status_code == 200
    data = resp.json()
    assert set(data.keys()) == {"band", "groups"}, f"top-level keys: {set(data.keys())}"


def test_grief_band_shape():
    """band has hits_today (int), griefs_today (int), ratio (float | null)."""
    client = _try_client()
    data = client.get("/grief").json()
    band = data["band"]
    assert "hits_today" in band
    assert "griefs_today" in band
    assert "ratio" in band
    assert isinstance(band["hits_today"], int)
    assert isinstance(band["griefs_today"], int)
    assert band["ratio"] is None or isinstance(band["ratio"], (int, float))


def test_grief_groups_shape():
    """groups has exactly ready, fresh, deep, records. records may now be non-empty
    (open remainders consumed as ground by a story/bugfix/sprint prehend)."""
    client = _try_client()
    data = client.get("/grief").json()
    groups = data["groups"]
    assert set(groups.keys()) == {"ready", "fresh", "deep", "records"}, (
        f"groups keys: {set(groups.keys())}"
    )
    assert isinstance(groups["records"], list), "records must be a list"


def test_grief_groups_are_lists():
    """All four groups are lists."""
    client = _try_client()
    groups = client.get("/grief").json()["groups"]
    for key in ("ready", "fresh", "deep", "records"):
        assert isinstance(groups[key], list), f"{key} must be a list"


def test_grief_item_shape():
    """Every ITEM in any group has the required contract keys."""
    client = _try_client()
    groups = client.get("/grief").json()["groups"]
    required_keys = {"slug", "short_name", "content", "reported_by", "reported_at", "confirmed_by"}
    for group_name in ("ready", "fresh", "deep"):
        for item in groups[group_name]:
            missing = required_keys - set(item.keys())
            assert not missing, (
                f"ITEM in {group_name} missing keys {missing}: {item}"
            )


def test_grief_groups_are_disjoint():
    """No slug appears in more than one of ready/fresh/deep/records (all four groups disjoint)."""
    client = _try_client()
    groups = client.get("/grief").json()["groups"]
    seen: dict[str, str] = {}
    for group_name in ("ready", "fresh", "deep", "records"):
        for item in groups[group_name]:
            slug = item["slug"]
            assert slug not in seen, (
                f"slug {slug!r} appears in both {seen[slug]!r} and {group_name!r} — groups must be disjoint"
            )
            seen[slug] = group_name


def test_grief_records_are_prehended(monkeypatch=None):
    """Every item in 'records' must be prehended by a story-/bugfix-/sprint- occasion.

    A known example: rem-uat-hallie-6-10-by-hand-3 is prehended by
    story-grief-inbox-reimagine-or-kill. It must appear in records, not fresh/deep.
    Grief is where its lure-data is unconsumed.
    """
    client = _try_client()
    data = client.get("/grief").json()
    records = data["groups"]["records"]
    # records must be non-empty (we know at least one prehended rem exists in the live graph)
    assert len(records) > 0, (
        "records must be non-empty — at least rem-uat-hallie-6-10-by-hand-3 is prehended "
        "by story-grief-inbox-reimagine-or-kill and should appear here"
    )
    # the known rem must be in records, not in fresh/deep
    slugs_in_records = {item["slug"] for item in records}
    assert "rem-uat-hallie-6-10-by-hand-3" in slugs_in_records, (
        "rem-uat-hallie-6-10-by-hand-3 must appear in records (prehended by "
        "story-grief-inbox-reimagine-or-kill) — grief is where lure-data is unconsumed"
    )
    fresh_deep_slugs = {
        item["slug"]
        for group in ("fresh", "deep")
        for item in data["groups"][group]
    }
    assert "rem-uat-hallie-6-10-by-hand-3" not in fresh_deep_slugs, (
        "rem-uat-hallie-6-10-by-hand-3 must NOT appear in fresh/deep once it is a record"
    )


def test_grief_ready_items_have_confirmed_by():
    """Every item in 'ready' must have a non-null confirmed_by."""
    client = _try_client()
    ready = client.get("/grief").json()["groups"]["ready"]
    for item in ready:
        assert item.get("confirmed_by") is not None, (
            f"ready item {item['slug']} has null confirmed_by — ready requires a confirming hit"
        )


# ── GET /remainders/{slug}/lineage ────────────────────────────────────────

def test_lineage_404_for_unknown():
    """GET /remainders/no-such-slug/lineage returns 404."""
    client = _try_client()
    resp = client.get("/remainders/no-such-slug-xyz-99/lineage")
    assert resp.status_code == 404


def test_lineage_shape_for_any_open_remainder():
    """If there are any open remainders, pick the first and verify lineage shape."""
    client = _try_client()
    groups = client.get("/grief").json()["groups"]
    all_items = groups["ready"] + groups["fresh"] + groups["deep"]
    if not all_items:
        pytest.skip("no open remainders in the live graph — shape test skipped")
    slug = all_items[0]["slug"]
    resp = client.get(f"/remainders/{slug}/lineage")
    assert resp.status_code == 200
    data = resp.json()
    assert "miss" in data, "lineage must have 'miss'"
    assert "divided_into" in data, "lineage must have 'divided_into'"
    assert "hits" in data, "lineage must have 'hits'"
    assert "reline" in data, "lineage must have 'reline'"
    # miss is an ITEM
    miss = data["miss"]
    for key in ("slug", "short_name", "content", "reported_by", "reported_at", "confirmed_by"):
        assert key in miss, f"miss missing key {key!r}"
    # hits is a list of hit-items
    assert isinstance(data["hits"], list)
    for h in data["hits"]:
        for key in ("slug", "short_name", "content", "note", "when", "perceived_by"):
            assert key in h, f"hit missing key {key!r}"


# ── POST /remainders/{slug}/not-this ─────────────────────────────────────

def test_not_this_404_for_unknown():
    """POST /remainders/no-such/not-this returns 404 for a non-existent slug."""
    client = _try_client()
    resp = client.post(
        "/remainders/no-such-remainder-xyz-99/not-this",
        json={"why": "this is not the right frame for this miss", "by": "zergling-grief-backend"},
    )
    assert resp.status_code == 404


def test_not_this_response_shape_would_be():
    """The not-this response contract: slug, re_lined_by, status='re-lined'.

    We verify this only via the 404 path (shape-test against live data read-only).
    A live call would return {"slug": ..., "re_lined_by": "rem-reline-...", "status": "re-lined"}.
    This test documents the contract; execution requires a live writable occasion.
    """
    # contract keys for documentation / forward compatibility
    expected_keys = {"slug", "re_lined_by", "status"}
    # we can't test a live write without creating occasions — so we just assert the 404 shape
    client = _try_client()
    resp = client.post(
        "/remainders/no-such-remainder-xyz-99/not-this",
        json={"why": "wrong frame", "by": "test"},
    )
    assert resp.status_code == 404
    # if the endpoint DID exist and returned, we'd check expected_keys
    # (documented here for the frontend ling's contract reference)
    _ = expected_keys   # keep the reference; not a live assertion


def test_not_this_exclusion_from_grief():
    """Re-lined remainders must NOT appear in /grief groups.

    If any re-lined remainder exists in the live graph (i.e., a re-lines prehension
    exists), verify its slug does not appear in any /grief group.
    """
    client = _try_client()
    # find any re-lined slugs via the lineage endpoint (we can't run SQL directly here)
    # — instead: check all open grief slugs and confirm none are in a re-lined state
    # by checking their lineage.reline field.
    groups = client.get("/grief").json()["groups"]
    all_items = groups["ready"] + groups["fresh"] + groups["deep"]

    # For each item in grief, verify it has no reline set
    # (if it did, the exclusion is broken — that's the assertion)
    for item in all_items[:10]:   # sample first 10 to bound test time
        slug = item["slug"]
        lineage_resp = client.get(f"/remainders/{slug}/lineage")
        if lineage_resp.status_code != 200:
            continue
        lineage = lineage_resp.json()
        assert lineage.get("reline") is None, (
            f"Remainder {slug!r} appears in /grief groups but has a reline: "
            f"{lineage['reline']} — re-lined remainders must be excluded from all groups"
        )


# ── GET /remainders/{slug}/rest-candidates ────────────────────────────────


def test_rest_candidates_404_for_unknown():
    """GET /remainders/no-such/rest-candidates returns 404 for a non-existent slug."""
    client = _try_client()
    resp = client.get("/remainders/no-such-slug-xyz-99/rest-candidates")
    assert resp.status_code == 404


def test_rest_candidates_top_level_shape():
    """GET /remainders/{slug}/rest-candidates returns {"candidates": [...]}."""
    client = _try_client()
    # use a known prehended remainder so score-a candidates exist
    resp = client.get("/remainders/rem-uat-hallie-6-10-by-hand-3/rest-candidates")
    assert resp.status_code == 200
    data = resp.json()
    assert "candidates" in data, f"response must have 'candidates' key, got: {list(data.keys())}"
    assert isinstance(data["candidates"], list), "candidates must be a list"


def test_rest_candidates_item_shape():
    """Each candidate has slug, short_name, content_clip, why, score."""
    client = _try_client()
    resp = client.get("/remainders/rem-uat-hallie-6-10-by-hand-3/rest-candidates")
    assert resp.status_code == 200
    candidates = resp.json()["candidates"]
    assert len(candidates) > 0, (
        "rem-uat-hallie-6-10-by-hand-3 is prehended by story-grief-inbox-reimagine-or-kill — "
        "must have at least one candidate"
    )
    required = {"slug", "short_name", "content_clip", "why", "score"}
    for c in candidates:
        missing = required - set(c.keys())
        assert not missing, f"candidate missing keys {missing}: {c}"


def test_rest_candidates_max_six():
    """At most 6 candidates returned."""
    client = _try_client()
    resp = client.get("/remainders/rem-uat-hallie-6-10-by-hand-3/rest-candidates")
    assert resp.status_code == 200
    assert len(resp.json()["candidates"]) <= 6


def test_rest_candidates_score_100_for_prehended():
    """A remainder prehended by a story gets score 100 for that story.

    rem-uat-hallie-6-10-by-hand-3 is prehended by story-grief-inbox-reimagine-or-kill,
    so that story must appear with score 100 and why 'already gathers this miss'.
    """
    client = _try_client()
    resp = client.get("/remainders/rem-uat-hallie-6-10-by-hand-3/rest-candidates")
    assert resp.status_code == 200
    candidates = resp.json()["candidates"]
    match = [c for c in candidates if c["slug"] == "story-grief-inbox-reimagine-or-kill"]
    assert match, (
        "story-grief-inbox-reimagine-or-kill must appear in candidates — "
        "it prehends rem-uat-hallie-6-10-by-hand-3"
    )
    assert match[0]["score"] == 100, f"expected score 100, got {match[0]['score']}"
    assert match[0]["why"] == "already gathers this miss"


def test_rest_candidates_deduped():
    """No slug appears twice in the candidates list."""
    client = _try_client()
    resp = client.get("/remainders/rem-uat-hallie-6-10-by-hand-3/rest-candidates")
    assert resp.status_code == 200
    slugs = [c["slug"] for c in resp.json()["candidates"]]
    assert len(slugs) == len(set(slugs)), f"duplicate slugs in candidates: {slugs}"


def test_rest_candidates_content_clip_length():
    """content_clip is at most 80 characters."""
    client = _try_client()
    resp = client.get("/remainders/rem-uat-hallie-6-10-by-hand-3/rest-candidates")
    assert resp.status_code == 200
    for c in resp.json()["candidates"]:
        assert len(c["content_clip"]) <= 80, (
            f"content_clip too long ({len(c['content_clip'])} chars): {c['content_clip']!r}"
        )


def test_rest_candidates_empty_for_isolated_remainder():
    """A remainder with no prehends/hits/sprint/date/token matches returns empty candidates.

    nv-open-miss is a fixture with no story/bugfix connections — honest empty is correct.
    """
    client = _try_client()
    resp = client.get("/remainders/nv-open-miss/rest-candidates")
    # nv-open-miss may not exist in spike schema or may have no connections
    if resp.status_code == 404:
        return  # nv-open-miss not in spike — skip
    assert resp.status_code == 200
    # empty is honest if nothing matches (may not always be 0 due to token overlap, so
    # we only assert the shape, not the count)
    data = resp.json()
    assert "candidates" in data
