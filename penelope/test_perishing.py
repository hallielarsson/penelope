"""Test commit-as-perishing NATIVE — guards the BIG HAMARTIA from re-breaking.

The hamartia (rem-big-hamartia-hallie-caught-it-6): `perishing.record()` INSERTed
the `perishing` compat VIEW after the spike cutover → 500'd silently for an unknown
number of commits. The founding thesis (a commit is the event a story perishes into)
went dark while every visible thing read true. This test exercises the native path
end-to-end against the REAL spike grammar so the lie can't slip out of legibility again.

Run: PENELOPE_DATABASE_URL=... python3 -m penelope.test_perishing
(rolls back — leaves no test data; DELETEs its own occasions defensively.)
"""
from __future__ import annotations

import os
import sys

import psycopg

from . import perishing, service

TEST_STORY = "story-test-perishing-roundtrip"
TEST_SUBLIME = "sublime-test-perishing-horizon"


def _connect() -> psycopg.Connection:
    dsn = os.environ["PENELOPE_DATABASE_URL"]
    conn = psycopg.connect(dsn)
    with conn.cursor() as cur:
        cur.execute("SET search_path TO spike, public")
    return conn


def _fake_history() -> list[perishing.CommitPerishing]:
    """Three commits: one serves a real story, one serves an unknown slug (loud skip),
    one serves a SUBLIME (category error — the sublime is lured-toward, never served)."""
    return [
        perishing.CommitPerishing(
            sha="deadbeef0001cafe", rotation_tag="penelope/rTEST",
            sha_subject="test: the real one", serves=[TEST_STORY], locus="aim"),
        perishing.CommitPerishing(
            sha="deadbeef0002cafe", rotation_tag=None,
            sha_subject="test: serves a never-proposed slug",
            serves=["story-does-not-exist-anywhere"]),
        perishing.CommitPerishing(
            sha="deadbeef0003cafe", rotation_tag=None,
            sha_subject="test: tries to grasp the sublime",
            serves=[TEST_SUBLIME]),
    ]


def run() -> int:
    conn = _connect()
    failures = []
    try:
        # arrange: a real story + a real sublime to serve-target
        service.become(conn, TEST_STORY, "a story to perish commits into", became_by="test")
        service.become(conn, TEST_SUBLIME, "sublime-test horizon", became_by="test")
        conn.commit()

        # act: drive record()'s body over fake history (monkeypatch read_history)
        orig = perishing.read_history
        perishing.read_history = lambda repo_dir=".": _fake_history()
        try:
            recorded = perishing.record(conn)
        finally:
            perishing.read_history = orig

        # assert 1: exactly ONE serves-edge laid (real story); unknown + sublime skipped
        if recorded != 1:
            failures.append(f"expected 1 newly_recorded, got {recorded} (unknown/sublime not skipped?)")

        # assert 2: the commit BECAME an occasion + the serves edge is live + reads back
        commits = perishing.commits_for(conn, TEST_STORY)
        if len(commits) != 1:
            failures.append(f"commits_for returned {len(commits)} rows, expected 1")
        elif commits[0]["commit_sha"] != "deadbeef0001cafe":
            failures.append(f"commit_sha not the real sha: {commits[0]['commit_sha']!r}")
        elif commits[0]["rotation_tag"] != "penelope/rTEST":
            failures.append(f"rotation_tag lost: {commits[0]['rotation_tag']!r}")

        # assert 3: NO serves-edge to the sublime (no_grasping_the_sublime honored)
        with conn.cursor() as cur:
            cur.execute(
                "SELECT count(*) FROM live_prehension WHERE predicate='serves' AND object=%s",
                (TEST_SUBLIME,))
            if cur.fetchone()[0] != 0:
                failures.append("a serves-edge to the sublime was laid (constraint should forbid it)")

        # assert 4: idempotent — re-record lays nothing new
        perishing.read_history = lambda repo_dir=".": _fake_history()
        try:
            again = perishing.record(conn)
        finally:
            perishing.read_history = orig
        if again != 0:
            failures.append(f"second record() laid {again} edges; expected 0 (not idempotent)")

    finally:
        conn.close()
        # leave no test data — DELETE via the OWNER role (the app user reads views /
        # writes through definer functions, can't DELETE the base tables). Owner =
        # hlarsson, per the backup convention (pg_dump --schema=spike as hlarsson).
        _cleanup()

    if failures:
        print("FAIL — commit-as-perishing native round-trip:")
        for f in failures:
            print("  ✗", f)
        return 1
    print("PASS — commit-as-perishing native: serves-edge laid, reads back by lineage,")
    print("       sublime-serve skipped, unknown-slug skipped, idempotent. The thesis holds.")
    return 0


def _cleanup() -> None:
    """Remove this test's occasions + edges as the owner (app user lacks base-table DELETE)."""
    owner_dsn = os.environ.get(
        "PENELOPE_OWNER_DSN", "postgresql://hlarsson@localhost:5432/penelope")
    slugs = (TEST_STORY, TEST_SUBLIME, "commit-deadbeef0001",
             "commit-deadbeef0002", "commit-deadbeef0003")
    with psycopg.connect(owner_dsn) as oc:
        with oc.cursor() as cur:
            cur.execute("SET search_path TO spike, public")
            for slug in slugs:
                cur.execute("DELETE FROM prehension WHERE subject=%s OR object=%s", (slug, slug))
                cur.execute("DELETE FROM occasion WHERE slug=%s", (slug,))
        oc.commit()


if __name__ == "__main__":
    sys.exit(run())
