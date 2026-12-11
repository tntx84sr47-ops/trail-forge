# HERO-PERF-06 — actual portable mesh deformation evidence
Claim #1009, draft #1010, previous 1e6e11facb9442fb382df2cabc8c4a4c41d5f2a4. #935 is working on owner P0 neck silhouette and owns actual web geometry. This diagnostic uses **older portable #826 complete-body glTF** blob c343cb865887a248614cc2e1e235a1938fbd779b, not the new ART-12 shirt, not current game, and not a GPU/engine render. No geometry, weights, original animations, production hooks or other agent branches edited.

## Actual evidence
Fetched CPU evaluator blob a20d39660754685e334223e01e83d7beb895e2ca and exact motion functions; decoded glTF embedded binary, read joint/weight/position/index/inverse-bind accessors, applied forward hierarchy and weighted joint matrices to all 4678 vertices / 8404 triangles (44 skin joints). Implementation rejects unsupported bind rotation/scales, sparse/normalized accessors and nontranslation inverse binds; specific to pinned pilot. Neutral maximum position discrepancy 7.941e-8m vs stored positions, no bind triangle area <1e-10m². Exact fetched function bodies evaluated in JS isolate, not Node CLI. 693 sampled pose frames, 5823972 face-area comparisons at approximately 15Hz including endpoints. Compare area ratios against CPU-skinned neutral, not normals, self-intersections, strain tensor, skin separation, penetration or actual perceived defects. Ratios <.15 and >3 are diagnostic thresholds, not physical acceptance criteria. Counts are repeated face/time samples, not unique triangles.

| Motion | Cloth <.15 | Cloth >3 | Min ratio | Max ratio |
|---|---:|---:|---:|---:|
| resolve A |9|223|.05884|5.52183|
| resolve B |7|224|.07923|5.52184|
| resolve reduced |10|195|.06438|4.81657|
| greeting B |31|138|.02060|9.30728|
| greeting reduced |29|104|.00976|7.72528|
| recover |40|57|.02211|4.85052|
| wind |62|62|.04933|5.32887|
| prepare |22|56|.04436|4.92453|

No nonfinite ratios. Skin primitive no threshold crossings in these eight samples; Leather/Sole exactly unchanged. **Reject both reduced variants as automatic fixes**: expansion samples decrease but severe compression remains/worsens in sampled minima. Original A/B unchanged. Do not directly compare counts with #935's different web mesh.
## Localized culprit candidates
Worst regions cluster at elbow-associated cloth triangles:
- resolve B face4550 at 3.466667s, ratio .07923. Reduced at same time .24826, but reduced minimum .06438 at 1.333333s.
- greeting reduced face4764 at .927027s, ratio .009763 vs original .242321 at same time. Original minimum .020600 at 3.045946s.
- recover face4764 at 1.933333s ratio .022107; wind face4573 at 1.333333s .049333; prepare face4764 at 1s .044355.
Face IDs zero-based in Cloth primitive. Face4550 verts 2523/2520/2521; face4764 verts2651/2684/2685. Their bind face areas .00010534/.00013388m² (cloth median .00042304m²), not degenerate. All these vertices are blended between core and elbow, no shoulder influence; weights vary substantially across individual triangles. E.g. 4764 elbow.L .663327/.454/.454, remaining core. This is a concrete candidate for asset owner to examine (not proof of cause); shoulder-relative weighting/topology may be appropriate only after controlled evaluation. Do not edit weights here.
`HERO-NARRATIVE-SKIN-HOTSPOT-VERTICES.csv` contains exact positions and weights for 7 tracked faces, 21 face-vertex rows. `HERO-NARRATIVE-SKIN-HOTSPOTS.svg` contains actual CPU-skinned local face projections at 3 matched timestamps, 12 panels; local recentering, orthographic front/side, no shading/texture, purple outlines tracked triangle. Red ratio <.15, orange >3. Not skin rendering in engine.
## Reproduce and route
```
node data/art-manifest/hero-narrative-portable-skin.test.mjs /tmp/hero-perf-input.gltf
```
Verify input exact pinned blob. No Node CLI, Three.js/Godot, native importer, Khronos validation or Apple device executed here. Actual web model and current P0 neck visual not evaluated. Keep #935's actual skinned web adapter/garment/neck ownership, route this evidence to #826 portable owner for independent diagnosis, #877/#880 for validation as appropriate. Do not promote reduced candidates unless geometry and motion acceptance both improve. Prioritize resolving actual defects over more clips. 
