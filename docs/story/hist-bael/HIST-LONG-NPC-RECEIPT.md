# HIST-WORLD — fifteen-day repeated crisis A/B (HOLD)
Parent #1056/#181. Main inspected afaf662420790df3d1332288128b4c2777eff969, sim.ts a38ec95e0a4cc34269b83cce7a45ad1287820e4d. Archived official build01b4a3edae5226a379a4b374b44d2b82a8779835/artifact16476307272. Original create-game-DiBP3iiC.js SHA256 169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3; three exact reversible compiled replacements, candidate SHA256 38b8803cce728a1349672a1019a1f3171dad4636c4b9bffe3f1c404435b321a3 identical to previous combined candidate. Original checksum confirmed after both executions. No new runtime patch.
## Actual experiment
Eight paired cases/16 fresh engines, seed7 Moontrail and seed42 Florida (not crossed), V1/V2, normal/crisis. 15 economy days of 120 seconds each, actual g.catchUp(2) x900 per engine, 14400 total steps. Near Forest day1, far days2–13, near days14–15; controlled position, no real travel. Crisis at start: food zero and field buildings removed (clear affected project). Second crisis after seven days: food, wood, stone, fiber zero. No ongoing outage. Deterministic Math.random and Date.now. All villages, resources, NPCs, construction and caravans retained. Actual village kernel work states. 43208 checks pass, 256 snapshots including initial; all stock numeric/nonnegative, NPC IDs unique, timers/cargo finite, paired initial equality. g.catchUp does not advance full game clock; not full worldTick/player simulation.
| Metric | Original | Combined |
|---|---:|---:|
| Near busy-at-step-start role changes |61|0|
| Far boundary stale work observations |312|0|
| Forest low foodDays (<3) samples |801|436|
| Forest empty food samples |595|87|
| World final population (sum independent runs) |416|406|
| Forest final population |92|85|
| World completed buildings |230|230|
| Forest final food |505.9145|555.9097|
| World final treasury total |2640|2640|
Counts sampled each 2 seconds, not independent residents or continuous duration. No global conservation claim. Florida42 V2 crisis: post-day7 refill first positive food after 4 simulated seconds candidate, none original through day15; first foodDays>=3 after232 seconds candidate, none original. End Forest population4 vs8, food0 vs45.959. Original normal seed7 V1 world population66 vs57 candidate. Low-food observations in other seven pairs unchanged. All four crisis pairs first shock foodDays>=3 recovery equal, second shock three pairs equal and Florida V2 candidate recovery vs original never in window. RNG divergence after behavior changes; no single-patch attribution or generalized famine-proof claim. Aggregate final population lower despite improved recovery in one case.
## Decision
Retain HOLD until larger crossed seed/map sample and actual full worldTick, protected worker/cargo/visible-cap, save continuity and longer sustained scarcity. Reconcile keeper/Agent02/W2-07 changes before source build. Prior combined source review patch remains unchanged and replaces three individual patches; do not apply both. No main/runtime/source application, CI, merge/deploy, visual/device or peer approval.
## Reproduction
Exact executed script hist-long-npc.mjs Git blob 9352d507c789da0457a3be666a71581cb7800ae7 commit 1c8af88db372a4fa4857624f728450b35299add5. Copy beside archived compiled chunk in disposable game/assets; node --experimental-default-type=module hist-long-npc.mjs 7 and same with 42. Local raw JSON SHA256 seed7 1e9e64b143fcbc707d290b19d583bc6b430239dae8208c5f897eed7e99feaf18, seed42 dd888b58793f8b198b8788ef58f955ab0d151e9c1d631e491d3dc632e0be16a2 (not committed). Node22.16.0. First attempted streaming container call unsupported; reran both seed groups synchronously, exit0. Suggestions #363: retain repeated-crisis scenario and explicitly measure recovery plus growth tradeoff.
