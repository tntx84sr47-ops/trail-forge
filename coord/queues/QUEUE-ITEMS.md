# QUEUE-ITEMS (claude4, branch claude/items-progression)

Strengths used: schema design + migrations, exact math with property tests, economy simulation, transaction safety (no dupes), data-driven validators, UI panels.
Zone: shared/quality.ts, inventory.ts, craft.ts, weight.ts, gather.ts, balance.ts, skills.ts, economy.ts, market.ts, container.ts, repair.ts, progression.ts, migrate/items-*, data/items|gear|recipes|balance|economy.json, client/src/ui/e1-ui.ts, client/src/ui/panels/items-* and repair-*, tests/items-*, tests/e2e/items-*.
Already done: T-18 stage B1 (wear from use, broken-but-kept, repair, uid/grade through transfers).

## I1 | PROGRESSION-2 integration
Integrate coord/replies/chatgpt/PROGRESSION-2-CURVES.patch (NOT the old 36103bcb): unlimited level, accelerating XP cost, diminishing strength returns. Export `levelStats()` as the single contract for COMBAT. Wire into gainXp, gather yield/speed, animal damage, breath/stamina. Migration keeps legacy fractional progress; no XP cap or refill abuse.
Done when: cohort simulation (novice / level 15 / level 150) shows XP per hour and strength ratios in docs/ECONOMY.md; level 150 clearly stronger than 1/5/15 but within the design's bound; old tests audited and fixed deliberately (list in the PR); old save fixture loads.

## I2 | Invariant checker + command fuzzer (safety net first)
`shared/invariants.ts`: item conservation across player inventory, equipment, crates, parcels, exchange, family store, drops (sum by id/grade/uid before = after +- explicit sources/sinks); unique uids never duplicated or lost; durability within [0,max]; txId idempotency. `tests/items-fuzz.test.ts`: seeded random command sequences (craft, move, drop, pick up, trade, repair, disconnect/replay) on 50 seeds.
Done when: fuzzer runs in < 60 s in vitest, finds and you fix every violation (each with a regression test); invariant check also callable from the TF_TEST hook for e2e.

## I3 | Resource nodes: weak spots and tool tiers (T-28 rest)
Weak spots on trees/rocks/ore (position on the node, visible hint when aimed at, bonus yield/time), tool tier vs node tier gating, yield tables per region (read data from world map regions via a pure function; do not edit world files), no instant bag fill, carry-weight bar + "heavy" toast data. UI in client/src/ui/panels/items-weight.ts (new file) + hook line.
Done when: unit tests for tier gating and yield determinism; e2e real-touch gather with weak spot hit at 956x440 with screenshots; weight bar visible without covering the aim dot.

## I4 | Items UI: grade frames, durability bars, repair, compare, odds
New panels: grade frame + text label (accessible without color), durability bar, repair panel with quote and confirm (calls shared/repair.ts), compare two items, advanced view with exact craft odds. Review and integrate ChatGPT's T-34 art candidate (review/chatgpt-t34-equipment-art, commit b68c9779, CSS sprite positioning) instead of writing new art; legible at 24 and 48 px; RU/EN keys complete.
Done when: screenshots of inventory, repair, compare in RU and EN at 956x440; no overlap with HUD (tests/e2e/h3-overlap.spec.ts style check); axe/pick/trail_boots/ranger_bag frames show for grades 0-4 and broken.

## I5 | Quality rollout beyond the first slice (data-driven)
Make `quality: {enabled, maxGrade, durability}` a field in data/items.json/gear.json and roll quality out to the next catalog tier: remaining tools, weapons (melee/bow/crossbow only, no firearms), armor/clothes, saddle, workbenches. Authored sidegrade ids (speed vs durability vs stamina) for the first 4 items only; no random affixes. Exact 75% Legendary at full mastery stays, with the novice/mid/max curve from coord/inbox-claude.md.
Done when: validator test over the whole catalog; probabilities sum to 1 and are monotone for every enabled recipe; old saves default to Standard/full durability; Family loses nothing.

## I6 | Recipe graph audit + crafting depth
`tests/items-recipe-graph.test.ts`: every craftable item reachable from starter resources; no dead ends, no cycles that block, tier gates consistent with station tiers; every ingredient obtainable in some region. Craft queue UX data (batch cost, time), station upgrade path, repair kit and field repair recipes integrated. Fix data issues you find in data/recipes.json.
Done when: validator green; a generated docs/ITEMS-GRAPH.md (item -> sources -> recipes) committed; e2e craft chain axe -> pick -> boots on the real client.

## I7 | Economy simulation and anti-exploit
`scripts/sim-economy.mjs`: cohorts novice/mid/endgame, 1000 simulated hours, supply of 75% Legendary crafts + repair + trade, village price model with graded items (E1/market.ts), NPC stock aggregating low grades, sinks (repair, upkeep) vs sources. Detect arbitrage loops (buy-craft-sell, repair-sell, trade-pack), inflation, and dead markets. Tune data/economy.json and data/balance.json with documented reasons.
Done when: docs/ECONOMY.md with charts or tables, no profitable loop above the set threshold, low grades still useful (recycling or repair value), tests pin the tuned values.

## I8 | Professions and skills on top of progression
Extend shared/skills.ts: independent professions (builder/tracker/trader/farmer + crafting professions), no permanent class lock, ranks per family member, respec rules, skill panel UI in client/src/ui/panels/items-skills.ts; relevant profession feeds craft odds (.45 weight) and gather bonuses only for that gather.
Done when: tests for rank effects on odds and gather; UI screenshots RU/EN; K7 skills e2e still green.

## I9 | Farming, food and crop quality
Read plantFarm/eat/drink and data/plants.json first. Add three crop/food quality grades (Standard/Good/Excellent) driven by farmer rank, season (shared/seasons.ts, read only) and fertilizer; food buffs scale with grade; spoilage only if it already exists. No new vitals, no punishment in Family.
Done when: tests for grade odds and season effect; e2e plant -> grow -> harvest -> eat with the grade visible; save migration test.

## I10 | Save hardening, export/import and room save audit
Audit shared/save.ts + room save for graded rows, uids, equipQ, durability, containers, parcels, market seen-ring. Add forward/backward compatibility fixtures (v1..current), corruption tests (truncated JSON, wrong types), size budget for the save code, and a `docs/SAVES.md` describing versions and migrations.
Done when: fixtures for every historic version load; corrupted input never crashes and returns a clear error; save code size measured before/after; family-world safety rule documented.

## Audit tasks (when I1-I10 are done)
- A: every user-visible string in your panels exists in RU and EN (tests/f4-en-no-cyrillic style check).
- B: no per-frame allocations in inventory rendering; profile the open-inventory frame.
- C: write docs/ITEMS-HANDBOOK.md (how to add an item, recipe, graded item safely).
