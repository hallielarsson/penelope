"""Inertia, phase-bands, and grief-cost — the engine that makes Penelope more than
a tracker (PHILOSOPHY.md §1.3, §10).

Nothing here is stored as truth. Inertia is a COMPUTED read: resistance to change
= age × (how long held while prehended) + confidence + live-prehension-density.
A fact can be high-density/low-inertia (load-bearing but green — cheap to revise
now) or low-density/high-inertia (an old quiet axiom the whole graph grew up
assuming — pure density would wrongly mark it cheap). Inertia protects the second.

Grief-cost (§10): "this axiom is false — where did we depend on it, where did it
sneak in, what will it cost to grieve?" = the transitive prehension closure
pointing at it, summed by inertia. The number you can read BEFORE you pay it. No
substance tracker can answer this — none stores why-we-depend as live prehension.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

import psycopg

# Inertia weights. Lean on confidence + age over raw density on purpose: density
# alone wrongly marks a quiet old axiom cheap. (Same shape as rhizome's reference
# cmd_inertia — reimplemented here; Penelope owns its engine, no edge subprocess.)
W_AGE = 0.4
W_CONF = 0.3
W_DENSITY = 0.3
AGE_SCALE_DAYS = 90.0  # days-held at which the age term saturates


@dataclass
class Inertia:
    slug: str
    inertia: float
    band: str           # the coarse phase the inertia sits in
    age_days: float
    confidence: float
    density: int        # live prehensions pointing AT this proposition


def _band(inertia: float, locked: bool) -> str:
    """Where this inertia sits on the one continuous volatile→locked scale.
    `locked` is inertia = ∞ by human fiat — not computed, declared."""
    if locked:
        return "locked"
    if inertia >= 0.66:
        return "salt"      # high, earned — precipitated, not minted
    if inertia >= 0.25:
        return "fluid"     # low momentum — concrescing
    return "volatile"      # massless — entertained, unfollowed


def inertia_of(conn: psycopg.Connection, slug: str, *, now: datetime | None = None) -> Inertia:
    """Compute one proposition's inertia as a live read."""
    now = now or datetime.now(timezone.utc)
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT p.confidence, p.updated_at, (p.phase = 'locked') AS locked,
                   COALESCE(d.density, 0) AS density
              FROM proposition p
              LEFT JOIN prehension_density d ON d.slug = p.slug
             WHERE p.slug = %s
            """,
            (slug,),
        )
        row = cur.fetchone()
    if row is None:
        raise KeyError(f"no proposition: {slug}")
    confidence, updated_at, locked, density = row
    age_days = max((now - updated_at).total_seconds() / 86400.0, 0.0)
    age_term = min(age_days / AGE_SCALE_DAYS, 1.0)
    # density term: diminishing — being prehended by many is heavy but not linear.
    density_term = 1.0 - (1.0 / (1.0 + density))
    inertia = W_AGE * age_term + W_CONF * float(confidence) + W_DENSITY * density_term
    return Inertia(slug, round(inertia, 4), _band(inertia, locked),
                   round(age_days, 2), float(confidence), int(density))


def prehension_closure(conn: psycopg.Connection, slug: str) -> set[str]:
    """The transitive set of propositions that (directly or indirectly) prehend
    `slug` — everything that would have to re-concresce if `slug` changed. This is
    'where did we depend on it, where did it sneak in.' Walks live prehensions only
    (currency is being-prehended-now); cycle-safe."""
    seen: set[str] = set()
    frontier = [slug]
    with conn.cursor() as cur:
        while frontier:
            current = frontier.pop()
            cur.execute(
                "SELECT subject FROM live_prehension WHERE object = %s",
                (current,),
            )
            for (subject,) in cur.fetchall():
                if subject not in seen:
                    seen.add(subject)
                    frontier.append(subject)
    seen.discard(slug)  # the closure is the DEPENDENTS, not the fact itself
    return seen


@dataclass
class GriefCost:
    slug: str
    dependents: list[str]
    total_inertia: float    # sum of inertia over the closure — the cost to grieve
    heaviest: list[tuple[str, float]]  # top dependents by inertia (where it hurts most)


def grief_cost(conn: psycopg.Connection, slug: str, *, now: datetime | None = None) -> GriefCost:
    """How much would it cost to grieve `slug` (declare it false and re-concresce
    everything that leaned on it)? = the transitive prehension closure, summed by
    inertia. Read this BEFORE you unlock/falsify. False salt is the most expensive:
    structure concresced on a foundation that was never real (PHILOSOPHY.md §10)."""
    closure = prehension_closure(conn, slug)
    costs = [(dep, inertia_of(conn, dep, now=now).inertia) for dep in closure]
    costs.sort(key=lambda x: x[1], reverse=True)
    total = round(sum(c for _, c in costs), 4)
    return GriefCost(slug, sorted(closure), total, costs[:5])
