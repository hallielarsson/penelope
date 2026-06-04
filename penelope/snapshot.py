"""DB snapshots at sprint bounds (rem-feature-hallie-bonus-db-backups).

A sprint boundary is a commit-point in the perishing metaphysics — the moment the
plan re-racks. It deserves a snapshot, so experimentation is recoverable and a bad
re-rack can be rolled back. We pg_dump to db/backups/ when a sprint becomes current
or a reflow grieves the society.

Best-effort by design: a failed/absent pg_dump must NEVER block the sprint operation
itself. We swallow errors and return the path (or None) so callers can log but not fail.
"""
from __future__ import annotations

import os
import pathlib
import subprocess
import sys
from datetime import datetime, timezone

from . import db

BACKUP_DIR = pathlib.Path(__file__).resolve().parent.parent / "db" / "backups"


def _dsn_parts() -> dict[str, str]:
    """Parse the DSN into pg_dump env/args. Supports postgresql://user:pw@host:port/name."""
    from urllib.parse import urlparse

    u = urlparse(db.dsn())
    return {
        "host": u.hostname or "localhost",
        "port": str(u.port or 5432),
        "user": u.username or "penelope",
        "password": u.password or "",
        "dbname": (u.path or "/penelope").lstrip("/") or "penelope",
    }


def snapshot(reason: str, *, now: datetime | None = None) -> str | None:
    """pg_dump the PLAN (the `public` schema) to db/backups/penelope-<reason>-<ts>.sql.
    Returns the path, or None if pg_dump is unavailable / failed (never raises). `reason`
    is slugified into the filename so a snapshot says why it was taken.

    Scoped to `--schema=public` ON PURPOSE (rem-snapshot-dumped-whole-db-broke-on-spike):
    a sprint-bound backup is a perishing-record of the PLAN's commit-point. Any isolated
    experimental schema (e.g. `spike`, the strangler muslin, owned by another role) is a
    DIFFERENT society — not the plan, and disposable via DROP SCHEMA. A whole-DB dump as
    the app role reached into spike's sequences and got `permission denied`, aborting the
    ENTIRE dump and silently returning None — so every sprint bound since the spike was
    created backed up NOTHING while looking installed. Dump the plan; let the spike perish
    on its own.

    Best-effort but NOT silent: a failed dump logs pg_dump's stderr to a sibling .err file
    AND to stderr, so a dead backup can't masquerade as a live one (it still never blocks
    the sprint op)."""
    try:
        BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        stamp = (now or datetime.now(timezone.utc)).strftime("%Y%m%d-%H%M%S")
        safe = "".join(c if c.isalnum() or c in "-_" else "-" for c in reason)[:48]
        out = BACKUP_DIR / f"penelope-{safe}-{stamp}.sql"
        p = _dsn_parts()
        env = {**os.environ, "PGPASSWORD": p["password"]}
        with out.open("w") as fh:
            r = subprocess.run(
                # --schema=public: back up the PLAN only, never another society's schema.
                ["pg_dump", "-h", p["host"], "-p", p["port"], "-U", p["user"],
                 "--schema=public", p["dbname"]],
                stdout=fh, stderr=subprocess.PIPE, env=env, timeout=60,
            )
        if r.returncode != 0:
            out.unlink(missing_ok=True)
            # surface the failure — a swallowed-silent backup is the trap we just hit.
            err = (r.stderr or b"").decode("utf-8", "replace").strip()
            msg = f"[snapshot] pg_dump FAILED (reason={reason!r}, rc={r.returncode}): {err}"
            print(msg, file=sys.stderr)
            try:
                (BACKUP_DIR / f"penelope-{safe}-{stamp}.FAILED.log").write_text(msg + "\n")
            except Exception:
                pass
            return None
        return str(out)
    except Exception as e:
        print(f"[snapshot] error (reason={reason!r}): {e}", file=sys.stderr)
        return None
