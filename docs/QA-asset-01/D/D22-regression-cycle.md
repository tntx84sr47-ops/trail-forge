# QA-D D22 — integrated vegetation regression and adaptive LOD candidate refinement

Main 7c0788e45258ac95d94396304d77e47bf708de8c, hero policy PR #818 f432737b45f2be5e964b8523f0e72386e366b801. #826/#858/#870/M3.6 heads unchanged since D20. Nine checked priority source blobs in main: remote-players 9454c2b1, gear-lod 29c6e919, build-lod-budget 73a0b13d, rig-batch 59be334e, build-lod-cache 782559b7, build-lod 9845502c, lod-band 2129b60f, sector-cull 8ca109a7, builds 3d0319c8. #933 directional shadow PR checked changed paths: separate M3.8 data/art-qa and docs, not web sector-cull fix. No claim all other work branches searched or fixes absent everywhere.

## D-32/D-33 — full CPU cycle witness, stronger than D14
Actual V8 evaluation of original capture, cullMesh, instanceAttrs, installShadowLimit together, TS annotations removed. Mock vectors/spheres/attributes, all frustum queries true. Candidate source modifications in test only: use current states.get(mesh) in installed callback, include visNear.length in packed key. No runtime changes. Controlled boundary sequence with points 0/80m, camera 0/20m, cell40 pad0: expected shadow counts 1/2/1/2, original 1/1/1/1, candidate 1/2/1/2. External rewrite [0,80] -> [0,10], current shadow expected2, original1, candidate2. 500 repeated boundary and 500 repeated recapture cases: original 1000/1000 wrong, candidate0/1000, no main count restore errors. Repeated fixtures are not unique worlds.
Further 20 x120 update steps, 60 instances, 12 cells, camera translates3m/step, density1/.6/.3 changes each20 steps, external rewrite at step60 moves all points20m. Cell40, distance150, thin thresholds40/100, pad0, frustum always true. Independent CPU oracle for grouping, counts, near prefix, tile IDs, first color component and X matrix coordinate.
| Result | Original | Candidate |
|---|---:|---:|
| update steps |2400|2400|
| wrong shadow prefix |1060|0|
| wrong main count |0|0|
| packed identity witness errors |0|0|
| restore errors |0|0|
No actual GPU, frustum, rotation/scale, transparency or shadow image validation. Saved vegetation-cycle-replay.mjs; equivalent extraction executed in V8, Node CLI not run. Suggest WORLD/LEAD implement minimal owner correction, test real Three with camera and actual ForestLOD version rewrite, retain shadow callback semantics, verify mixed attribute identity and shadow pass performance.

## D-18/D-19 — refine candidate, avoid false downgrade
Prior D7 wrapper caps observed frame sample at249ms and clamps penalty state. Expanded actual V8 test of exact policy with four variants: original, cap249, cap80, cap60. Two profiles x8 sequences, each240 updates then1200 recovery updates at10ms/dt1/60; 92,160 policy calls overall. Observed dt min(.1,ms/1000), screenHeight500. All recovered to profile max. Original fails to downgrade sustained250/500 and alternating250/16 or500/16 in both profiles; all three candidate caps downgrade to0 in these sequences. All preserve normal16 and ordinary slow35 behavior. Newly observed caveat: sparse hitch sequence [500,119x16] repeated twice beginning cold, cap249 ends phone0/desktop1 although original stays phone1/desktop2. Caps80 and60 preserve original max. Warm sparse hitch [60x16,500,59x16] repeated twice preserves max in all variants. Caps60/80 are experimental robust-control sample caps, not measured hardware thresholds or proposed approved policy. Preserve raw frame telemetry, distinguish startup/hidden frames, tune recovery and avoid excessive quality drop. D18 remains open; do not blindly ship prior 249 wrapper. No new defect ID; refined close evidence.
| Sequence | Original phone/desktop | cap249 | cap80 | cap60 |
|---|---|---|---|---|
|16ms|1/2|1/2|1/2|1/2|
|250ms|1/2|0/0|0/0|0/0|
|500ms|1/2|0/0|0/0|0/0|
|250/16 alternating|1/2|0/0|0/0|0/0|
|500/16 alternating|1/2|0/0|0/0|0/0|
|35ms|0/0|0/0|0/0|0/0|
|cold sparse hitch|1/2|0/1|1/2|1/2|
|warm sparse hitch|1/2|1/2|1/2|1/2|

Suggestions: narrow source owner fixes D32/D33 and D18, use existing QA-D reports/replays for D21/25/27/28; no new package or central queue override. Keep D07 static PASS, others unclosed as D20. No source assets, production runtime, main, CI, deploy or actual device tests modified.
