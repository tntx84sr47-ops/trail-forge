# W2-04 checkpoint 6 — actual cold-start CPU hotspot and reversible prewarm experiment

Scope W2-04 performance acceptance only. No new graphics/terrain/economy writer claim. Owner NG instructions remain; one grouped device test after accepted substantial visual tranche, no repeat d85ebad request. Main inspected e552b75cd3696c30fa0ef5df8f9db0795d77f064 (21 commits/111 paths after 5e33e153); its Tests48691309339 and Pages48691309236 were in progress at inspection. Actual tested compiled build is 01b4a3edae5226a379a4b374b44d2b82a8779835, NOT current main. Pages run48689214345 success, artifact16476307272, ZIP SHA256 c9f04404d00457b29ae89c509fca274c2491905867158f38eda0f70e3498c474 matches API, CRC OK. Original unmodified ESM game/assets/create-game-DiBP3iiC.js SHA256 169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3. Linux x64 Node22.16.0. Actual source-map blobs match current main for sim.ts a38ec95e0a4cc34269b83cce7a45ad1287820e4d, npc-water.ts a818e313826f80588477004a44efa97cffff6261, model.ts 7dbe19c5b80a2ae768836b57a740c6fe7daaba73, terrain-live.ts 80284d99f11b02941d6bf76828b0bf928c47c3e7, walk-v2.ts eb19cee709408a86197f03d70035d2c575f72a2c. Current create-game.ts 9effcf407e10c38614e8799fbc83a49b6905ae78 still passes villagerWetAt to tickVillages. Full new source build not executed.

## Actual warm route / cold tick / CPU profile
Initial ad-hoc cold walk first step ~191ms. Controlled test proves large cost also without movement; do NOT blame walkPathTick alone.
24 warm actual route cases, 2 seeds42/43 x v1/v2 x 30/80/130m east of initial location x 2 repeats, reversed version order second repeat. Normal child mode/walkTo, 200 warm +20 idle control ticks per game, no injection. 8452 route ticks, 24 accepted, all finite, all terminate, no jump >0.260001m/step. 20/24 reach within 0.8m, 4 v2 80m stop 6.25–6.29m short (partial path/reachability not diagnosed; WORLD to verify before calling bug). No warm step >25ms, largest first24.061ms, subsequent max3.985ms. Exact script w204-walk-intake.mjs; raw receipt SHA256 4978a8be3dbfdd389b9e95fb812895c830add4aa7d3efca52834783951783808.

| world | target m | median first ms | max first ms | max subsequent ms |
|---|---:|---:|---:|---:|
| v1 |30|1.593|3.734|2.392|
| v1 |80|2.006|5.304|2.926|
| v1 |130|2.303|4.965|1.902|
| v2 |30|1.472|1.911|1.696|
| v2 |80|10.136|15.123|1.904|
| v2 |130|10.924|24.061|3.985|

24 separate fresh Node processes, 2 reps x 2 seeds x 2 versions x 0/80/130m; no warm steps. First tick only, command excluded, 10 followup steps. Cold first-step medians and ranges (ms):
| world | target m | min | median | max |
|---|---:|---:|---:|---:|
| v1 |0|47.299|50.663|59.124|
| v1 |80|49.433|52.296|58.090|
| v1 |130|49.517|54.875|70.407|
| v2 |0|155.730|164.275|173.727|
| v2 |80|168.375|180.202|223.248|
| v2 |130|164.046|174.373|199.218|
Raw cold-log SHA256 789041241d86c067808b53c8b994ccb50eab1cd1e54bf32a70cb0475e3df2591.

Four actual inspector CPU profiles (500us sampling; profiles isolated from normal timings): v2 seed42 idle 167/304 samples with villageShore ancestor, seed43 idle162/290; seed42 80m153/278, seed43 80m156/309. Actual tap-path ancestor only 21/278 and29/309 in walk profiles. Inclusive sampled counts, not precise wall-time allocation. Source chain aggregateVillage (sim.ts1244) -> villageShore (366) -> shoreSpots (npc-water.ts42) -> waterYaw (28) / wet -> terrain-live.heightAt (113) -> world model heightAt/levelled/carved. Existing WeakMap keyed on wet predicate, per rounded center/maxR. Initial search up to 35 rings x24 directions x13 wet calls per village, early stops; subsequent cache hits. Source confirm not a recurring pathfinding defect or GPU measurement. No causal claim that this explains actual phone startup stall.

