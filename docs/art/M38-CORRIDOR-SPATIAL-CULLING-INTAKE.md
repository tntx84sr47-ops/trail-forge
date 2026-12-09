# M3.8 tranche 31 — spatial terrain partition and camera-frustum review
Parent #931 at 876161e028d3e3fb66bed2a53279d574f0620eb1. Exact M1d #906 pinned metadata and height; bench.gd blob 867f4607bff9d4efadff8abe813384dc5a6b4f7c. No live engine changes.

## Actual geometry and camera results
Partition original 63,792 triangles by centroid, duplicate only shared boundary vertices, preserve source triangle order inside each triangle and Float32 positions/normals/UVs. AABBs use actual vertices, not nominal block extents. Conservative six-plane frustum test; 36 equally spaced headings for each of three existing M1d bench spots, actual bench camera formula and terrain look height; 956x440. 648 camera poses across six block sizes. Not occlusion, shadow pass, actual submitted GPU primitives, FPS or actual draw-call measurements.

| Block m | Mesh blocks | Mean camp tris | Mean river tris | Mean market tris |
|---:|---:|---:|---:|---:|
| 20 | 625 | 20,984 | 21,388 | 21,034 |
| 40 | 169 | 23,018 | 23,585 | 22,953 |
| 60 | 81 | 24,810 | 25,614 | 24,764 |
| 100 | 25 | 29,193 | 30,446 | 29,662 |
| 200 | 9 | 36,156 | 39,566 | 42,075 |
| 500 | 1 | 63,792 | 63,792 | 63,792 |

Propose 60m and 100m as two candidates for WORLD/PERF comparison, not auto tier selection. 60m averages about 25,063 candidate triangles and 30.08 candidate blocks across three equal-weight orbits; 100m about 29,767 triangles and 11.19 blocks. 20m reduces triangle estimate further but ~203 candidate blocks on average, likely costly; actual engine profiling needed.

## glTF material and geometry evidence
New corridorSpatialGltf reuses prior terrain exporter, one independent mesh node per block and a shared material. Source precision retained before Float32 encoding; tested all encoded POSITION/NORMAL/TEXCOORD_0/COLOR_0 scalar bytes against monolithic reference and every local index. Actual in-memory export:
- Monolithic 1,808,220 raw attribute/index bytes (includes color).
- 60m: 81 nodes, 1,987,740 bytes, 2,751,394 serialized ASCII chars; 4,080 duplicated vertices.
- 100m: 25 nodes, 1,897,276 bytes, 2,561,228 chars; 2,024 duplicated vertices.
These are raw buffers, not GPU allocation. Full model triangle count unchanged, no geometry simplification or new water. No actual file export/import; existing canonical water receipt unchanged. Independent validator and native importer remain required.

## Tests
1,427,927 canonical partition/frustum checks, 2,021 synthetic checks, 1,163,268 canonical binary exporter checks actually executed through V8 adapters (2,593,216 total). Includes synthetic boxes outside each tested plane and boxes containing known interior points. Node fixture authored, not executed in Node. See golden-corridor-spatial-culling-audit.json for detailed per-scene min/mean/max estimates; its rawBytes field excludes color, unlike actual export byte figures above.

## Handoff
WORLD/PERF should stage either partition in an approved isolated terrain review, keep original collision and water geometry, compare same terrain policy for water-only frames. Preserve node separation on import, verify actual frustum behavior, draw count, shadow costs, material color and frame-time/thermal metrics on iPhone/MacBook. No manual duplicate culling manager; use engine's own bounds where possible. QA E/F existing native import and matched capture queue; LEAD append intake once. No native compile, Metal, actual screenshots, WD-4 authorization, main edits or deploy. Local Godot unavailable.
