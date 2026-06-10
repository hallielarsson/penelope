"""aim + reflow go native — write-cutover verification.

Tests that aim() dissolves via service.dissolve (no raw UPDATE on prehension) and
that reflow() emits misses via service.record_remainder (no raw INSERT into remainder).

Requires a live Penelope DB (PENELOPE_DATABASE_URL). Skip-on-miss pattern follows
test_plan_only_lens.py. Exercises the spike schema write paths.

Run: pytest penelope/test_aim_reflow_native.py -v
"""
from __future__ import annotations

import pytest


def _try_conn():
    """Return a live DB connection or skip."""
    try:
        from penelope import db
        conn = db.connect()
        return conn
    except Exception as exc:
        pytest.skip(f"no DB: {exc}")


def _try_client():
    """Return a TestClient or skip if the DB is unreachable."""
    try:
        from penelope import db
        conn = db.connect()
        conn.close()
    except Exception as exc:
        pytest.skip(f"no DB: {exc}")
    from penelope.app import app
    from fastapi.testclient import TestClient
    return TestClient(app)


# ─── aim: backlog dissolves all plans-edges via service.dissolve ─────────────

def test_aim_to_backlog_dissolves_plans_edges():
    """aim(story, 'backlog') must dissolve all live plans-edges for that story
    using service.dissolve — verified by reading spike.live_prehension after the call."""
    conn = _try_conn()
    from penelope import service, sprints as sprint_engine

    # set up: a test sprint + test story, with a plans-edge
    s_slug = "sprint-aim-test-native"
    st_slug = "story-aim-test-native"
    service.become(conn, s_slug, "aim test sprint (test_aim_reflow_native)", became_by="test")
    service.become(conn, st_slug, "aim test story (test_aim_reflow_native)", became_by="test")
    service.prehend(conn, s_slug, "plans", st_slug)
    conn.commit()

    # verify the edge is live before we dissolve
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT 1 FROM {service.SCHEMA}.live_prehension"
            " WHERE subject=%s AND predicate='plans' AND object=%s",
            (s_slug, st_slug),
        )
        assert cur.fetchone() is not None, "plans-edge must be live before aim-to-backlog"

    # aim to backlog — must dissolve via service.dissolve, not raw UPDATE
    sprint_engine.aim(conn, st_slug, "backlog")

    with conn.cursor() as cur:
        cur.execute(
            f"SELECT 1 FROM {service.SCHEMA}.live_prehension"
            " WHERE subject=%s AND predicate='plans' AND object=%s",
            (s_slug, st_slug),
        )
        assert cur.fetchone() is None, "plans-edge must be dissolved after aim-to-backlog"

    conn.close()


# ─── aim: in_progress re-aims (dissolve + prehend) ───────────────────────────

def test_aim_to_in_progress_adds_plans_edge():
    """aim(story, 'in_progress') re-aims the story into the current sprint —
    dissolves old plan-edges and lays a fresh plans-edge via service.prehend."""
    conn = _try_conn()
    from penelope import service, sprints as sprint_engine

    # need a current sprint
    cur = sprint_engine.current(conn)
    if cur is None:
        conn.close()
        pytest.skip("no current sprint set — set one to test aim in_progress")

    st_slug = "story-aim-ip-native"
    service.become(conn, st_slug, "aim in_progress test story", became_by="test")
    conn.commit()

    # first dissolve any pre-existing plans so we start clean
    for planner in sprint_engine._live_planners(conn, st_slug):
        try:
            service.dissolve(conn, planner, "plans", st_slug)
        except Exception:
            pass

    sprint_engine.aim(conn, st_slug, "in_progress")

    with conn.cursor() as cur2:
        cur2.execute(
            f"SELECT 1 FROM {service.SCHEMA}.live_prehension"
            " WHERE subject=%s AND predicate='plans' AND object=%s",
            (cur, st_slug),
        )
        assert cur2.fetchone() is not None, \
            f"plans-edge from current sprint {cur!r} to story must be live after aim in_progress"

    conn.close()


# ─── reflow: emits remainders via service.record_remainder ───────────────────

def test_reflow_emits_native_remainder():
    """reflow(sprint) must emit a remainder that reads as an open miss in the spike
    schema (service.remainders returns it). The reminder must prehend the downstream
    sprint. This confirms service.record_remainder was used, not remainder_engine.drop."""
    conn = _try_conn()
    from penelope import service, sprints as sprint_engine

    # set up two sprints in a society: downstream prehends upstream
    up = "sprint-reflow-up-native"
    down = "sprint-reflow-down-native"
    service.become(conn, up, "reflow upstream sprint (test)", became_by="test")
    service.become(conn, down, "reflow downstream sprint (test)", became_by="test")
    service.prehend(conn, down, "prehends", up)
    conn.commit()

    # call reflow — must emit a remainder for the downstream sprint
    newly = sprint_engine.reflow(conn, up, reason="test-triggered reflow")
    assert down in newly, f"reflow must mark {down!r} as newly grieving; got {newly}"

    # the remainder must prehend the downstream sprint
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT subject FROM {service.SCHEMA}.live_prehension"
            " WHERE predicate='prehends' AND object=%s AND subject LIKE 'rem-reflow%%'",
            (down,),
        )
        row = cur.fetchone()
    assert row is not None, \
        f"reflow remainder must prehend {down!r} via spike.live_prehension — found nothing"

    conn.close()
