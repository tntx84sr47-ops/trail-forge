# HIST-ECOSYSTEM — persistent resource changes and ecological continuity
Review only, #1056/#181. Source main e552b75cd3696c30fa0ef5df8f9db0795d77f064. Script d22b3e5b95150cdc9aa51480bd52e3294003ab34, blob 68ce52aea4f45f86d7500999a2600e3c4a2147ae.
## Evidence
- shared/create-game.ts 9effcf407e10c38614e8799fbc83a49b6905ae78
- shared/save.ts b9cf11e80c6045b27a4669d0592633932f463505
- shared/world/logs.ts 98f6eb5a2200086fbe47503854ce4b597d36328d
- shared/villages/sim.ts a38ec95e0a4cc34269b83cce7a45ad1287820e4d
- data/plants.json 7f6d81b3163e90be5f136b8e6fbfef16d7b9b3a3
- data/animals.json b2dc9f801ad8fa7dffbe0f88643b8a60ee6fdd2f
Export serializeState saves terrainDelta, logs, horseLife, farms, horses, but no resources or animals arrays; applySaveBlob does not restore these arrays. Room snapshot is a different full-state path. A fresh seeded world import therefore has a source-level continuity gap for changed resource nodes; actual game reproduction pending, not a claim about all imports. Existing respawn branch restores hp when countdown <=0; player and villager gather timings differ. Existing world resource/animal catalog is legacy, not approved historical species list. 
Replayed committed fixture in V8: 1824 configurations (4 catalog node kinds, all integer damage values, 4 delay values, 12 elapsed values), 1552 fresh-state mismatches, 0 sparse candidate mismatches; 9120 subsequent respawn comparisons, 7 malformed/mismatched deltas rejected. Exact flat terrain fixture only, no actual serializeState, resource indexes, terrain changes, offline logic, save guard, room, device or Node suite. No prevalence estimates. Candidate stores id/kind/hp/remaining timer for altered seeded nodes; compares alive timer as irrelevant under current branch. Excludes carcasses, dynamic nodes, harvested drops, animals, felled logs, world/map identity, seeded generator changes, duplicate IDs, capacity and migration limits; all require separate review. Actual implementation must bind world seed/map/version and canonical source IDs, validate before apply, no duplicate node or loot, preserve older saves and room snapshots. No new save schema or runtime edits.
## Existing ecosystem authorities and dependencies
WORLD vegetation, terrain and resource nodes; FAUNA-03/04 art and native wildlife production (do not duplicate #942); WORLD horse-life/horse-breed identity and breeding, existing stable policy; ITEMS inventory and drops; STORY/LEAD family/hardcore/protected wildlife policy; atlas owns historical geographic placement. Existing generic animals use different lifecycle from horses. Existing logs can persist after tree respawn (legacy gameplay abstraction); no automatic ecological realism claim. Passive and physical production are distinct; avoid simply reducing resources and starving towns or creating extra loot. 
## Proposed 10 ecological processes (not runtime)
1. Mature tree harvest → stump/seedling → regrowth, age policy separate from current fast respawn.
2. Renewable fibers/herbs recover with approved seasonal conditions.
3. Mineral extraction consumes finite deposits in historical mode only after balance approval; legacy node respawn unchanged.
4. Water availability affects accessible approved habitat, never invent water simulation.
5. Wildlife population and movement bounded by habitat, resource pressure and approved species evidence; no artificial extinction from offline gap.
6. Domestic animals use existing breeding and care authority, no duplicate population ledger.
7. Farming cycles respect approved crop and weather context, no new production mint.
8. Habitat disturbance from settlement growth derives from real built footprint and observed actions.
9. Restoration is an observable recovery process with existing valid receipts; no automatic reward.
10. Seasonal observation and migration read existing approved clock, not new time authority.
No historic species placement, rates, spawn density, crop or migration calendar asserted; historical ecology evidence gate and atlas approval needed. No new weapon, hunt, capture or combat rules. Family and protected species safeguards unchanged.
## Six pilot experience patterns
Woodland with visible recovery after harvesting; coastal fishing spot with changing availability; pasture and domestic care; cultivated field and storage; wildlife corridor next to expanding settlement; quarry with explicit approved material availability. Fictional design, no new geographic claims or IDs. Same canonical ecology in RPG/nadir/global views. No map-view resource allocation, no automatic offscreen mass simulation; bounded sparse state and existing LOD.
## Private acceptance (NOT RUN)
EC01 actual damaged tree export/import; EC02 depleted tree before respawn; EC03 after respawn; EC04 NPC-depleted node; EC05 resource ID/seed/map mismatch; EC06 legacy v1-v4 saves; EC07 room snapshot and two clients; EC08 terrain changed under node; EC09 actual resource index refresh; EC10 log preserved and no duplicate yield; EC11 dynamic node/carcass policy; EC12 dropped item continuity; EC13 animal state and existing care; EC14 horse identity and breeding unchanged; EC15 actual offline cap; EC16 save/rejoin repeated; EC17 invalid delta atomic handling; EC18 duplicate ID; EC19 resource count/size limit; EC20 historical species evidence; EC21 approved season boundary; EC22 habitat route; EC23 no duplicate passive yield; EC24 settlement food balance; EC25 protected wildlife/family mode; EC26 RPG and nadir consistency; EC27 device visual and collision; EC28 measured performance/memory.
Next WORLD/ITEMS/QA real EC01–EC04 reproduction, then bounded sparse delta proposal with validation, map/seed scope and approved migration; separate animal lifecycle review with FAUNA. No main/runtime edits, schema, merge/deploy or device test. Suggestions #363: conserve ecological state before regional expansion, use one existing resource authority.
