# M3.3 — swing correction transfer (experimental, NOT production)

Extends isolated temporal-window reference. Uses actual near/mid glTF, same bounded IK and nominal contact frames. For each frame within 75ms of .275/.675s, transfer nearby correction vectors relative to nominal local targets, rescale by unlocked fraction with donor denominator floor .25, and blend for all legs/front pair/hind pair. Keep original candidates, preserve locked targets, require .2m nominal deviation cap and no new clearance below min(previous clearance,.025m). Search minimizes peak adjacent root step then original energy/deviation objective. This is an offline fixture-tuned search with lookahead, not a causal runtime algorithm. No working solver, active #826 branch or main modifications.

## Executed evidence
`node data/art-manifest/horse-gallop-transfer-experiment.mjs` reproduces nine fixture matrix (CLI not run here). Exact parameterized function and matrix assertion bodies executed in JS isolate on decoded actual near/mid assets. Three speed factors x three slopes, 121 frames each: 1089 accepted per LOD, 2178 across LODs, no rejection; locked target residual <1e-15m and root LOD delta 0. All nine improved 120Hz peak, squared-step sum and maximum sampled acceleration; 30/60Hz all-phase peak did not regress in any fixture. Four of nine remain above proposed 3m/s threshold (previous 7/9).

| Matrix max | Baseline | Transfer |
|---|---:|---:|
| 30Hz all offsets (m) | .172076526 | .169312596 |
| 60Hz all offsets (m) | .151415013 | .151415013 |
| 120Hz (m) | .145124682 | .107834218 |
| Max sampled root acceleration (m/s²) | 2477.575721 | 1603.579456 |
| Sum squared adjacent steps (m²) | .494534112 | .290748628 |

Original worst fixture x1.1/+12%: 120Hz peak .145124682 -> .103031632m (-29.0%), sampled acceleration 2477.58 -> 1546.16m/s², 116 altered foot-frame targets per LOD, max deviation from previously accepted target .0853503m. Its residual worst transition moves from .675s to .275s. New matrix worst is x1.0/+12%, .107834218m at 120Hz (12.94m/s), still far above 3m/s. All-phase 30/60Hz are subsamples of 120Hz paths, not independent solvers. Numerical contact and pilot joint constraints do not validate whole mesh collisions, anatomical plausibility, actual rider motion or render.

## Suggestions and next gates
P0 ART generalize window triggers to phase/quality transition and knee feasibility, remove fixture-specific timestamps, address remaining uphill peaks; run all 36 gait scenarios and out-of-sample speeds/slopes, starts, turns and independently solved variable dt. P0 WORLD/LEAD coordinate predictive terrain/rider work; do not promote until native matched clips, actual skin/hoof clearance and device timings pass. P1 quantify candidate search cost and replace offline lookahead with bounded causal prediction if needed. No native Godot/Metal, Apple hardware or full gait regression executed.
