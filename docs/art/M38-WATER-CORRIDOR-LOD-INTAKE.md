# M3.8 tranche 30 — protected water corridor stitched terrain candidate
Parent #930 at 2e15d248ad656f65dff9d2445a08ca03293c309b. WORLD #906 immutable M1d merge 939c391d9763337245ef592cca4b5871f2644520. No main, runtime, collision, or water geometry changes.

## Implementation
Reuse existing buildSeamTile/auditSeamTile/assembleGoldenTiles. Split the 500m window into 625 fixed 20m tiles, preserving every 2m perimeter vertex. Mark every tile intersected by a Float32 water triangle bounding box expanded by 2m (conservative, not exact intersection). Keep prior checkpoint/building-protected tiles. Protected tiles use original full-resolution source triangles; elsewhere choose the coarsest stitched tile meeting the source lattice error cap. Fixed static candidate, not live dynamic LOD or a replacement collision mesh. The optional prior inventory must use the same tile size.

## Actual comparison
| Static candidate | Triangles | Peak source-lattice error |
|---|---:|---:|
| Full original terrain | 125,000 | 0m |
| #930 all-medium with 14 full chunks | 72,200 | not globally capped |
| Prior stitched terrain | 67,038 | .249875m |
| New 0.25m corridor (selected) | 63,792 | .249875m |
| New 0.5m corridor | 54,462 | .499667m |
| New 1m corridor | 53,870 | .826592m |

Selected candidate: 145 water tiles, 180 protected tiles in total, 196 full-resolution tiles after dry error selection. 32,397 indexed vertices, 95,188 interior edges and 1,000 outer boundary edges. Existing seam assembly passed exact shared-vertex and manifold edge checks. All 24,767 water triangle bounding-box tile incidences are full resolution; 30,009 water vertices/centroids sampled, zero hidden, minimum clearance .0799887m. This is conservative footprint coverage and sampled clearance, not an exact continuous intersection or native visibility proof. The full terrain is fixed, so comparison against hypothetical all-medium fallback is not a camera-dependent frame cost comparison. No draw-call, memory, FPS or thermal claims.
88,538 canonical + 12 synthetic assertions actually executed in V8 with import/assert adapters. Node test file authored, not run in Node. Frozen plan in golden-water-corridor-lod-plan.json. The original staging manifest and baseline hashes remain unchanged: new terrain requires an explicitly separate approved export, not silently overwriting #926 reference.

## Handoff
- WORLD/PERF: consider selected 0.25m static terrain as review candidate. Maintain live collision and height queries. Build a separate approved export via existing assembleGoldenTiles(g, plan.rows, plan.size) and terrainReviewGltf; preserve baseline/candidate same terrain policy for water-only comparison. Compare terrain independently before water.
- QA: repeat geometry acceptance and native matched captures, inspect seams, dry banks, ford and far river; no new QA harness. For performance use actual per-frame culling/triangle counts, not static total.
- LEAD: append intake once; no merge/deploy request. WD-4 approval, native import, compiler, Metal and real candidate screenshots remain unverified. Local Godot unavailable.
