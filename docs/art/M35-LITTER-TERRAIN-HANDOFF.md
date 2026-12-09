# M35-LIT-12 A/B — shared terrain contact datum

Status: isolated diagnostic implementation in draft #956 (base M3.5 #849), not runtime. Actual Golden exported metadata, height binary, authored map and mesh blobs are pinned in M35-LITTER-TERRAIN-METRICS.json. Existing WORLD refined diagnostic mask provider used unchanged. Main height path godot/data/golden-height-v2-s42.bin. Height grid 251 x 251, 2 m cell; bilinear height is not native triangulated terrain. Metadata and map loaded by pinned blob SHA. Missing true road/trail, bridge, water and dynamic masks remain blockers.

## A: fit
160 density anchors per patch, all available LODs, fixed fragments reuse torn-lod2. Five independent offsets at each of three exported benchmark spots; not simultaneous placements. Tangent basis, conservative center disk clearance, sampled triangle interiors (12 mm maximum edge subdivision step), shared vertical support datum across all LODs. Reject excessive slope, relief, footprint or support difference. Intentional layer offset 0–2 mm. Baseline is horizontal mesh with lowest sampled point at center height (no layer offset), not prior native game.

2400 candidate placements, 2396 accepted / 4 relief rejects. 1778100 fitting samples; 7207 JS checks including input/acceptance accounting. Maximum baseline penetration by site: camp 8.112 mm, river 25.992 mm, market .996 mm. Computed minimum support gaps for accepted LODs at most 2 mm.

## B: separate denser audit
Center patch at each of three spots, independently reconstruct world triangles using resulting transform, 4 mm sampling. 480 accepted placements, 1195206 samples, min measured gap 0 m, maximum per-LOD minimum gap 2 mm, no sample below -0.1 mm. 3848 JS checks including 8 synthetic cases (flat, slope, masked, water, footprint, relief, LOD mismatch). No continuous collision guarantee, inter-object overlap, or exact native terrain proof. Synthetic Node regression fixture provided; Node CI not run. Actual Golden replay used direct repository reads and JS execution; standalone full replay runner not included.

## Reproduce synthetic tests
```sh
node --test data/art-manifest/m35-litter-terrain-fit.test.mjs
```

## Recommendations for LEAD / WORLD
- P0 do not enable gameplay placement until authoritative road, water, bridge and collision surfaces are delivered by WORLD. Preserve four rejected offsets and keep density fallback.
- P1 replace diagnostic terrain interpolation with actual native triangulated sampler; verify mask clearance is conservative, boundary queries and malformed source handling, test dense samples on all offsets, and check inter-object collision. Shared datum avoids translation jumps but not silhouette popping; integrate with 11E only after native visual review.
- P1 M35-LIT-13 next: regional palettes and measured mip filtering; do not assume biome IDs from diagnostic studies. M35-LIT-14 artifact manifest and native handoff.
- No merge, deploy, real Apple performance or WD-4 release. Canonical ownership tree still requires LEAD reconciliation; no takeover of independent QA #874.
