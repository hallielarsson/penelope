"""People Are Real (r10) — the users table.

People were ad-hoc `user-frame` propositions; reported_by / assignment / locked_by
/ sign-off all leaned on a person-entity that didn't exist. This makes the actor
real and identified, case-folded so 'Claude' and 'claude' are one person — without
contradicting "no substance": a USER is an actor (who perceives, holds, signs), not
a planning-proposition. The user-FRAME (the seat read/spoken FROM) stays a
proposition; the user occupies it.

Each user gets a paired seat proposition (kind='user-frame', slug 'frame-<key>')
so the existing assignment/spoken-from machinery keeps working — but the seat now
points at a real user via the user's handle_key.
"""
from __future__ import annotations

import psycopg


def frame_slug(handle: str) -> str:
    return f"frame-{handle.strip().lower()}"


def get_or_create(conn: psycopg.Connection, handle: str, *, kind: str = "human") -> dict:
    """Resolve a handle to a real user (case-folded), creating it if new, plus its
    paired seat-frame proposition. Returns {id, handle, handle_key, frame}."""
    h = handle.strip()
    key = h.lower()
    with conn.cursor() as cur:
        cur.execute("SELECT id, handle FROM app_user WHERE handle_key = %s", (key,))
        row = cur.fetchone()
        if row is None:
            cur.execute(
                "INSERT INTO app_user (handle, kind) VALUES (%s,%s) RETURNING id, handle",
                (h, kind),
            )
            row = cur.fetchone()
        uid, disp = row
        fslug = frame_slug(h)
        # the seat-frame occasion (the standpoint this user reads/speaks from). On the spike
        # canon `proposition` is a VIEW whose `kind` is COMPUTED (frame-* → user-frame), so we
        # can't INSERT the legacy row — we BECOME the occasion natively. kind falls out of the
        # frame- slug shape; phase is read from density. (Was a 500 on the spike canon:
        # rem-miss-found-r71-building-stand-up.)
        from . import service
        service.become(conn, fslug, disp, became_by=key)
        conn.commit()
    return {"id": uid, "handle": disp, "handle_key": key, "frame": fslug}


def list_users(conn: psycopg.Connection) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT u.id, u.handle, u.handle_key, u.kind,
                   (SELECT count(*) FROM live_prehension lp
                     WHERE lp.subject = 'frame-' || u.handle_key
                       AND lp.predicate = 'completes') AS assigned_open
              FROM app_user u ORDER BY u.handle_key
            """
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]


def migrate_frames(conn: psycopg.Connection) -> dict:
    """Fold the pre-r10 ad-hoc `frame-*` propositions into real users (case-folded,
    so frame-Claude + frame-claude collapse to ONE user). Returns a report. Existing
    prehensions on the old mixed-case frame slugs are re-pointed to the canonical
    lowercase seat so assignments survive the merge."""
    report = {"users_created": [], "frames_merged": []}
    with conn.cursor() as cur:
        cur.execute(
            "SELECT slug, content FROM proposition WHERE kind = 'user-frame' AND slug LIKE 'frame-%'"
        )
        frames = cur.fetchall()
    seen_keys = set()
    for slug, content in frames:
        handle = slug[len("frame-"):]
        if not handle or handle == "substance-thinker":
            continue  # not a person (a conceptual seat)
        u = get_or_create(conn, handle)
        key = u["handle_key"]
        canonical = u["frame"]  # frame-<lowercase>
        if key not in seen_keys:
            seen_keys.add(key)
            report["users_created"].append(u["handle"])
        if slug != canonical:
            # re-point any prehensions from the mixed-case frame to the canonical one
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE prehension SET subject = %s WHERE subject = %s AND dissolved_at IS NULL",
                    (canonical, slug),
                )
                cur.execute(
                    "UPDATE prehension SET object = %s WHERE object = %s AND dissolved_at IS NULL",
                    (canonical, slug),
                )
                conn.commit()
            report["frames_merged"].append({"from": slug, "into": canonical})
    return report
