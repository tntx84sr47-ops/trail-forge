# QA-D D12 — building LOD cache, ground origin and fallback resource ownership
Pinned main 5770891690a2d2edc3bebccd21eb23474b52f3d7. build-lod-cache.ts blob 782559b7265e637cc5741fcb40cf8a4bb563a785; build-lod.ts 9845502c8f48a846d92d601c912da2836d490389; builds.ts a983b70bf7fbb76d0021cd25fea834d30c88f1dc; build-impostor-atlas.ts 64e934927354ff21d751e156f73d005618c952d3. Source functions actually executed in V8 after removing TS types with mock Group/Mesh/geometry objects. Tests exercise logic and call dispatch, not Three, GPU or actual render. No runtime edits.

## Cache baseline
200 holders x300 showLod calls, rotating 0/1/2. One shared mock level and two owned levels per holder. 60,000 selections, 600 creations, zero multi-visible or wrong layer-mask cases, 400/400 expected disposal calls for owned levels; shared level skipped as intended. Tests of adversarial aliasing: same geometry on two owned child meshes receives two dispose calls; repeated disposeLodHolder(h) receives two calls on same geometry. No demonstrated caller double drop; current drop removes holder from map. D-30 P2: consider identity-dedup + idempotence only if ownership contract needs it. Existing W20 tests cover unique owned geometry and raycast; mocked layer validation is not a raycast test.

## D-28 P1: headless or atlas-failure far fallback has wrong vertical origin and ownership
Exact createFarImpostor function executed with no document, mock geometry constructors, actual declared dimensions in build-lod.ts. Two independent constructions per type allocate distinct geometry instances, yet set sharedGeometry=true. Fallback uses centered box (height .9*h) and mesh.position.y=.45*h. showLod resets level root position and rotation to zero. Actual BuildView uses lift=0 for lod>0, hence analytic bottom after reset=-.45*h. Mock showLod confirmed offset reset; disposeLodHolder skipped flagged fallback (0 calls). Browser canvas atlas branch normally returns a group with geometry translated up and sharedGeometry=false; this is not a defect claim against normal atlas. Fallback is used without DOM or if atlas throws.
| type | fallback height m | ground before m | bottom after reset m |
|---|---:|---:|---:|
| house | 2.61 | 0 | -1.305 |
| hall | 3.24 | 0 | -1.62 |
| tower | 4.86 | 0 | -2.43 |
| field | .36 | 0 | -.18 |
| market | 2.79 | 0 | -1.395 |
Proposed source-owner correction: translate unique box geometry to ground origin instead of root offset, mark sharedGeometry=false; verify fallback in actual Three unit test, create two instances and compare ground bounds, disposal event on drop and no disposal for true shared GLB parts. No GPU leak measured; incorrect disposal dispatch reproduced. No global change of holder transform contract.

## D-29 P2: repeated fallback invalidation when kit reports ready but requested model missing
Exact BuildView invalidation predicate extracted and evaluated: stage/mat mismatch or (holder fallback && modelKitReady()). Expected stage/material changes trigger rebuild; stable nonfallback does not. Under ready=true and persistent fallback flag, 600/600 evaluations request rebuild. village-meshes.ts marks roof-stage fallback when expected kind unavailable; model kit normally marks ready after Promise.all loads; no proof of missing model in current shipped assets. This is a conditional failure-mode risk, not observed runtime churn. Check kit integrity and use per-model readiness/revision, bounded retry or fallback error telemetry before replacing every frame. Preserve eventual upgrade when real model becomes available.

## D-31 P2: construction stage fidelity at distance
Near factory selects plan/foundation/frame geometry, whereas createMidBuilding / createFarImpostor use dimensions/type without checking stage; distant planned or partial structures can appear finished by design or oversight. Source review only, not matched capture. Ask WORLD/ART whether coarse completed silhouettes are intended. If not, use inexpensive foundation/frame proxies with stable ground origin; verify transition across stage and LOD together. No change in authoritative collision/game state.

Suggestions: WORLD review D-28 as reproducible source-level regression, D-29/30/31 as conditional/fidelity follow-up. QA-F capture only after owner correction. Actual Node/Three/device resource lifetime remains untested.
