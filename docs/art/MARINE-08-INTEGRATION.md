# MARINE-08 — opt-in boat/ferry integration pilot
Continues draft #858 from ec75774. Main observed d5e33af33017a337a1e73154f7d134966dd6336c. Canon reviewed: client/src/render/world2/boats-mesh.ts blob daa76788b2999e9c7b2f17b7e871ceb1657ffdfd; shared/world/boats.ts and docks.ts. Ownership: WORLD owns current BoatView, LEAD hot hooks; no edits outside ART zone. The draft is behind main, not a rebased production patch. No live hook or deployment.

## Implementation
New browser adapter client/src/render/gfx/marine08-view.mjs, with explicit marine08Enabled(search) default off. Uses MARINE-01 candidate geometry and MARINE-06 oar pose. Four possible shared hull batches (rowboat/ferry x near/mid), one shared mid-oar batch, geometries and material shared, dynamic instance matrix, geometric capacity growth, dispose path. No per-boat meshes, per-boat textures/lights or new transparency. Empty batches hidden. Existing piers stay separate. Shadows disabled in candidate pilot; this is not an equivalent final lighting configuration. Bounding sphere is recomputed each update; real CPU/GPU profiling needed. No PBR pilot imported yet: isolate geometry and batching first, M3.4 remains separate gate. Full vertex color/normal preserved exactly in Float32 reconstruction, no position-only welding. UV intentionally omitted for this untextured pilot; use MARINE-07 mapping for later PBR. No claim of geometry equivalence to the legacy hull (bow and interior intentionally differ).

| Asset | triangles | nonindexed position/normal/color bytes | indexed bytes |
|---|---:|---:|---:|
| rowboat near | 1884 | 203472 | 201672 |
| rowboat mid | 612 | 66096 | 61848 |
| ferry near | 1586 | 171288 | 136668 |
| ferry mid | 710 | 76680 | 58404 |
| oar mid | 96 | 10368 | 9360 |
| total unique geometry | | 527904 | 467952 |

11.36% reduction vs the same candidate nonindexed attributes; not vs production mesh or total VRAM. 40 synthetic boats: four body buckets + one oar bucket. If one retained pier batch, theoretical 6 vs current n+2=42, excluding shadow passes/culling/water. For one boat the proposed count is unchanged; typical scene count must be measured. No GPU draw-call/FPS claim. LOD hysteresis mobile near entry <12m, exit >16m; high <24m / >28m; no new gameplay settings.

## Authority and compatibility
Use exact authoritative x/y/z/yaw with finite waterY fallback; no inherited 1.8x ferry scale, no visual .05m bob/roll on this pilot. DeckY=.35, seatY=.45 anchors, rower/passenger z=.35/-.9, three ferry rider centres z=-1.4/-.3/.8, led slots and cart anchors from existing code. Oars orient -Y toward blade and preserve pivot; mid oar reused for all LOD. Estimate visual rowing effort from observed movement, smooth ordinary samples, reset on discontinuity, no effort without rower. No authoritative speed change. Repeated samples preserve phase; real network snapshot interpolation must be reviewed. No claim of hand IK, passenger seat contact or full horse/cart footprint; ferry slot centres alone do not prove clearance, especially mounted rider and cart. Current rails and open deck need real boarding scene QA. No simulated water/wakes in this tranche.

## Reproduce
```sh
node data/art-manifest/marine08-check.mjs
```
Exact fetched source and test executed in V8 with import/Node assert and console adapters: 135963 numerical assertions PASS, mostly per-component mesh reconstruction. Includes exact geometry buffers, stable pivots, LOD hysteresis, input state immutability, canonical transforms, duplicate timestamp, reset/remove, occupied detection, batch ceiling. Actual Node CLI, Three.js execution, TypeScript/build, Vite/browser, native and physical iPhone/M2 profiling NOT run. Lab /src/labs/marine08.html uses real candidate adapter, selectable 2/8/40 craft, quality, movement and anchor overlays; camera and lighting held between candidate and reconstructed legacy recipe. Legacy lab is explicitly unbatched, not current production performance baseline. Do not compare its renderer.info to claim real production savings. Need browser screenshot first. Current world benchmark iPhone high/dyn mean 45–49 FPS, target 55. Do not activate a feature with a speculative performance uplift.

## Hook request (proposal only; WORLD owns existing BoatView)
1. Rebase small independently reviewable patch onto latest main, keep legacy default.
2. Under explicit ?marine08=1, instantiate Marine08View once; call update(state.boats,{time:renderClockSeconds,camera:{x,z},waterY,quality}) with actual interpolated presentation coordinates and renderer-selected quality. Keep existing pier building unchanged. Suppress ONLY legacy hull/oars when candidate active. Dispose on world teardown or flag-off. Exact caller/clock determined by WORLD; no hot-file patch proposed without verified caller.
3. Validate with actual ferry waiting/crossing, rower/passenger, 3 led horses, mounted horse + cart, shore approach, removal/reload. Capture same camera/time/exposure/resolution, legacy actual runtime vs candidate; compare real renderer calls, triangles, p95/p99, 120s thermal. Accept only if visible quality and fit improve without frame/thermal regression. Add material pilot and bounded wakes in separate A/B, not at once.

2026-12-09 | ART ChatGPT | MARINE-08 continued #858: indexed shared geometry, opt-in 4+1 batch adapter, LOD hysteresis, exact authoritative transform and oar pivot checks, comparison lab. 135963 V8 numeric assertions PASS. Actual runtime/build/native/physical devices pending; no live hooks. Suggestions: P0 WORLD/LEAD rebase/split and verify boarding/clearance + actual WebGL integration; P0 profile real baseline vs candidate on iPhone/M2; P1 M3.4 shared PBR then MARINE-06 wake gated separately. LEAD append once, no concurrent HANDOFF overwrite.
