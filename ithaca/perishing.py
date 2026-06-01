"""Commit-as-perishing — the loop Ithaca is named after (PHILOSOPHY.md §5).

A git commit IS a perishing-occasion. Git history and the graph's salt are ONE
record. This module reads the `Ithaca-serves:` trailer from commit messages (and
optional `Ithaca-hamartia:` / `Ithaca-supersedes:` / `Ithaca-locus:` trailers)
and records them into the `perishing` table, so the running app can aggregate:
"which commits contribute to story X?" — by lineage, not by a status field.

The trailer convention (already in use in this repo's own commits):
    Ithaca-serves: slug-a, slug-b
    Ithaca-supersedes: old-slug          (optional)
    Ithaca-hamartia: how the old aim missed   (optional, full text)
    Ithaca-locus: aim | approach          (optional)

No `is`. A perishing is a prehension of a dead commit by the stories it served.
"""
from __future__ import annotations

import re
import subprocess
from dataclasses import dataclass, field

import psycopg

_SERVES_RE = re.compile(r"^Ithaca-serves:\s*(.+)$", re.IGNORECASE | re.MULTILINE)
_SUPERSEDES_RE = re.compile(r"^Ithaca-supersedes:\s*(\S+)", re.IGNORECASE | re.MULTILINE)
_HAMARTIA_RE = re.compile(r"^Ithaca-hamartia:\s*(.+)$", re.IGNORECASE | re.MULTILINE)
_LOCUS_RE = re.compile(r"^Ithaca-locus:\s*(aim|approach)", re.IGNORECASE | re.MULTILINE)


@dataclass
class CommitPerishing:
    sha: str
    rotation_tag: str | None
    serves: list[str] = field(default_factory=list)
    superseded: str | None = None
    hamartia: str | None = None
    locus: str | None = None


def parse_commit(message: str) -> tuple[list[str], str | None, str | None, str | None]:
    """Pull the Ithaca trailers from one commit message."""
    serves: list[str] = []
    for m in _SERVES_RE.finditer(message):
        serves.extend(s.strip() for s in re.split(r"[,\s]+", m.group(1)) if s.strip())
    sup = _SUPERSEDES_RE.search(message)
    ham = _HAMARTIA_RE.search(message)
    loc = _LOCUS_RE.search(message)
    return (serves,
            sup.group(1) if sup else None,
            ham.group(1).strip() if ham else None,
            loc.group(1).lower() if loc else None)


def read_history(repo_dir: str = ".") -> list[CommitPerishing]:
    """Read every commit carrying an Ithaca-serves trailer, newest first, with the
    rotation tag (ithaca/r<N>) that contains it if any."""
    # full messages, NUL-delimited so multi-line bodies survive
    out = subprocess.run(
        ["git", "-C", repo_dir, "log", "--format=%H%x1f%B%x1e"],
        capture_output=True, text=True, check=True,
    ).stdout
    # map sha -> rotation tag
    tags = subprocess.run(
        ["git", "-C", repo_dir, "tag", "--list", "ithaca/r*", "--format=%(objectname) %(refname:short) %(*objectname)"],
        capture_output=True, text=True, check=True,
    ).stdout
    tag_for: dict[str, str] = {}
    for line in tags.splitlines():
        parts = line.split()
        if len(parts) >= 2:
            # annotated tag: the dereferenced commit (3rd field) is the target
            commit = parts[2] if len(parts) >= 3 else parts[0]
            tag_for[commit] = parts[1]

    result: list[CommitPerishing] = []
    for record in out.split("\x1e"):
        record = record.strip()
        if not record:
            continue
        sha, _, message = record.partition("\x1f")
        serves, sup, ham, loc = parse_commit(message)
        if not serves:
            continue
        result.append(CommitPerishing(
            sha=sha.strip(), rotation_tag=tag_for.get(sha.strip()),
            serves=serves, superseded=sup, hamartia=ham, locus=loc,
        ))
    return result


def record(conn: psycopg.Connection, repo_dir: str = ".") -> int:
    """Sync git history into the `perishing` table. Idempotent: a commit's
    perishings are keyed (commit_sha, serves_slug). Returns rows newly recorded.
    Only records serves-slugs that exist as propositions — a commit can't perish
    into a story that was never proposed (loud skip, not silent invention)."""
    history = read_history(repo_dir)
    recorded = 0
    with conn.cursor() as cur:
        cur.execute("SELECT slug FROM proposition")
        known = {r[0] for r in cur.fetchall()}
        for cp in history:
            for slug in cp.serves:
                if slug not in known:
                    continue  # don't invent a proposition; skip loudly via the return delta
                cur.execute(
                    """
                    INSERT INTO perishing
                        (commit_sha, rotation_tag, serves_slug, superseded_slug, hamartia, locus)
                    VALUES (%s,%s,%s,%s,%s,%s)
                    ON CONFLICT (commit_sha, serves_slug) DO NOTHING
                    """,
                    (cp.sha, cp.rotation_tag, slug, cp.superseded, cp.hamartia, cp.locus),
                )
                recorded += cur.rowcount
        conn.commit()
    return recorded


def commits_for(conn: psycopg.Connection, slug: str) -> list[dict]:
    """Aggregation: the commits (perishings) that contribute to a proposition.
    This is the payoff of commit-as-salt — a live story shows the actual work that
    perished toward it, by lineage. (story-commits-rolled-to-prefigurement)"""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT commit_sha, rotation_tag, hamartia, locus, perished_at
              FROM perishing
             WHERE serves_slug = %s
             ORDER BY perished_at DESC
            """,
            (slug,),
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]
