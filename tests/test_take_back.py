"""The take-back door (story-put-the-old-state-back, Hallie 6/12).

Writes land at once; POST /take-back is the undo — a precise reversal through the
grammar (dissolved_at set, rows stay; supersedes-not-delete), never a countdown.

In-process only: TestClient against the app — it does NOT touch the running :8011
server, but it DOES hit the live database (db.connect reads PENELOPE_DATABASE_URL).
So these tests leave the graph clean by the feature's own mechanism: everything a
test births, the test takes back. Residue is exactly what the grammar keeps —
dissolved prehension rows and rested/annotated occasions, all of whose content
starts with the MARK below so a reader knows whose they are.

Skip-on-no-DB pattern follows penelope/test_plan_only_lens.py.

Run: pytest tests/test_take_back.py -v
"""
from __future__ import annotations

from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

MARK = "TAKE-BACK DOOR SELF-TEST"
BY = "selftest"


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


def _open_remainder_slugs(client) -> set[str]:
    return {r["slug"] for r in client.get("/remainders").json()}


def _drop(client, content: str) -> str:
    resp = client.post("/remainders", json={"content": content, "reported_by": BY})
    assert resp.status_code == 200, resp.text
    return resp.json()["slug"]


# ─── the remainder flow: birth a scrap, take it back, it leaves every read ───────

def test_remainder_taken_back_vanishes_from_remainders():
    client = _try_client()
    slug = _drop(client, f"{MARK}: a scrap meant to vanish")
    assert slug in _open_remainder_slugs(client)

    tb = client.post("/take-back", json={"by": BY, "remainder": slug})
    assert tb.status_code == 200, tb.text
    out = tb.json()
    assert out["by"] == BY
    assert out["took_back"], "expected at least the felt-miss edge to dissolve"
    assert all(e["predicate"] in ("felt-miss", "prehends") for e in out["took_back"])
    assert out["rested_via"]["predicate"] == "divides-into"

    assert slug not in _open_remainder_slugs(client), (
        "a taken-back remainder must leave GET /remainders")
    # taking it back twice: the gesture is already unsaid — 404, cleanly
    again = client.post("/take-back", json={"by": BY, "remainder": slug})
    assert again.status_code == 404, again.text


# ─── the hit flow: sign a verdict, take it back, closure reopens ─────────────────

def test_hit_taken_back_reopens_closure():
    client = _try_client()
    story = _drop(client, f"{MARK}: a story stand-in to sign and unsign")
    try:
        rq = client.post(f"/stories/{story}/require-signoff",
                         json={"by": BY, "asked_by": BY})
        assert rq.status_code == 200, rq.text
        closure = client.get(f"/stories/{story}/closure").json()
        assert closure["closed_all"] is False
        assert f"frame-{BY}" in closure["open"]

        so = client.post(f"/stories/{story}/sign-off",
                         json={"by": BY, "verdict": "hit",
                               "felt": f"{MARK}: looked landed for a moment"})
        assert so.status_code == 200, so.text
        hit = so.json()["hit"]
        assert client.get(f"/stories/{story}/closure").json()["closed_all"] is True

        tb = client.post("/take-back", json={"by": BY, "hit": hit})
        assert tb.status_code == 200, tb.text
        assert any(e["predicate"] == "lands-on" for e in tb.json()["took_back"])

        closure = client.get(f"/stories/{story}/closure").json()
        assert closure["closed_all"] is False, "taking the hit back must reopen closure"
        assert f"frame-{BY}" in closure["open"]
        # the verdict is already unsaid — 404, cleanly
        assert client.post("/take-back", json={"by": BY, "hit": hit}).status_code == 404
    finally:
        # leave clean by the feature's own mechanism: unsay the owe (edge_id door,
        # own line — require-signoff spoke in BY's line via asked_by), then the
        # stand-in itself.
        for e in client.get("/prehensions").json():
            if (e["subject"] == f"frame-{BY}" and e["predicate"] == "owes-signoff"
                    and e["object"] == story):
                client.post("/take-back", json={"by": BY, "edge_id": e["id"]})
        client.post("/take-back", json={"by": BY, "remainder": story})


# ─── the plan flow: plan, unsay the plans-edge ───────────────────────────────────

def test_plan_taken_back():
    client = _try_client()
    cut = _drop(client, f"{MARK}: a sprint stand-in")
    story = _drop(client, f"{MARK}: a planned stand-in")
    try:
        p = client.post(f"/sprints/{cut}/plan", json={"story_slug": story})
        assert p.status_code == 200, p.text

        tb = client.post("/take-back",
                         json={"by": BY, "plan": {"sprint": cut, "story": story}})
        assert tb.status_code == 200, tb.text
        assert tb.json()["took_back"][0]["predicate"] == "plans"
        # already unsaid — 404
        again = client.post("/take-back",
                            json={"by": BY, "plan": {"sprint": cut, "story": story}})
        assert again.status_code == 404, again.text
    finally:
        client.post("/take-back", json={"by": BY, "remainder": cut})
        client.post("/take-back", json={"by": BY, "remainder": story})


# ─── the escape hatch: own gesture only ──────────────────────────────────────────

def test_edge_id_is_own_line_only():
    client = _try_client()
    slug = _drop(client, f"{MARK}: somebody else's gesture")
    try:
        fm = [e for e in client.get("/prehensions").json()
              if e["object"] == slug and e["predicate"] == "felt-miss"]
        assert fm, "the dropped remainder must carry a live felt-miss edge"
        edge = fm[0]
        deny = client.post("/take-back",
                           json={"by": "not-selftest", "edge_id": edge["id"]})
        assert deny.status_code == 403, deny.text
        allow = client.post("/take-back", json={"by": BY, "edge_id": edge["id"]})
        assert allow.status_code == 200, allow.text
        # already dissolved — 404, distinguished from never-existed
        again = client.post("/take-back", json={"by": BY, "edge_id": edge["id"]})
        assert again.status_code == 404, again.text
    finally:
        client.post("/take-back", json={"by": BY, "remainder": slug})


# ─── the window carries her ruling: undo works later too (6/12, "Can't undo
# later -- why need window for update?"). The constant survives only as the one
# place a future ruling could tighten it — this test pins the ruling so a quiet
# revert to a short window fails loudly. No live edge is probed (with a wide
# window a probe would DISSOLVE real history, not refuse).

def test_the_window_carries_her_ruling():
    from penelope import service
    amount, unit = service.TAKE_BACK_WINDOW.split()
    assert unit.rstrip("s") in {"year", "decade"} and int(amount) >= 1, (
        f"TAKE_BACK_WINDOW={service.TAKE_BACK_WINDOW!r} — tightening it overturns "
        "her 6/12 ruling (undo works later); do that by a recorded ruling, not a constant")


# ─── the door's shape: exactly one target; missing targets 404 ───────────────────

def test_exactly_one_target():
    client = _try_client()
    none = client.post("/take-back", json={"by": BY})
    assert none.status_code == 422
    two = client.post("/take-back",
                      json={"by": BY, "hit": "hit-x", "remainder": "rem-y"})
    assert two.status_code == 422
    ghost = client.post("/take-back",
                        json={"by": BY, "hit": "hit-take-back-no-such-gesture"})
    assert ghost.status_code == 404
