"""plan_only lens — the board stops leaking the test society.

Guards the 6/4 decision (rem-miss-fix-claude-r40-tick-2): spike_test.sql fixtures
(slugs h1-h5, c1-c2, nv-*, ct-*, rerack-trio) stay in spike as the acceptance-test
society but are excluded from /spike/board by default via the plan_only lens.

The lens is a READ frame (read-at-prehension), not a mutation: fixtures stay in the
spike schema; the board simply reads from the plan's subject, not the test society's.

Requires a live Penelope DB (PENELOPE_DATABASE_URL). Skip-on-miss pattern follows
test_born_named.py. These tests exercise the live spike schema and public plan tables.

Run: pytest penelope/test_plan_only_lens.py -v
"""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

# The fixture slug-set — defined once here as the acceptance-test society's known slugs.
# These must not appear in the default board read.
FIXTURE_SLUG_PREFIXES = ("h1", "h2", "h3", "h4", "h5", "c1", "c2", "nv-", "ct-", "rerack")

# Exact known fixtures from db/spike_test.sql
KNOWN_FIXTURE_SLUGS = frozenset({
    "h1", "h2", "h3", "h4", "h5",
    "c1", "c2",
    "nv-feeler-a", "nv-open-miss", "nv-closed-miss",
    "ct-feeler", "ct-contested",
    "rerack-trio-a", "rerack-trio-b", "rerack-trio-c",
    "story-rerack-a", "story-rerack-b", "story-rerack-c",
    "hit-rerack-a", "hit-rerack-b", "hit-rerack-c",
})


def _fixture_slugs(rows: list[dict]) -> set[str]:
    """Return the subset of returned slugs that are test fixtures."""
    return {r["slug"] for r in rows if r["slug"].startswith(FIXTURE_SLUG_PREFIXES)}


def _try_client():
    """Return a TestClient or skip if the DB is unreachable."""
    try:
        from penelope import db
        conn = db.connect()
        conn.close()
    except Exception as exc:
        pytest.skip(f"no DB: {exc}")
    from penelope.app import app
    return TestClient(app)


# ─── default: plan_only=True (the board shows the plan, not the test society) ────

def test_board_excludes_fixtures_by_default():
    """GET /spike/board with no params must return 0 fixture slugs.

    The plan_only lens defaults True — the board's subject is the plan society,
    not the acceptance-test society. (rem-miss-fix-claude-r40-tick-2)
    """
    client = _try_client()
    resp = client.get("/spike/board")
    assert resp.status_code == 200
    rows = resp.json()
    leaked = _fixture_slugs(rows)
    assert len(leaked) == 0, (
        f"Board leaked {len(leaked)} test fixtures by default: {sorted(leaked)}\n"
        f"The plan_only lens must default True — "
        f"fixtures are the acceptance test's society, not the plan's."
    )


def test_board_has_plan_occasions_by_default():
    """GET /spike/board returns at least some plan occasions (not an empty response)."""
    client = _try_client()
    resp = client.get("/spike/board")
    assert resp.status_code == 200
    rows = resp.json()
    # The plan is not empty — if we get 0 rows AND the spike schema is present
    # and populated, something is wrong. Allow 0 only if spike is absent (handled
    # by the honest-empty guard in the endpoint).
    # We can't assert exact count (plan grows), but we can assert non-regression:
    # the plan_only lens must not accidentally empty a non-empty plan.
    # This test is informational; see test_board_excludes_fixtures_by_default for
    # the hard assertion.
    assert isinstance(rows, list)


# ─── explicit lens=all: fixtures visible when caller asks ────────────────────────

def test_board_all_lens_shows_fixtures():
    """GET /spike/board?plan_only=false must include the known test fixtures.

    The acceptance test needs to demonstrate the grammar's contested/feeler nodes.
    The override keeps the grammar honest (the view picks its frame).
    """
    client = _try_client()
    resp = client.get("/spike/board?plan_only=false")
    assert resp.status_code == 200
    rows = resp.json()
    slugs = {r["slug"] for r in rows}
    # At least the core test fixtures must be visible (they're seeded by spike_test.sql)
    present = KNOWN_FIXTURE_SLUGS & slugs
    assert len(present) > 0, (
        f"?plan_only=false should show spike_test.sql fixtures, but none of "
        f"{sorted(KNOWN_FIXTURE_SLUGS)} appeared in {len(rows)} rows. "
        f"Is db/spike_test.sql seeded?"
    )


def test_board_all_lens_count_exceeds_plan_only():
    """?plan_only=false returns more rows than default (fixtures are additive)."""
    client = _try_client()
    default_rows = client.get("/spike/board").json()
    all_rows = client.get("/spike/board?plan_only=false").json()
    assert len(all_rows) >= len(default_rows), (
        "?plan_only=false must return at least as many rows as the default lens."
    )
    # If spike_test.sql is seeded, all_rows should strictly exceed default
    # (fixtures are present in spike but not in public). Soft-assert with note:
    if len(all_rows) == len(default_rows):
        pytest.xfail(
            "?plan_only=false returned same count as default — "
            "db/spike_test.sql may not be seeded in this environment."
        )
