# M3.8 tranche 33 — lossless spatial water partition
Parent #933 at bce3594a27a8471b17f8c751e988363d6a4b5327. WORLD M1d #906 immutable merge 939c391d9763337245ef592cca4b5871f2644520. No runtime/collision/terrain edits.

## Actual implementation
Reuse existing spatial partition by triangle centroid on the exact packed lake and river meshes. Keep every triangle, exact encoded POSITION/NORMAL/COLOR_0/TEXCOORD_0/_DEPTH/_FLOW/_WATER_MASK bytes and original winding. Shared vertices copied to adjacent nodes without moving them or recomputing attributes; keep the two original material definitions, identity world coordinates, actual AABB for each mesh. No artificial split geometry, displacement, wave resets or secondary hydrology. World-space wave functions need the same host time, heading, wind and footprint on all blocks; synthetic test confirms duplicated vertices yield identical CPU wave normals at three times, not shader/native continuity.

## Actual in-memory results
| Block m | Nodes | Vertices | Raw bytes | Mean potential water triangles across 3 orbits |
|---:|---:|---:|---:|---:|
| 500 (two original surfaces) | 2 | 11,242 | 787,332 | 15,810 |
| 200 | 9 | 11,414 | 797,652 | 10,009 |
| 100 | 17 | 11,512 | 803,532 | 7,830 |
| 60 | 33 | 11,708 | 815,292 | 7,071 |
| 40 | 57 | 11,962 | 830,532 | 6,586 |

All variants retain 18,802 triangles. 60m estimate -55.3% against original two mesh AABBs, +27,960 raw bytes (+3.55%), mean 11.67 potentially visible blocks. 100m estimate -50.5%, +16,200 raw bytes (+2.06%), mean 6.74 blocks. 40m may be more expensive in draw setup; not a tier recommendation without measurement. 540 camera poses (5 partitions x 3 M1d spots x 36 headings); conservative AABB counts only, no occlusion or actual GPU costs. 782,287 canonical and 12 synthetic checks executed in V8 with adapters. New Node test authored, not run in Node. Raw bytes include all encoded attributes/indices, not allocation or serialized overhead.

## Integration boundary
New spatialWaterGltf returns a water-only glTF candidate with unique per-block nodes. This is deliberately a separate format; the guarded native two-node loader and receipt #926 must reject it rather than silently import incomplete water. Existing baseline resources and hashes unchanged. WORLD must approve and implement explicit custom-channel remap for each block (or separate reviewed native payload adapter), verify identity coordinates and same material/clock, then compare 60/100m with original two surfaces. Use existing engine frustum culling, no manual hide logic; verify cross-block seams, bank/ford, shoreline foam, phase continuity and restore. No claims of SSR/refraction or new shadows. Keep same terrain policy and lighting for matched frames; use #932 for terrain tradeoff independently. Existing QA E/F own native import and capture, PERF actual draw/GPU/thermal metrics. 

## Remaining gates
Canonical in-memory glTF generated, not written to disk, independent validator and native import not run; local Godot absent and no Metal/device results. WD-4/owner approval remains required. LEAD append intake once, reconcile stacked branches. No merge or deploy requested.
