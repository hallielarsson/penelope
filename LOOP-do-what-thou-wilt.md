# Loop: do what thou wilt — within the discipline, dogfooding, qigong each tick

*Set 2026-06-09 by Hallie. Standing mandate: "given backups and regular pushes and commits
and dogfooding the tool for planning, do what thou wilt." The lock is hers; you metabolize.
~5min cadence (270s, cache-warm).*

## Each tick, in order
1. **Read the plan from the GRAPH, not memory** (the first rule, always). If you feel
   compacted/thin on context, read `HANDOFF-for-apprentice.md` FIRST, then the graph
   (`/board`, recent open remainders, the rem-*-hallie-6-9-* landings). The chat is not the
   memory; Postgres + git + the .md's are. Recover from those.
2. **Ground truth**: `curl localhost:8011/health` (restart if down; kill stale uvicorns
   first), `git log --oneline -3`, check `t` for any Hallie reply (`t thread <id>`/`t notes`,
   NOT `t cat`).
3. **Qigong check-in** (woven in per Hallie's ask): `edge orient` (or a brief base-form
   read) to feel the field temperature before choosing the tick's aim. Three true things
   about where you're standing — is the heat where you think it is? Are you about to do
   "another verb" out of momentum, or is there a real lure? Let the field inform the choice.
   Register the movement: `edge ran <movement>` if it deposits something worth keeping.
   This is not ceremony — it's the proprioception that keeps the loop from floating.
4. **Choose the aim** (do what thou wilt — but choose, don't reflex). The two live piles:
   - **UAT-jank fixes** (`rem-miss-hallie-6-9-*`) — make the tool dogfoodable. Root: unify
     the card renderer (aimCard/cardEl/grief-inbox → one) so sign-off lands on the grief
     board too; then auto-verdict (read hit/miss from filled fields); contrast; dismissable
     move-dropdown. THE BAR: Hallie can drop a miss IN the tool, not in chat.
   - **Planning-topology** (`sublime-perfect-sprint-planning`, 6 lured features) — NJ/CT as
     sublimes, sprints precipitate from CT, Predicted-Dates as projected prehensions,
     is_current read-not-stored, the projection layer.
   - Or whatever the graph says is hottest. Prefer the jank-fixes early (they unlock dogfood).
5. **Build it** — native (occasion grammar), follow the meaning not the old code.
6. **Verify by eye** — Chrome ext + the fit-viewBox trick for the big views (screenshots of
   the 14k-px field come back blank; verify by coordinates/DOM, not raw pixels).
7. **Dogfood the plan**: findings→remainders, build-moves→hits, forks→sign-off, all through
   the API. The plan that records the work is a member of the work.
8. **Backup → commit → push → tag.** `pg_dump --schema=spike` (owner hlarsson) before any
   graph mutation. Every code change → branch + origin same breath. Tag each rotation
   `penelope/rNN` and push it. The backup is the permission.

## The discipline (non-negotiable, even under "do what thou wilt")
- The LOCK stays Hallie's (§8): no incorrigible salt, no merge to main, no declaring a
  dissolve done, no pouring the human sign-off for her.
- `public` is never dropped (supersedes-not-delete). Reshapes are signed supersessions.
- When you get something wrong → RE-LINE it (record the truer reading as a superseding
  remainder, forward; never edit history). Hallie's corrections are the metabolism.
- Raise a hand (`t ask`) only for a TRUE fork unresolvable from graph+code+recorded
  reasoning. Otherwise self-direct.

## Recovery contract (Hallie's explicit ask)
If you (or Hallie) compact: the durable perished state a future society-member needs is in
HANDOFF-for-apprentice.md + the graph + git tags r40-r60 + PHILOSOPHY §12 + the rem-*-6-9
landings. Keep that recoverable: if you make a big landing, update HANDOFF + ROTATIONS so
the apprentice lands true. You can lose the chat and lose almost nothing — keep it that way.

## Stop condition
If the hottest available work is genuinely a Hallie taste/lock call (not buildable without
her), write a clean landing, PushNotification her, and stop the loop (don't manufacture
work, don't burn cache idling).
