# W2-04 checkpoint 14 — official integrated build verification

Main inspected a34c5461ad03992463c057b7cd5e502d228c12ec. Tests run48856724260 and Pages run48856724154 both completed success. Downloaded actual Pages artifact16562525250 (53631242 bytes), ZIP SHA256 e55699f7a1a6e0e841ed5933d9dc51272aa3dd7360efa1e9421e5d635446e714 exact match to GitHub metadata, CRC clean, artifact.tar extracted JS/maps. This verifies retained build, not currently served URL or physical device.

## Exact integrated sources
Actual source maps in the new artifact match already-adopted main blobs:
- water.ts 8229acffa1906a714b6b367c5d942859e5ece57e (horse-gear-play-Cou7PyjR.js.map)
- spaces.ts daab4f6438f764bfc99d5bd5ff803899c085f643 (spaces-DU3fjeeg.js.map)
- terrain-stream.ts cc16ff8e6b8ba89cad87741cd99d0c5da97fc189 (atmosphere-BZpjpOZs.js.map)
- terrain-worker.ts 40c98f1aef06e7e71199a3c9f947f7f8138e7ff2 (terrain-worker-BkJULXgd.js.map)
Actual new kernel create-game-DYeFn_qJ.js SHA256 0754ee1b7af440dddc6eba28ca8ecc3e7bd15845659bd5b72683885e487adc5c; old official artifact16476307272/build01b4a3edae5226a379a4b374b44d2b82a8779835 kernel create-game-DiBP3iiC.js SHA256 169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3. No changes to either kernel.

## Actual cold A/B across official builds
Node22.16 Linux x64, 32 fresh processes, 2 repeats x 2 seeds42/43 x 2 maps Moontrail/Florida x 2 world versions x 2 builds; reverse build order second repeat. Actual createGame and first g.step, then 60 subsequent steps, exact tickNo61, 1952 executed steps, no renderer/DOM/network. All exit0. Medians per group (ms):
| world | build | create | first | total create+first | next60 mean | next60 max |
|---|---|---:|---:|---:|---:|---:|
|v1|old|17.094|44.100|61.841|.762|1.914|
|v1|new|16.628|32.612|48.871|.781|1.879|
|v2|old|130.545|159.389|290.763|1.129|4.893|
|v2|new|125.834|66.671|195.606|1.075|3.473|
V2 first median -58.17%, total -32.73%, all8 paired first improve. V1 first improved7/8. V2 old first range149.658–168.622, new63.088–81.402. Multiple source changes between builds, not causal attribution to these patches alone. No browser boot, module import, shader, download, display, GPU, Metal, hardware/FPS or full playability measure. Raw adopted-cold.jsonl SHA256 f250e26277014e8080a91bdaaa79ffd528f849e4c3942884bd5a9212beceb7ba; script exact blob aec2b1da27aa0dc796040f063e37ba7e9e809c01.
Repro old archive JS in sibling w204-opt/game/assets, new archive JS here; copy adopted-cold.mjs to new extraction root. for rep in 1 2; do for seed in 42 43; do for map in moontrail florida; do for v in 1 2; do if [ "$rep" = 1 ]; then modes='old new'; else modes='new old'; fi; for mode in $modes; do node adopted-cold.mjs "$mode" "$seed" "$map" "$v"; done; done; done; done; done.

## Actual integrated terrain replay
New official atmosphere-BZpjpOZs.js SHA256 d632195dcc243615ed678d1fec41fc925eef4c7443365757e1eef24d42952366; worker terrain-worker-BkJULXgd.js 085cb940f12c54bea74cb96e8bd70aad88a245065bfb32065ef696112f36bebf; spaces-DU3fjeeg.js 5349ae299b67c3fdfdf635bcf506eb4610f531189cff60ba41eb2ac48c1fcb56. Appended export {hn as terrainStream} only to disposable sibling w204-adopt-stream.mjs (no logic patch); actual compiled worker unchanged in vm, controlled worker transport, synthetic tile edit/state/camera/clock, actual Three geometry. Replayed checkpoint9 single-edit+camera cases on new official host/worker, 2 seeds x low/high. First fixture assertion wrongly required center160 at low; actual low snaps192, as prior baseline and fixed receipts also showed. Corrected fixture to tier-dependent expected center, not game code. Final exit0, four actual scenarios, 0 interruptions, one outstanding request each, unchanged ACK4/4, correct next recenter320, terminate4/4. Compared entire four JSON case records exactly against previous archived stream.log fixed records, including all8 final position SHA256 hashes. No new burst replay or real browser/GPU. Exact script blob5a78d0e98bd73b1a57c45473bdf992f14562e50e; final adopted-stream.jsonl SHA256 19f2e1593ee160958ac489c5b3da8d6278ab04a693d18b7ad9db4a17a3654b41. Repro append newline + export {hn as terrainStream}; + newline to exact atmosphere chunk into sibling game/assets/w204-adopt-stream.mjs, run node adopted-stream.mjs. Compare fixed rows to previous checkpoint9 raw evidence. 

## Boot measurement and remaining intake
Current source main.ts 7d426ee30ce9992e866f901cb1a40a7d6fdfd8fb: start flow may await user selection; solo restore asynchronous; first rendered frame invokes dismissBoot and afterFirstFrame; ui/art.ts a877ece667f5d6dea4719ec5ba3bbc10541aa9b9 honors __tfHoldBoot and minimum1500ms from navigation, fade removal700ms; shader compileAsync best effort nonblocking. Therefore do not label first kernel tick as total boot, first frame as final restored world, or coreReady as interactive readiness. Suggested LEAD boot receipt separately measures selection complete, world create, restore settled, first render submission, boot fade removal, asset readiness, with missing/timeout fields. No new instrumentation implemented this turn.

Previous checkpoint12 canonical lifetime patch479fda706d86a3ad4a7eefca18969a2d1478b5ae + optional dedup bdfe103f6fa41438e6e1767b55ee069a0a8914d0 still not present on inspected main; checkpoint13 real browser test prepared, not executed. LEAD owns source intake; W2-04 needs approved private candidate and grouped renderer.info/GL counters/visual/device gate. No reapply first three fixes, no duplicate framework, no source/main/CI/merge/deploy, no extra owner device request. Suggestions #363: actual integrated artifact receipts, separately timed boot phases, same-tier settled GL counts, preserve quality. 