## Reversible actual compiled experiment
Expose existing closure via ONE exact reversible insertion in disposable sibling ESM, no new algorithm:
old = 'villageHash(){return vy(A)}'
new = '__w204PrewarmShore(id){let v=A.villages.find(e=>e.id===id);if(!v)throw Error(`unknown village`);return dn(p,v.center.x,v.center.z)},'+old
One match; replacing new by old restores exact original. Write sibling game/assets/create-game-DiBP3iiC.w204.mjs, SHA256 0783ff31c12490724b0b6188bf3b8129787d33d8eb8e4eb97dbfdf60cf0868fd. Actual existing dn=shoreSpots and p=wet closure. No gameplay changes besides explicit cache prewarm; this is not production source patch, not a load integration or asynchronous stage implementation.
8 fresh processes, baseline vs prewarm each seed42/43, 2 repeats. Timing per village then first tick, no render. All ms:
seed rep baseline first prewarm first prewarm+first sum, prewarm per-village
42 1 175.210 67.929 158.422 [26.859,20.467,23.120,20.046]
43 1 158.397 59.568 153.887 [29.037,22.766,21.852,20.664]
42 2 177.261 68.379 178.952 [39.311,27.144,23.040,21.077]
43 2 166.075 65.215 159.773 [28.032,23.629,22.421,20.476]
Median first170.643 ->66.572ms (-61%); median sum159.098ms vs170.643ms, noisy and not an established load-time gain. Each village chunk20–39ms still exceeds 16.7ms; no claim 60fps or total cost removed. Timing runs villageHash equal but stateHash differs across both baseline repeats and prewarm. Follow-up actual controlled deterministic replay fixed Date.now and seeded Math.random equally for baseline/candidate (test only), 4 seeds42/43/44/2026, 100 real ticks per mode, exit0. Exact SHA256 of serialized state, stateHash, villageHash and event list at tick1/100 equal 8/8, 4/4 seed pairs. Not full save/network/terrain editing parity. No real user data.

## Reproduction
Copy five exact scripts in this directory to extracted artifact root (game/assets/ exists). Each Git blob equals local git hash-object; do not run on another chunk without checking export and insertion.
- node w204-walk-intake.mjs
- for rep in 1 2; do for seed in 42 43; do for v in 1 2; do for d in 0 80 130; do node w204-walk-cold.mjs $v $seed $d; done; done; done; done
- for d in 0 80; do for seed in 42 43; do node w204-cold-profile.mjs 2 $seed $d; done; done
- make disposable sibling with exact old/new replacement above, verify reverse; for rep in 1 2; do for seed in 42 43; do for mode in baseline prewarm; do node w204-prewarm-experiment.mjs $mode $seed; done; done; done
- node w204-prewarm-parity.mjs
Raw local prewarm-log SHA256 b49ab4e7ae3b29ee4244f9237ca909cf9b726fbca234c19cfafb2fad16ead88a; parity-log d8660cc8e02c33632d750cd85929834b4e08b8ba4b07daa235ce352b42a44f92.

## Handoff to actual source owners
WORLD/LEAD/PERF: review same existing shoreSpots cache warmup before first interactive tick (after final terrain restore and world selection). Stage work in existing boot loader, yield between bounded chunks or optimize wet query only after exact output parity. Do not advance sim/RNG, skip NPC updates, inject world state or hide a timing failure. One writer. Measure creation+prepare+first interactive frame + route, warm/cold separately; real iPhone/Mac after NG tranche. Confirm invalidation on terrain edits/restore/new world and same shore spots/profession choices; no persistent or cross-world cache without actual revision and tests. W2-09 review four partial 80m stops with actual path result before changing navigation. Suggested independent gates cold/reload, save restore, terrain revision, child/adult, server tick unchanged, exact parity at fixed clock, phone responsiveness. Existing W1 native focused run48690092615 village failed / ground in progress at inspection; leave W1/W2-10 ownership, don't claim native acceptance. Main untouched, no new workflow/merge/deploy, no hardware request. Next exact step source owners select scoped prewarm/optimization under existing load hooks and return actual integrated receipt; W2-04 independently evaluate. Suggestions #363: split initial expensive shore cache scan, retain semantic parity and total load timing, do not duplicate route system; measure real renderer before attributing phone stall.
