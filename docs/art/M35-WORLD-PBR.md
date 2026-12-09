# M3.5 — Portable world PBR: first environmental material tranche

## Scope and boundary
Working scope chosen for M3.5: environmental PBR under the Apple-first art plan; the master plan uses M3a–e and does not independently define the numeric subtask. M3.4 already owns item/material recipes (iron, steel, leather, textiles, wood and stone); M3.6 owns equipment/armor. To avoid duplication, this tranche supplies **environmental ground surfaces**, not item textures, mesh/equipment, lighting changes, renderer or gameplay. No runtime hot files touched. No external assets used. These are procedural exemplars, not scanned photoreal assets or a finished scene.

| Surface | Repeat in meters | Mean roughness dry/wet (128 px, seed 42) | Max normal length error |
| --- | ---: | ---: | ---: |
| forest_loam | 1.0 | .861/.646 | .00455 |
| trail_clay | 1.2 | .781/.566 | .00425 |
| river_gravel | .8 | .833/.570 | .00578 |
| coastal_sand | 1.2 | .910/.683 | .00229 |
| limestone_outcrop | 1.6 | .878/.656 | .00486 |
| mossy_stone | 1.1 | .922/.705 | .00480 |

Each surface has deterministic repeatable color, metric height-derived tangent normal and packed ORM (R AO, G roughness, B metalness=0). Wetness affects diffuse and roughness, not relief; does not simulate puddle geometry, runoff or water. Dry/wet texture variants are reference states, not a mandate to keep both resident on device. Base color sRGB; normal/ORM linear; GL normal +Y; no baked directional light. Cell-based gravel, ripple sand, soil clods/cracks and stone strata/moss are distinct patterns.

## Reproduce / acceptance
From repository root, with Node 20+:
```sh
node --test data/art-manifest/m35-world-pbr.test.mjs
node data/art-manifest/m35-world-export.mjs /tmp/tf-m35 256 42
```
Expected v2 output in a fresh directory: 30 unique PNG maps, manifest.json, swatches.gltf, swatches.bin (33 files). Wet and dry reference the same normal texture. glTF swatches include explicit tangent handedness -1 for the UV orientation. Import the glTF and adjacent textures together into an isolated Godot project. Inspect normal orientation under grazing light, verify sRGB/linear import and mip behavior; preserve repeat scale on actual terrain instead of using the swatch panel UV scale. Do not place generator in gameplay hot path. Do not change shared state or world geometry.

Executed on Node 22.16.0 using local copies verified against Git blob hashes: original suite 9/9, optimized export 9/9, revised surface suite 9/9. For v2 at 128 px, seed 42, both seam axes range .699–1.318 (limit 3); max normal length error .00578 (limit .014). Six distinct normals, 12 base colors, 12 ORM maps. CPU reference preview exposed artificial polygon tiling and exaggerated wet shine in v1; v2 uses periodic domain warp, sparse cracks, separate rounded gravel sizes, irregular strata, and reduced wet roughness adjustment. A wrap-neighbor ratio is a diagnostic rather than proof of visual seamlessness. Godot import, independent glTF validator and actual device evidence remain unverified.

## Revision 2 evidence
```sh
node data/art-manifest/m35-world-preview.mjs /tmp/m35-preview.ppm 256 42
```
CPU reference uses fixed light/exposure and GGX/Smith/Schlick approximation; rows flat mean, dry PBR, wet PBR; columns follow manifest order. Not a native or web game screenshot. Exported bytes (fresh directories, 256 px, seed 42): original 2,541,298; normal dedup only 1,832,063; revised artwork 2,003,888 (21.1% below original). Both states with unique shared normals: estimated uncompressed mip-chain memory 10 MiB at 256 px, instead of 12 MiB. Actual GPU sharing depends on importer.

## Device budget (proposed, not measured)
Start with 256²/512² per material; no 1024² by default. Six sets × 3 RGBA8 maps × 256² × 4/3 mip factor = ~6 MiB for one state before driver overhead; 512² ~24 MiB. Dual state with shared normals uses 5 rather than 6 maps per family, ~10 MiB at 256² or ~40 MiB at 512², assuming one resident copy per image. Actual texture compression, memory and frame time depend on platform and renderer. Verify Godot import formats and device reports on iPhone and MacBook M2 8 GB; use actual backend. Compare identical world seed, camera, sun/exposure, resolution and wetness. Keep original runtime textures as baseline until WORLD/LEAD accept the new look. No performance claim.

## Review and registry
Suggestions:
1. P0 ART/WORLD: after WD-4, compare dry and wet swatches in native Metal and matched web, then select only the materials that visibly improve the scene.
2. P1 ART: replace procedural reference patterns where macro repetition or uniformity is visible, using licensed/authored high-frequency sources with provenance and measured texel density.
3. P1 WORLD: test a single resident surface set plus roughness/darkening wetness modulation before loading both variants; evaluate blend seams and distant mip shimmer.
4. P1 ART/WORLD: use distinct near/mid/far scale, anti-tiling rotation or macro variation only if justified by visual/CPU/GPU measurements.
5. P0 LEAD: run node:test and glTF validator, route integration via approved hook; add accepted proposals to HANDOFF and regenerate suggestion board. No merge or acceptance inferred.

### Revision 2 follow-up suggestions
- P0 WORLD/ART: check imported normal-map direction and actual texture sharing in Godot; record native fixed-camera capture and memory rather than infer from export size.
- P1 ART: replace remaining repetitive procedural details with licensed scan-derived or hand-authored ground references; review at 1m, 5m and 15m in the Golden Scene. CPU swatches are a diagnosis, not final acceptance.
