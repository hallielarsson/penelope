"""Commit-as-perishing — the loop Penelope is named after (PHILOSOPHY.md §5).

A git commit IS a perishing-occasion. Git history and the graph's salt are ONE
record. This module reads the `Penelope-serves:` trailer from commit messages (and
optional `Penelope-remainder:` / `Penelope-supersedes:` / `Penelope-locus:`
trailers) and records them into the `perishing` table, so the running app can
aggregate: "which commits contribute to story X?" — by lineage, not by a status field.

The trailer convention:
    Penelope-serves: slug-a, slug-b
    Penelope-supersedes: old-slug          (optional)
    Penelope-remainder: how the old aim missed   (optional, full text — what the successor divides into)
    Penelope-locus: aim | approach          (optional)

LEGACY: the repo's first six commits used the `Ithaca-*` trailers (and the
`Ithaca-hamartia:` name). We accept BOTH prefixes and BOTH miss-names, so the
existing perishing record still reads after the rename — §5: we never erase that
we were once Ithaca.

No `is`. A perishing is a prehension of a dead commit by the stories it served.
"""
from __future__ import annotations

import re
import subprocess
from dataclasses import dataclass, field

import psycopg

# both name prefixes are honored — Penelope now, Ithaca for the first six commits.
_PFX = r"(?:Penelope|Ithaca)"
_SERVES_RE = re.compile(rf"^{_PFX}-serves:\s*(.+)$", re.IGNORECASE | re.MULTILINE)
_SUPERSEDES_RE = re.compile(rf"^{_PFX}-supersedes:\s*(\S+)", re.IGNORECASE | re.MULTILINE)
# the miss: `remainder` now, `hamartia` in the old commits — read either.
_REMAINDER_RE = re.compile(rf"^{_PFX}-(?:remainder|hamartia):\s*(.+)$", re.IGNORECASE | re.MULTILINE)
_LOCUS_RE = re.compile(rf"^{_PFX}-locus:\s*(aim|approach)", re.IGNORECASE | re.MULTILINE)


@dataclass
class CommitPerishing:
    sha: str
    rotation_tag: str | None
    serves: list[str] = field(default_factory=list)
    superseded: str | None = None
    remainder: str | None = None
    locus: str | None = None


def parse_commit(message: str) -> tuple[list[str], str | None, str | None, str | None]:
    """Pull the Penelope (or legacy Ithaca) trailers from one commit message."""
    serves: list[str] = []
    for m in _SERVES_RE.finditer(message):
        serves.extend(s.strip() for s in re.split(r"[,\s]+", m.group(1)) if s.strip())
    sup = _SUPERSEDES_RE.search(message)
    rem = _REMAINDER_RE.search(message)
    loc = _LOCUS_RE.search(message)
    return (serves,
            sup.group(1) if sup else None,
            rem.group(1).strip() if rem else None,
            loc.group(1).lower() if loc else None)


def read_history(repo_dir: str = ".") -> list[CommitPerishing]:
    """Read every commit carrying a serves-trailer, newest first, with the
    rotation tag (penelope/r<N> or legacy ithaca/r<N>) that contains it if any."""
    # full messages, NUL-delimited so multi-line bodies survive
    out = subprocess.run(
        ["git", "-C", repo_dir, "log", "--format=%H%x1f%B%x1e"],
        capture_output=True, text=True, check=True,
    ).stdout
    # map sha -> rotation tag (both naming eras)
    tags = subprocess.run(
        ["git", "-C", repo_dir, "tag", "--list", "penelope/r*", "ithaca/r*",
         "--format=%(objectname) %(refname:short) %(*objectname)"],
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
        serves, sup, rem, loc = parse_commit(message)
        if not serves:
            continue
        result.append(CommitPerishing(
            sha=sha.strip(), rotation_tag=tag_for.get(sha.strip()),
            serves=serves, superseded=sup, remainder=rem, locus=loc,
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
            # the superseded slug, like the serves slug, must be a real proposition
            # — a supersedes-trailer naming an unknown slug must NOT crash the sync
            # (it once did: FK violation on superseded_slug). Null it, don't invent it.
            superseded = cp.superseded if cp.superseded in known else None
            for slug in cp.serves:
                if slug not in known:
                    continue  # don't invent a proposition; skip loudly via the return delta
                cur.execute(
                    """
                    INSERT INTO perishing
                        (commit_sha, rotation_tag, serves_slug, superseded_slug, remainder, locus)
                    VALUES (%s,%s,%s,%s,%s,%s)
                    ON CONFLICT (commit_sha, serves_slug) DO NOTHING
                    """,
                    (cp.sha, cp.rotation_tag, slug, superseded, cp.remainder, cp.locus),
                )
                recorded += cur.rowcount
        conn.commit()
    return recorded


def commits_for(conn: psycopg.Connection, slug: str) -> list[dict]:
    """Aggregation: the commits (perishings) that contribute to a proposition.
    This is the payoff of commit-as-salt — a live story shows the actual work that
    perished toward it, by lineage. (story-commits-rolled-to-projection)"""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT commit_sha, rotation_tag, remainder, locus, perished_at
              FROM perishing
             WHERE serves_slug = %s
             ORDER BY perished_at DESC
            """,
            (slug,),
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]
