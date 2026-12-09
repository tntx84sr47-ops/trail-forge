# M3h — predictive terrain-relative hoof placement

Opt-in extension of existing M3f and M3g in draft #826. No duplicate rig, no native hook, no authoritative movement changes. Existing defaults unchanged.

## Implementation
- terrainRelative samples each foot's local terrain height rather than relying on centre-of-body terrain height; preserves nonnegative authored lift relative to ground.
- strideScale scales longitudinal hoof excursion about rest sole and reference travel together, not gait cadence. Tested 0.65 (35% lower reference speed); do not confuse with full-speed recovery or enable without movement contract approval.
- lookahead forecasts up to 120ms of sampled blended source trajectory and eases swing target toward the next stance point before acquisition. Uses precomputed analytic replay only. Existing fully planted anchors unchanged; previous M3f mesh penetration/step/rotation and no-reject gates unchanged.
- descentBias optionally lowers preferred root height for negative longitudinal slope (tested 90mm), not guaranteed actual root displacement. Keep different strategies for ascent/descent. Rider adapter scales experimental acceleration consistently with stride.
- Offline audit first attempts original-speed terrain-relative variant across up to six phases, then reduced-speed predictive uphill or lowered-trunk downhill variant. Checks both LODs and mounted rider; rejects incomplete sequences. Not a real-time adaptive controller.

## Numerical evidence
Exact assertion bodies executed in JS isolate with actual near/mid glTF buffers. Node CLI, native Godot, rendering, tsc and physical devices not run. Six adjacent gait directions x four initial phases x two grades (+/-20deg), 48 distinct cases; 55 sampled frames per sequence at 120Hz over .45s. Same-phase variant comparison:
| variant | uphill admitted /24 | uphill rejected frames | downhill admitted /24 | downhill rejected frames |
| --- | ---: | ---: | ---: | ---: |
| original M3f | 0 | 254 | 0 | 96 |
| terrain-relative, full speed | 6 | 297 | 0 | 364 |
| terrain-relative, .65 stride | 14 | 105 | 2 | 187 |
| .65 stride + .12s lookahead | 14 | 93 | 2 | 243 |
| .65 stride + .09m descent bias | 14 | 105 | 11 | 133 |

Lookahead uphill nominal stance displacement sum .91247m -> .52763m (~42.2% lower), but feasible interval sets differ, so not an identical-contact comparison. Downhill lookahead worsens rejected-frame count and is not selected. Lowered-root preference improves whole sequences but not all individual frame metrics.

Final offline phase search + rider gate: uphill 16/24 (8 original reference speed, 8 reduced), downhill 14/24 (all reduced). 30/48 complete sequences, 18 blocked; 1650 frames per LOD. Selected actual hoof vertex max plane penetration <=6.11e-16m; rider target max foot error <=1.76e-15m, hand <=1.09e-15m, LOD difference <=8.90e-16m; max sampled local root step 23.61mm, max hoof step 83.13mm at 120Hz. No jerk or physical force measurements. Default M3f audit rerun unchanged (39 accepted complete transitions, 2145 frames per LOD). Do not combine different scenario denominators as one performance metric.

## Native gates and recommendations
1. P0 LEAD/WORLD decide supported slope-speed envelope using real movement and terrain; 18 scenarios remain blocked, not a safe automatic fallback.
2. P0 ART validate exact contact schedule, predictive nonplanar foot placement and swept mesh clearance; improve descent without arbitrary speed change where possible.
3. P0 WORLD/ART use matched native replay and actual rider/tack meshes, no double transforms; check 20deg grades and cross-slope separately.
4. P1 ART compute bounded velocity/acceleration/jerk and authentic authored foot roll and balance; current discrete displacement caps are provisional.
5. P1 WORLD bake approved phase tables and profile 1/4/12 actors on real iPhone/M2. No brute-force search or per-frame mesh reconstruction in production.
