# M3.8 tranche 13 — water junction audit
Source parent: #851 at 069ce4812440047c5a5f495d784f8444fe5734b0. The source world blobs exactly matched tranche 12 pins. This isolated child branch does not alter the parent branch, main, or runtime.

## Measured result
| Pair class | Positive-area triangle pairs | Pairwise projected area (m²) | Pairwise area with gap ≤ 2 cm (m²) | Max gap (m) |
|---|---:|---:|---:|---:|
| Lake/lake | 0 | 0 | 0 | 0 |
| Lake/river | 56 | 4.863264 | 4.741060 | 0.030363 |
| River/river | 146 | 26.434659 | 3.497824 | 0.108050 |

18,711 source triangles; 202 positive-area pair intersections. Pairwise sums may count a multiply overlapped area more than once; they are not the area of a union. The 2 cm diagnostic threshold is not a hardware z-fighting guarantee. The river/river bounds are x 308.71–316.00, z 124.56–132.29; lake/river bounds encompass separate potential junctions. No geometry was removed.

## Reproduction
From this branch:
`node data/art-qa/m38/golden-water-junction.test.mjs`
`node data/art-qa/m38/check-golden-water-junction.mjs /path/to/pinned-world-checkout`

Exact committed pure geometry logic executed in V8 on canonical height/map data; five synthetic cases and nine 2m/4m spatial-grid agreement checks passed. Node CLI and native rendering were not run. The two grid resolutions agree on positive-area pairs and areas; this is not independent geometric validation.

## HANDOFF intake (LEAD: append once, do not overwrite shared log)
- P0 ART/WORLD: resolve lake/river and river/river overlap using a canonical ownership mask and explicit junction policy, preserving authoritative water surfaces and source depths.
- P0 ART/WORLD: split report by source river identity and validate non-overlapping geometry, shared boundaries, continuous depth, ford, and camera views before native acceptance.
- P1 QA/PERF: capture matched grazing-angle shots at the actual junction coordinates on Apple devices when WD-4 permits; record renderer and transparency settings. No deployment, native transition, or FPS claim.
