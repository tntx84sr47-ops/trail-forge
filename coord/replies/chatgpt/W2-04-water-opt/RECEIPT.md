# W2-04 checkpoint 7 — eliminate redundant height queries, rather than prewarm

Main inspected 5957fea2f3abced38f1e2c89c3da9cfe4044ddf2 (#1270 sky); source water.ts blob e92137f25f610efeccacb63318734f9a781ca7cd equals exact official source map. W2-04 independent performance review, WORLD/PERF/LEAD own production application. Prior prewarm experiment retained; do not stack automatically. No new phone request until NG visual tranche. 

## Actual experiment
Existing artifact16476307272, run48689214345, build01b4a3edae5226a379a4b374b44d2b82a8779835, ZIP SHA256 c9f04404d00457b29ae89c509fca274c2491905867158f38eda0f70e3498c474, CRC OK. Extracted actual JS and maps. Copied JS modules to candidate/game/assets. Only horse-gear-play-DbjdS2U1.js changed by one reversible exact replacement, original SHA256 2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27, candidate 8d26e95f00b8c0fae9018fbebf578b45871880d125738cf4191bd819e0cbfad1. No prewarm, no transpilation, no new algorithm. waterAt computes live ground height only inside lake radius; riverAt already computes its own depth, bridge/depth rules untouched. Source proposal water-lazy-height.patch exact one hunk, baseline blob above, proposed blob 8229acffa1906a714b6b367c5d942859e5ece57e. Local git apply/check/reverse succeeded and original blob restored. Not full TS source build.

Direct actual compiled waterAt outputs deepEqual for 133344/133344 queries, including NaN dry surface: four seeds42/43/44/2026, two maps, two world versions, random points, lake edge, river sampled vertices, bridges, swim depths .9/1.3 and synthetic ground height offsets -0.75/0/+0.75. Counts dry99136/deep8491/ford19529/shallow6188; sources none99136/lake9232/river24976. Direct c.heightAt invocations 133344→19800 (-85.15%); NOT count of internal riverAt height calls or actual frame cost. Synthetic offsets exercise lake ground arithmetic; no actual terrain-edit/restore test. Actual game parity: 16 world cases, baseline+candidate 200 ticks each (6400 total), fixed clock/seeded Math.random for deterministic test only, child mode normal walkTo 80m. 64/64 exact state/village/serialized snapshot/events hash checkpoints at tick1/20/100/200, exit0. No injected position. 

32 fresh Node22.16 Linux x64 processes (4 seeds x2 maps x2 versions x2 variants); construction and first step timed separately, following 30 steps timed. No renderer, device, network. Within version fixed order (v1 base then opt, v2 opt then base); order/load noise and no repeat per seed/map. Medians:
| world | variant | create ms | first ms | create+first ms | next mean ms | next max ms |
|---|---|---:|---:|---:|---:|---:|
|v1|base|15.561|46.082|59.723|.831|1.956|
|v1|opt|15.361|34.441|50.900|.847|2.057|
|v2|base|145.199|166.476|314.542|1.228|4.637|
|v2|opt|136.135|73.280|211.344|1.239|3.788|
First tick v2 baseline range144.936–193.454 vs candidate68.280–81.070; all eight paired first ticks improved. Median first -56.0%, summed create+first -32.8%, not browser load or established hardware gain. No clear warm mean gain. Raw rows (seed map v | base create/first/total/next mean/max | candidate same, ms):
42 moontrail 1 | 17.274/41.612/58.887/0.839/1.935 | 15.539/37.626/53.166/0.871/2.384
42 moontrail 2 | 145.585/172.107/317.692/1.266/5.104 | 141.117/72.969/214.086/1.286/4.941
42 florida 1 | 20.103/50.056/70.159/0.889/2.053 | 15.183/31.033/46.216/0.774/1.801
42 florida 2 | 144.814/160.700/305.514/1.223/4.254 | 130.546/73.591/204.137/1.681/6.315
43 moontrail 1 | 23.812/45.341/69.154/0.822/1.977 | 18.797/33.554/52.351/0.826/1.639
43 moontrail 2 | 132.084/193.454/325.538/1.264/6.040 | 123.169/72.397/195.566/1.202/3.520
43 florida 1 | 17.652/48.407/66.058/0.933/2.051 | 19.907/39.508/59.415/0.965/2.181
43 florida 2 | 137.181/144.936/282.117/1.233/2.529 | 151.270/70.508/221.778/1.350/2.998
44 moontrail 1 | 13.302/41.959/55.260/0.760/1.750 | 11.977/33.569/45.546/0.795/2.203
44 moontrail 2 | 189.782/174.830/364.613/1.186/5.021 | 131.152/77.449/208.601/1.196/5.018
44 florida 1 | 12.465/46.542/59.007/0.989/3.377 | 14.136/35.313/49.449/0.904/1.932
44 florida 2 | 131.799/158.761/290.560/1.203/5.299 | 164.757/79.118/243.876/1.157/4.056
2026 moontrail 1 | 13.848/46.144/59.992/0.795/1.774 | 19.498/40.928/60.426/0.868/2.311
2026 moontrail 2 | 150.546/160.846/311.392/1.284/3.623 | 146.072/81.070/227.142/1.276/2.750
2026 florida 1 | 13.433/46.021/59.454/0.807/1.836 | 12.995/33.416/46.411/0.813/1.745
2026 florida 2 | 161.840/189.951/351.791/1.218/3.693 | 121.825/68.280/190.105/1.167/3.038

Reproduction: extract actual artifact.tar JS/map into game/assets; mkdir -p candidate/game/assets; cp game/assets/*.js candidate/game/assets/; python build-candidate.py; node water-parity.mjs; node core-parity.mjs; for seed in 42 43 44 2026; do for map in moontrail florida; do for v in 1 2; do if [ "$v" = 1 ]; then modes='base opt'; else modes='opt base'; fi; for mode in $modes; do node cold.mjs "$mode" "$seed" "$map" "$v"; done; done; done; done. Exact executed script/patch blobs verified. Raw logs local SHA256 water4746fccc3b8c6b637a044e095384b678d0b1d6865400529862672963e840a4c0, core85ea3b97bc684f42b7d7479f6d1bfecd36339b8705fa7e27a739d6a0929bc4ae, cold62ce3d1e1616e7360bf9daca1ad386c6e0cfcfb69fd05947f49156f8f944e67f.

## Next gate
WORLD/PERF/LEAD prioritize this smaller work-removal candidate before prior prewarm, apply only after current blob/review. Run actual source typechecks, existing tests/world2-w5-water.test.ts, world-fisher-shore, world-croc-shore, world-w36-river-current, world-w56-river-pool, world-w66-water-entry, full tests, live terrain edit/restore, route/bridge/NPC and device in approved private candidate. No production changes, no CI dispatch, no main, merge or deploy. Does not prove resolution of historical iPhone hitch. Remaining v2 first tick73ms still needs profile on integrated candidate; no speculative tuning or hidden quality drop. Suggestions #363 remove unused ground query from waterAt; preserve same water contract, measure actual renderer separately.
