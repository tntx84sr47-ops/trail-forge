# QA-D D9 — existing remote-gear distance LOD jitter

Pin main 8c38a420733a036c1b21778296dae6ed6c2720e5. gear-lod.ts blob 29c6e9194060f0e59d1879f5bfa86b3e8e046ceb; lod-band.ts blob 2129b60f5c29b7b6a31c79c16601b98675a0e615. Read build-lod-budget.ts: HERO_GEAR_FULL_DIST=25, mid=60. Exact gearLodLevel and existing bandLevel bodies evaluated in V8 with only TS type annotations, non-null markers and exports removed. No Three, no actual game frame, no runtime change.

D-21 P1 review: gearLodLevel is stateless threshold logic (0 <=25, 1 <=60, 2 beyond). applyGearLodRoot toggles fine gloves/bag at 25 and hats/boots at 60; local hero stays tier0 per source comment. Existing G188 test covers static boundaries but not time sequences. Actual consumer update cadence and any external hysteresis not audited, so no claim of an observed in-game flicker.

Synthetic inputs: six runs, 3600 calls each, alternate edge-amplitude / edge+amplitude, initial level obtained from first distance. Compare current function to the existing WORLD bandLevel(prev,d,[25,60]) at its default 12% hysteresis. Both functions actually executed.

| Threshold m | Amplitude m | Current changes | Existing bandLevel changes |
|---|---:|---:|---:|
| 25 | .05 | 3599 | 0 |
| 25 | .5 | 3599 | 0 |
| 25 | 2 | 3599 | 0 |
| 60 | .05 | 3599 | 0 |
| 60 | .5 | 3599 | 0 |
| 60 | 2 | 3599 | 0 |

21,600 distance samples, 21,594 raw tier switches versus 0 with stateful band comparator. Not frame timing; deliberately adversarial input alternating across thresholds. Proposal only: share existing WORLD hysteresis, keep per-actor state, reset on despawn/rebuild/profile change; preserve local hero behavior and authoritative equipment; confirm UI/actor integration and visibility semantics before changing current code. Proposed thresholds if 12% adopted: near->mid >28m, mid->near <22m; mid->far >67.2m, far->mid <52.8m. A far-tier jump must still handle large camera teleport. Review current callers with LEAD before deciding whether this is already mitigated. 

Suggested acceptance: actual remote/companion walk across edges and oscillating camera, count transitions and actual visible gear; compare close-up silhouettes; confirm state cleanup and no change to gear stats. Retain existing G188 boundary test for initial stateless selection, add sticky tests for dynamic path. No production patch, no native claims. 
