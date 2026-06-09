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

from .service import become, prehend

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
    sha_subject: str | None = None  # the commit's subject line (becomes the occasion content)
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
        subject = message.strip().splitlines()[0].strip() if message.strip() else None
        result.append(CommitPerishing(
            sha=sha.strip(), rotation_tag=tag_for.get(sha.strip()), sha_subject=subject,
            serves=serves, superseded=sup, remainder=rem, locus=loc,
        ))
    return result


def record(conn: psycopg.Connection, repo_dir: str = ".") -> int:
    """Sync git history into the spike grammar NATIVE — the BIG-HAMARTIA fix.

    Commit-as-perishing in the one-table grammar: a commit is an OCCASION that
    BECAME (slug `commit-<sha>`, content = its subject, became_by = the sha), and
    the `Penelope-serves:` trailer is a `commit-<sha> --serves--> <story>`
    prehension — the WITNESS edge ("implemented-by IS commit-perishing generalized",
    rem-next-sprints-sketch). A `Penelope-supersedes:` trailer is a separate
    `commit-<sha> --supersedes--> <old-story>` edge (the backward-pointing version
    edge the `perishing` compat-view reads). rotation_tag + locus + remainder ride
    in the prehension's `note`/`line`.

    NOT the old `INSERT INTO perishing` — that became a compat VIEW at the spike
    cutover and 500s (FeatureNotSupported). Followed the meaning, not the dead
    column shape (death-mask trap). Idempotent: become revises, prehend upserts-
    with-revive. Returns serves-edges newly laid (rowcount delta). Only serves a
    slug that is a real proposition — a commit can't perish into a never-proposed
    story (loud skip, not silent invention)."""
    history = read_history(repo_dir)
    recorded = 0
    with conn.cursor() as cur:
        cur.execute("SELECT slug FROM proposition")
        known = {r[0] for r in cur.fetchall()}
    for cp in history:
        # a commit serves a STORY (which lures the sublime), never the sublime DIRECTLY —
        # the sublime is lured-toward, never grasped/served (no_grasping_the_sublime, the
        # constraint shipped this session). An old `Penelope-serves: sublime-*` trailer is a
        # category error; skip it loudly (the work perished toward the story, not the horizon).
        served = [s for s in cp.serves if s in known and not s.startswith("sublime")]
        if not served:
            continue  # don't invent a proposition; skip loudly via the return delta
        commit_slug = f"commit-{cp.sha[:12]}"
        # the commit BECOMES an occasion (idempotent re-become revises its subject)
        subject = (cp.remainder or "").strip()
        become(conn, commit_slug, cp.sha_subject or commit_slug, became_by=cp.sha)
        # a serves-edge per story — the witness that this commit perished INTO it.
        # rotation_tag rides the line (the observer-thread); locus rides the note.
        note = "; ".join(p for p in (
            f"locus:{cp.locus}" if cp.locus else None,
            f"remainder:{cp.remainder}" if cp.remainder else None,
        ) if p) or None
        for slug in served:
            # prehend returns the edge id, not a delta; count by checking liveness first.
            existed = _serves_live(conn, commit_slug, slug)
            prehend(conn, commit_slug, "serves", slug,
                    line=cp.rotation_tag, note=note)
            if not existed:
                recorded += 1
        # the superseded slug, like the serves slug, must be a real proposition —
        # a supersedes-trailer naming an unknown slug must NOT crash the sync. Skip it.
        if cp.superseded and cp.superseded in known:
            prehend(conn, commit_slug, "supersedes", cp.superseded, line=cp.rotation_tag)
    conn.commit()
    return recorded


def _serves_live(conn: psycopg.Connection, commit_slug: str, story: str) -> bool:
    """Is the serves-edge already live? (so record() can report a true newly-laid delta)."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT 1 FROM live_prehension WHERE subject=%s AND predicate='serves' AND object=%s",
            (commit_slug, story),
        )
        return cur.fetchone() is not None


def commits_for(conn: psycopg.Connection, slug: str) -> list[dict]:
    """Aggregation: the commits (perishings) that contribute to a proposition.
    This is the payoff of commit-as-salt — a live story shows the actual work that
    perished toward it, BY LINEAGE (the live `serves` edges), not a status field.
    Reads native now (the spike grammar), not the commit_sha-NULLing compat view —
    so commit_sha/rotation_tag/locus actually come back. (story-commits-rolled-to-projection)"""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT o.became_by                       AS commit_sha,
                   lp.line                            AS rotation_tag,
                   lp.note                            AS note,
                   o.content                          AS subject,
                   lp.created_at                       AS perished_at
              FROM live_prehension lp
              JOIN occasion o ON o.slug = lp.subject
             WHERE lp.predicate = 'serves' AND lp.object = %s
             ORDER BY lp.created_at DESC
            """,
            (slug,),
        )
        cols = [c.name for c in cur.description]
        return [dict(zip(cols, row)) for row in cur.fetchall()]
