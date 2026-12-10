# M35 G3B — streaming hysteresis and transition geometry budget

Review branch only, PR #956, no changes to WORLD or actual game. G3A native trace replay was confirmed in run 48447433740 (269311 checks, 0 failures, 171 swaps). G3B source uses global ID ownership namespace (world:chunkX:chunkZ:slot), nearest retained chunks first, 0.12 m distance margin, 500 ms chunk hold and at most one new whole chunk per 250 ms. The selected coarse floor must fit; missing sources and emergency cap reductions bypass hold. No actual disk/asset streaming. A loaded chunk may be replaced by a sufficiently closer candidate once eligible. Initial warm-up also uses admission limit.

## Matched synthetic stress
Three 160-anchor source-cost patches, eight seconds, 7 Hz small boundary jitter for first 3 s, camera traversal, cap 3000→1800→6000→3000, then one unavailable chunk. Compared greedy, stable, stable with up to 600 triangles reserved for overlap (limited to preserve 1564-triangle single-patch coarse floor in this fixture). Actual JS 38496 checks at 30/60/120 Hz, all caps respected. See M35-LITTER-G3-STREAMING.json.
At 60 Hz:
- greedy: 7360 admissions of individual anchors including initial warmup, 7200 removals; 13440 structural events after initial frame during first 3 s.
- stable: 640 admissions, 480 removals, zero first-3s churn; 4 whole-chunk admissions, 160 final anchors.
- reserve: same structural counts, 122 transition overlaps started, 8 immediate hard swaps for insufficient overlap capacity, 33 cancelled active overlaps, 83 expired; stable without reserve 144 starts, 46 hard swaps, 63 cancellations, 75 expirations. The number of decisions differs, and cancellations are not included in hard-swap counts. No proof of perceptual improvement. At 60 Hz reserve mean base geometry 2879 vs 3162, screen proxy 1.559M vs 1.424M (higher is worse; heuristic only). Reserve reduces hard-swap count at cost of detail; not universal default. Peak combined geometry across all reserve cadences 5622 at global cap 6000, max 8 overlap meshes, max temporary triangles 692 (reservation is up to 600, spare base budget can also be used). Full geometry accounting and elapsed-time checks.

## Engine replay
Added Node regression tests and extended isolated Godot replay to instantiate temporary old-mesh nodes, validate identity/pose/current target and actual imported index cost, remove expired/cancelled overlap meshes and enforce combined cap. Trace replays computed decisions; no real-time native solver, shader, blending, rendering performance, native terrain or WORLD asset IO. Both meshes are present in headless replay, not visually faded. CI run [48448231125](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48448231125) queued when this record prepared.

## Gates / next
- G3C: actual transition shader (dither or another validated method on Compatibility and Apple target; do not assume per-instance transparency works), depth and shadow behavior, frame sequence visual comparison; preserve strict overlap budget. Avoid double AO.
- G3C: per-instance incremental streaming queue rather than abrupt whole-chunk removal; chunk distances and slot ownership must come from actual WORLD. Test cache memory and unload/reload.
- G3D: native real-time solver and MultiMesh/instance batching; compare actual timings on Apple. No FPS claims.
- WORLD authoritative road/bridge/water/collision masks still absent; G1 remains partial. Do not enable placement in game. LEAD reconcile registry; independent QA #874 remains independent. Original G0 manifest covers older files; G3B pins recorded by Git history, not included in 93-file manifest. No main merge or deploy.
