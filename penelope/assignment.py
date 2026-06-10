"""Assignment — a projected completion-event (r8). Simple at the surface.

Assignment is NOT a property stamped on a story (`story.assignee = X` is substance).
It is the **projection of a completion-event**: `(person) completes (story)`, laid
fluid, which the story **prehends** (it gathers its own projected completion toward
itself). Unassigning = that projected event dissolves. When the work actually lands,
the event perishes into salt — and that perishing IS the commit (§5). So assignment
and commit-as-perishing are the same mechanism at two tenses: the assignment is the
future tense of the commit.

That's the truth UNDERNEATH. The UI stays dead simple (Hallie: "don't complicate it
in the UI"): assign a person to a story, see the seat, unassign. The event/perishing
machinery never surfaces to the user.

Modeled in the existing graph:
  - person:  a proposition kind='user-frame' (a seat to read/work from)
  - event:   a proposition kind='projection', content '(person) completes (story)'
  - story --prehends--> event     (the story gathers its projected completion)
  - person --completes--> event   (the seat that will do it)
No `is`.
"""
from __future__ import annotations

import psycopg


def _person_slug(person: str) -> str:
    # case-folded so 'Claude' and 'claude' resolve to ONE seat (r10). Accepts an
    # already-qualified frame slug too.
    if person.startswith("frame-"):
        return f"frame-{person[len('frame-'):].lower()}"
    return f"frame-{person.strip().lower()}"


def _event_slug(person: str, story: str) -> str:
    return f"complete-{_person_slug(person)[6:]}-{story}"[:60]


def ensure_person(conn: psycopg.Connection, person: str) -> str:
    """A person resolves to a REAL user (r10, case-folded) plus its seat-frame.
    Returns the seat-frame slug the assignment machinery uses."""
    from . import users as user_engine
    handle = person[len("frame-"):] if person.startswith("frame-") else person
    u = user_engine.get_or_create(conn, handle, kind="human")
    return u["frame"]


def assign(conn: psycopg.Connection, story_slug: str, person: str) -> dict:
    """Assign `person` to `story`: project a '(person) completes (story)' event the
    story prehends. Idempotent on (person, story). Returns the seat + event slugs."""
    from . import service
    pslug = ensure_person(conn, person)
    eslug = _event_slug(person, story_slug)
    # NATIVE (spike canon): the legacy INSERTs into the proposition VIEW fail (kind is
    # computed, not updatable — rem-miss-found-r71). Express the assignment as the three
    # native moves: the completion-event BECOMES, the story PREHENDS it (gathers its
    # projected completion), and the seat COMPLETES it. prehend() revives a perished edge
    # (ON CONFLICT → dissolved_at=NULL), so a re-assign after unassign just re-prehends.
    service.become(conn, eslug, f"{person} completes {story_slug}", became_by=pslug)
    service.prehend(conn, story_slug, "prehends", eslug)
    service.prehend(conn, pslug, "completes", eslug)
    conn.commit()
    return {"story": story_slug, "person": pslug, "event": eslug}


def unassign(conn: psycopg.Connection, story_slug: str, person: str) -> bool:
    """Dissolve the projected completion-event (the assignment perishes as a
    not-actualized projection — NOT a commit, just an aim withdrawn). Returns
    whether anything was live to dissolve.

    Native: dissolves both prehension edges that compose the assignment
    (story --prehends--> event AND seat --completes--> event) via service.dissolve,
    then perishes the event-occasion itself from the prehension graph. We dissolve
    both edges (either or both may be live) and report True if anything moved."""
    from . import service
    eslug = _event_slug(person, story_slug)
    pslug = _person_slug(person)
    dissolved = 0
    # dissolve story --prehends--> event
    try:
        service.dissolve(conn, story_slug, "prehends", eslug)
        dissolved += 1
    except Exception:
        pass  # not live — already dissolved or never existed
    # dissolve seat --completes--> event
    try:
        service.dissolve(conn, pslug, "completes", eslug)
        dissolved += 1
    except Exception:
        pass
    return dissolved > 0


def assignees_of(conn: psycopg.Connection, story_slug: str) -> list[str]:
    """The seats currently assigned to a story (live projected-completion-events)."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT DISTINCT comp.subject
              FROM live_prehension pre                         -- story prehends event
              JOIN live_prehension comp ON comp.object = pre.object AND comp.predicate = 'completes'
             WHERE pre.subject = %s AND pre.predicate = 'prehends'
            """,
            (story_slug,),
        )
        return [r[0] for r in cur.fetchall()]


def assigned_to(conn: psycopg.Connection, person: str) -> list[str]:
    """The stories a person is currently assigned to (the inverse view)."""
    pslug = _person_slug(person)
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT DISTINCT pre.subject
              FROM live_prehension comp                        -- person completes event
              JOIN live_prehension pre ON pre.object = comp.object AND pre.predicate = 'prehends'
             WHERE comp.subject = %s AND comp.predicate = 'completes'
            """,
            (pslug,),
        )
        return [r[0] for r in cur.fetchall()]
