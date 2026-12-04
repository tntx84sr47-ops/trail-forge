# Lane queues (claude3 / claude4 / claude5)

Each Claude Code account has ONE long queue. Do the tasks in order without waiting for confirmation; one task = one or more stages, each stage = one PR to main (see CLAUDE.md workflow). If a task is blocked, write BLOCKED + why in HANDOFF, skip to the next one, come back later.

- WORLD   -> coord/queues/QUEUE-WORLD.md   (claude3, branch claude/world-v2)
- ITEMS   -> coord/queues/QUEUE-ITEMS.md   (claude4, branch claude/items-progression)
- COMBAT  -> coord/queues/QUEUE-COMBAT.md  (claude5, branch claude/combat-b1)

## Rules common to all queues
1. Read CLAUDE.md, coord/OWNERSHIP.md, coord/QA.md first. Zones and hot-file rules there are binding. Hot-file hooks: <= 10 lines per stage, inside your `// ==== LANE begin/end ====` block.
2. Cross-lane contracts (call them, do not edit the other lane's files):
   - WORLD exports anchors/regions/paths from `shared/world/**`; COMBAT consumes them only through `shared/combat/spawn-provider.ts`.
   - ITEMS exports `levelStats(playerId)`, `maxDurability`, graded `InvStack`; COMBAT uses only `levelStats()` for damage/HP scaling.
   - COMBAT exports events (`boss:<id>`, `nest:burn`, mob events); ITEMS/WORLD never read mob internals.
   - If you need a change in another lane's file: add a request to `docs/requests.md` and a line to that lane's `coord/inbox-*.md`; do not edit it.
3. Every task ends with: unit tests (deterministic, seeded), an e2e or script run on the real client at 956x440 touch when the task is visible, screenshots in `docs/shots/`, a HANDOFF line with "how Viktor sees it in the game" and `Suggestions:`.
4. Family worlds / saves: nothing may delete or corrupt an existing save. Every schema change ships with a migration and a test that loads an old save fixture.
5. Performance budget (iPhone 17 Pro Max, 956x440): <= 150 draw calls and <= 1.3M triangles on `high`; no new per-frame allocations in hot loops; measure with docs/qa/perf-offenders.cjs + scripts/bench.mjs and record numbers.
6. Netcode: server is authoritative; every command carries a txId where it can be retried; no client-side RNG for rewards.
7. If you finish your queue early: run the "Audit tasks" at the bottom of your queue file, then ask the lead (inbox-claude.md) for the next queue.
8. Never claim a visual or phone result you did not see. SwiftShader is not a phone: say so.
