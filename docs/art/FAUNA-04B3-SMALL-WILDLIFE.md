# FAUNA-04B.3 — compact wildlife first tranche
Claim #942, PR #886, base 1e4b264c979d22e3f2d10233708d0e57f206428e. Verified canonical main IDs armadillo, opossum, iguana, anolis_green, anolis_brown; no competing dedicated claim found. Remaining gecko/skink/gopher_tortoise and any other species subject to fresh ownership check. No edits to main, spawn, protected/photo-only/invasive flags, AI, WORLD, COMBAT, CI or deployment.

## Delivered source candidates
Five canonical IDs, ten connected closed body meshes and 50 visual transition clips. Green/brown anoles deliberately share anatomy and have distinct pigment; not five independently sculpted bodies. Armadillo 1076/884 tris near/mid, opossum 1076/884, iguana and both anoles 1056/864. All below 1500. 23 bones including unused ear placeholders on reptiles to preserve shared solver contract. Source armadillo surface relief and band pigment, not independently articulated armor plates or rolling behavior. Opossum tapered muzzle and bare-tail pigment, not prehensile grip. Reptile wider stance, iguana crest surface, static anole throat patch, not separately deployable dewlap or individual digit/talon geometry. Painted eyes, no native iridescence or physical collision. Anole uniform scale .2 relative to normalized solving mesh; world positions and root translations scale consistently. 
Shared 04A builder supports optional profile and reptile ear/leg changes; six prior mesh JSON outputs exact before later armadillo-only solver change. Shared exporter accepts optional track/pair inputs with default functions unchanged; full previous glTF parity not rerun in this tranche. Removed duplicate planner: 3750 B3 plan objects and 450 prior canid/rabbit plans exactly equal across refactor. 
Spatial fixed stance anchors, conservative authored stride/lift, lateral three-segment tail motion. Five sequences (stand→walk→run→run→walk→stand, including steady run). Armadillo lateral knee-pole calibration corrected sampled folds. No physical speed accuracy, real climbing, obstacles, burrowing, reactive states, world authority or game integration. Motion solves on normalized mesh and mild normalized synthetic terrain; no claim of realistic maximal gait. 

## Executed evidence
Analytic gate 264440 assertions, 7350 poses, 2550 strict crossing frames. Ten mesh combinations, five sequences, straight and ±.15/m normalized curved trajectories, mild test terrain (.009x+.012z+.001sin(4z)). Zero sampled strict crossings, unreachable poses, significant penetration or stance anchor drift. Max normalized FK 1.78e-16m, penetration 1.14e-16m; closed oriented topology/Euler, normals and skin weights. Not continuous collision proof; detector excludes tangent/coplanar/adjacent cases. 
| Kind | Export assertions | Every adjacent midpoint poses | Crossing frames | Max world hoof error | Max vertex error | Near/mid binary bytes |
|---|---:|---:|---:|---:|---:|---:|
| armadillo |48908|1904|238|1.500mm|2.380mm|478292/461180|
| opossum |46850|1822|230|1.967mm|2.439mm|460964/444272|
| iguana |55346|2160|276|1.679mm|1.747mm|527600/511076|
| anolis_green |37756|1460|186|.326mm|.329mm|387236/371384|
| anolis_brown |37756|1460|186|.326mm|.329mm|387236/371384|
Export audit 226616 assertions, 8806 decoded midpoint poses, 1116 sampled strict crossing frames, zero detected; max decoded penetration .03594mm. Flat authored trajectory only, no terrain glTF bake. Ten in-memory glTF documents, 50 sequences, 30 PNG maps. Material audit 1270 assertions, exact stored PNG RGB roundtrip for 58982400 bytes; CRC/Adler, zero raster overlaps, 0–15 subpixel faces per atlas, dilation fallback. 1024/512 charts, one primitive and material, linear no-mip sampler. Material audit checks regenerated PNG encoding, not independent external image viewer; 6000 separate bounded pigment field probes. Combined three primary audits 492326 assertions, 16156 analytic/decoded poses, 3666 crossing frames. Exact fetched sources executed through V8 import-stripped adapter, not full Node module loader; decoded audit before exact planner parity refactor. No Khronos validator, native Godot import, actual visual acceptance, full suite or device performance; local filesystem/compressed CLI not executed.
[Source geometry bind vs run pose](FAUNA-04B3-SMALL-WILDLIFE.svg), fixed camera/scale within species, sampled face pigment; not a native screenshot and not inspected in engine.

## Reproduce
`node data/art-manifest/fauna04b3-motion-audit.mjs`
`node data/art-manifest/fauna04b3-export-audit.mjs armadillo` (repeat remaining kinds)
`node data/art-manifest/fauna04b3-material-audit.mjs armadillo` (repeat remaining kinds)
`node data/art-manifest/fauna04b3-cli.mjs /tmp/tf-fauna04b3 all`

## HANDOFF
2026-12-10 | ART FAUNA-04B.3 first tranche | Suggestions: (1) P1 next remaining canonical gecko/skink/gopher_tortoise after ownership check; preserve photoOnly/protected flags and no gameplay edits; (2) P1 anatomy-specific reptile toes, independent dewlap and segmented armor, distinct anole proportions, credible gait/eye refinement, actual reference review; (3) P1 04C texture residency, far LOD and shared material budgets; (4) P0 independent #874 delta after existing frozen scope, external/native conformance and actual Apple profiling; (5) LEAD append intake once. No merge/deploy.
