# M3n — paired upper/lower lid articulation and visible closure study

Continuation of M3m, draft #826, pinned hero topology. All files additive; original and repaired GLTF, runtime and main untouched. No export, deploy or native renderer. This is a landmark study, not a production anatomical rig.

## Implementation
- Welded topology: 4244 vertices from 4435 indexed positions, 8440 triangles, 46 open edges (single neck boundary), no edges with more than two incident faces. Eyes have no open rim boundary to auto-label.
- Seven manually selected upper/lower landmark pairs on positive-X eye and exact mirrored counterparts: 14 pairs total. They are candidate anatomical landmarks, not a certified continuous lid rim.
- Coupled closure allocates 80% of vertical travel to upper lid and 20% to lower lid, with provisional .5mm endpoint gap. Bounded three-ring weighted harmonic correction; optional depth correction, no changes to neutral positions or mouth channel. Separate area repair locks the landmark endpoints and corrects adjacent triangles.
- New orthographic +Z software visibility diagnostic rasterizes actual head and textured eye geometry at 64x64 per eye. It tests visible projected eye coverage, not rendered visual quality, physical closure, swept contact or occlusion at arbitrary camera angles. No backface culling, no shading; 1um depth comparison tolerance.

## Measured evidence
Exact module bodies executed in JS isolate on pinned source and M3k hero meshes. Node CLI, all NPC variants, Khronos, Godot and Apple hardware not run.

| metric | M3k | M3n raw | M3n area-restored |
| --- | ---: | ---: | ---: |
| mean absolute vertical paired endpoint gap (mm) | 1.1814 | .5000 | .5000 |
| signed gap range (mm) | -1.762 to -.332 | +.5 | +.5 |
| mean lower lid lift (mm) | 0 | 1.7115 | 1.7115 |
| mean upper lid descent (mm) | 10.2391 | 6.8462 | 6.8462 |
| mean 3D endpoint landmark distance (mm) | 2.7274 | 2.4980 | 2.4980 |
| projected-area minimum | .12061859 | -.02322519 | .12061859 |
| projected-area failures | 0 | 7 | 0 |
| new transverse pair occurrences vs original (72 eye-pose cases) | 92 | 788 | 788 |
| eye-pose count regressions | 14 | 34 | 34 |

Five full-articulation parameter studies and four partial blends tested. A .125 blend certified area but produced 170 new pairs; the other blends failed area certification. Full raw studies produced 788–1519 new pair occurrences. Do not conflate a smaller signed vertical gap with correct 3D closure or physical contact.

Visibility: each eye covers 3381 of 4096 grid cells, neutral visible 657. At 25/50/75/100% blink, M3k visible cells per eye = 442/208/4/0; area-restored = 503/329/148–149/9. Half-weight visible projected area is 9.73% of full eye footprint vs 6.15% M3k; at full closure .266% remains exposed vs zero sampled pixels for M3k. The new trajectory closes later but misses full coverage. Not approved. New pairs include potentially internal or intentional contacts; exposed-contact classification still missing.

## Reproduce
node data/art-manifest/npc-lid-audit-m3n.mjs
Add --strict for nonzero exit when the candidate fails any area, new-pair or closure criterion. CLI also evaluates variants not fully measured in the isolate, report separately.

## Recommendations / registry intake
1. P0 ART: mark continuous upper/lower rims and actual exposed surfaces with reviewed anatomical topology, including corner anchors and depth; current seed pairs cannot guarantee a true lid seal.
2. P0 ART: author curved lid trajectories with contact-aware depth constraints; preserve positive area and use projected visibility across viewing angles. Avoid treating global intersection count as a direct measure of visible defects.
3. P0 QA: add independently sampled blink/gaze rotations and time-continuous swept intersection/closure tests after candidate selection.
4. P1 ART: bind lashes to reviewed rim deformation and build jaw/lip articulation after correct lid seal.
5. P0 LEAD/WORLD: leave original assets and draft unchanged until native Golden Scene/Apple measurements and NPC batch pass. No hooks or deploy.
