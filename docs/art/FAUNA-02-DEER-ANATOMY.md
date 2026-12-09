# FAUNA-02 — connected deer anatomy and visual motion (tranche 1)
Scope: canonical deer from data/animals.json, original procedural study, no copied asset. Separate additive ART branch from main d5e33af33017a337a1e73154f7d134966dd6336c. FAUNA-01 #870 pinned f033dc11580d1a77a675371607d9a3ecf0d09a9b preserved unchanged for independent ASSET-QA #874. No overlap with WORLD/COMBAT/M3.3 horse/QA or hot files. No runtime hooks, no native port, no deploy.

## Measured
| Metric | FAUNA-01 near | FAUNA-02 near | FAUNA-02 mid |
|---|---:|---:|---:|
| Separate topological parts | 22 | 1 | 1 |
| Triangles | 1008 | 1108 | 916 |
| Vertices | 548 | 556 | 460 |
| Skin joints | 0 | 21 | 21 |
| Clips | 0 | 5 | 5 |
| Binary glTF buffer bytes incl. animation | not comparable static | 247272 | 240360 |
One oriented closed connected manifold, Euler characteristic 2, tail/ear/leg sockets joined to trunk, smooth area-weighted normals, per-vertex linear coat pigments and skin weights. Same silhouette ring count retained in mid to avoid flexion defects; only 17.3% triangle reduction. No authored UV texture/fur, no realistic eye geometry, no anatomical expert review. Procedural silhouette is a prototype, not a finished BDO-grade asset.

Five looped in-place clips at default 60 fps sample cadence: walk (1.12s, 0.50m/s), trot (0.70s, ~1.19m/s), idle, alert and lowered-head feeding study (not verified mouth-ground feeding). Speed metadata for future visual-only root matching; do not alter authoritative movement. Gallop, cross-clip blends, turn/terrain/multi-axis IK, quadruped dynamics, weather/fur, boar and raccoon remain unimplemented in this tranche.

## Evidence and self-review
Exact committed mesh/motion/crossing/exporter bodies and audit executed via V8 adapter: 80,694 checks PASS, 2,410 analytic poses, 480 strict triangle-crossing probes (48 per clip/tier), decoded glTF animation midpoint comparisons. Initial reach clamp: walk 18.33mm, trot 44.27mm; final sampled analytic target residual below 1e-8m. Decoded midpoint max errors walk 1.072mm, trot 1.849mm, max sampled stance longitudinal error 0.082mm. Analytic skinned floor min within floating-point epsilon. Initial strict bind crossings 29/27; current 0/0. Final sampled strict nonadjacent interior crossings 0 in 480 analytic probes; detector excludes adjacent triangles, coplanar overlap and tangencies, so no blanket collision-free claim. Actual skinned shape may still have compression/visual defects; no verification between crossing probes or of full glTF interpolation mesh crossings.
 
Visual evidence: [source-mesh projection](FAUNA-02-DEER-COMPARISON.svg) compares exact FAUNA-01 pinned geometry vs FAUNA-02 and three candidate poses using same metric scale/camera in each row. It is a software triangle projection, not a native screenshot. Node CLI, external Khronos validator, actual Godot playback, full suite and Apple hardware tests not run. Do not merge into runtime before LEAD/WORLD gate. 

## Reproduce
- `node data/art-manifest/fauna02-deer-audit.mjs`
- `node data/art-manifest/fauna02-deer-export-cli.mjs /tmp/tf-fauna02`
- Independently validate both files and import into isolated Godot scene. Record exact SHA/version, animation loop, orientation, material, skin deformation and fixed-camera comparison; reuse ASSET-QA and M3.8, do not replace pinned #870 evidence.

## HANDOFF intake
2026-12-09 | ART FAUNA-02 tranche 1 | Suggestions: (1) P1 ART anatomical reference-based coat UV/fur, eyes, neck and shoulders after actual review; (2) P1 ART deer gallop, terrain adaptation, grounded feeding and cross-clip transitions with measured contacts; (3) P1 ART boar and raccoon use species-specific distinct rig/proportions, do not clone deer; (4) P0 existing ASSET-QA A/B/E run delta conformance and native playback after pinned #870 batch, do not alter prior claim or duplicate QA; (5) LEAD append intake once and regenerate existing registry, WORLD retain existing animal behavior and LOD authority. 
