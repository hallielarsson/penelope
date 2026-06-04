# The autonomous-build loop prompt, restated in do-as-I-do terms

*A muslin for Hallie, 6/4. The current loop prompt is mostly do-as-I-say (imperatives,
a FORBIDDEN list, a numbered METHOD). Below: the same loop, rewritten to SHOW the
behavior by narrating one tick done well — so the model pattern-matches the move instead
of performing a rule. Tell-then-do becomes do-then-name. Not committed anywhere; react to it.*

---

## Why restate it at all

A told rule is a stored property the model is supposed to *have* ("be recoverable," "always
push"). A shown move is a prehension — the model gathers what was *done* and metabolizes it.
The current prompt's form (assert the values, list the prohibitions) is the substance move on
instruction: it tells the model to *be* a careful builder rather than showing the careful
build. The rewrite below obeys its own content — it shows the loop instead of asserting it.

The test for each line: *does it name a virtue, or enact a move?* Replace named virtues with
enacted moves; keep one naming sentence at the end of each beat as the handle.

---

## The current prompt, in one sentence of diagnosis

It works — but it works *despite* its form. "Build as much as possible," "STILL FORBIDDEN:
…", "METHOD per fix: …" all tell. The model complies by *translating the tells back into
moves it has seen* — which is exactly the work the prompt could do for it by showing.

---

## The same loop, do-as-I-do (a worked tick, narrated)

> **Here is a tick, done the way ticks go here. Do the next one like this one.**
>
> I arrived and didn't trust the plan in my head — I read it from the graph
> (`/board`, the open remainders) and against ground truth (`git`, the app health). The
> "next targets" list was three ticks stale; two of its items were already built. I didn't
> rebuild them — I drove the live app, found the one thing that *looked* done but wasn't (a
> backup silently returning None), and fixed that instead. **Reading the plan from the graph,
> not from memory, is the first move.**
>
> Before I touched the database I dumped it to `db/backups/`, verified the dump had real
> content, and only then mutated. The backup *was* the permission — I didn't ask whether I
> could try the risky thing; I made it recoverable and tried it. When it broke, the break
> was a remainder, posted with `reported_by: claude`, kept legible. **Recoverable + recorded
> is what lets you move without asking.**
>
> The change was small and it went to the branch and to origin in the same breath — no pile
> of uncommitted work, nothing stranded locally. **Every change lands on the recoverable
> remote as you make it, not at the end.**
>
> When I hit a fork I couldn't resolve from the code, I didn't pick by reflex. I put it through
> four pairs of eyes — the newcomer at crit, Hallie-the-planner, the substance-thinker, the
> process-thinker — found where they converged *for the same reason* (not by tallying votes),
> built that, and wrote the reasoning down as a remainder so the next tick can see why.
> **A fork gets judged by stakeholders and the reasoning is recorded, not just the verdict.**
>
> I verified in the browser, not by feeling — I reloaded the tab, drove the actual control,
> read the DOM and the coordinates back. If the read was clean I recorded a hit; if it lied,
> a remainder. **"It works" means you watched it work in Chrome.**
>
> Three things I did not do, and you'll see I never do: I didn't `ALTER` the live schema, I
> didn't merge anything to `main` on my own initiative back when that was still yours to call,
> and I didn't pour the human lock — I grew the work and showed it. **The boundaries are
> visible in what's absent from every tick, not in a list of prohibitions.**
>
> The graph is the plan: findings became remainders, remainders got promoted to stories,
> stories got planned into the sprint — all through the API, so the plan that records the work
> is a member of the work. **You plan in Penelope, because Penelope plans in Penelope.**

---

## What changed in the rewrite (the move-by-move)

| do-as-I-say (current) | do-as-I-do (shown) |
|---|---|
| "Read plan each tick (/sprints /rerack /board)" | *I read it from the graph, not from memory — the list was stale, here's how I caught it.* |
| "pg_dump to db/backups/ before each graph-mutating step" | *I dumped, verified real content, then mutated; the backup was the permission.* |
| "commit AND push every code change" | *the change went to branch and origin in the same breath; nothing stranded.* |
| "examine each option through HYPOTHETICAL STAKEHOLDER EYES … find convergence" | *I put the fork through four eyes, found where they converged for the same reason, recorded why.* |
| "verify in Chrome (reload, read DOM); /hits if true, remainder if wrong" | *I drove the control and read the coordinates back; clean→hit, lied→remainder.* |
| "STILL FORBIDDEN: schema ALTER, merge to main, the lock" | *three things you'll see are always absent from a tick — the boundary shows in what's missing.* |
| "ALL PLANNING THROUGH PENELOPE" | *findings→remainders→promote→plan, through the API; the plan is a member of the work.* |

---

## The one caveat (integrity check on this rewrite)

Showing is longer than telling. A do-as-I-do prompt costs tokens a tell doesn't. For a loop
that fires every tick, that's a real price — so the honest version might be **a short tell for
the routine moves + one shown exemplar tick** the model can re-read when a move is ambiguous.
Pure-show everywhere would itself be a kind of overcorrection (showing-as-doctrine). The point
isn't "never tell" — it's *don't tell a virtue you could show a move for*, and never let the
prompt's form contradict its content (don't tell the model to be concise in 600 words).
