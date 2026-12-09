# M3.5 — Portable world PBR: first environmental material tranche

## Scope and boundary
The latest numbered assignment calls M3.5 professional PBR. M3.4 already owns item/material recipes (iron, steel, leather, textiles, wood and stone); M3.6 owns equipment/armor. To avoid duplication, this tranche supplies **environmental ground surfaces**, not item textures, mesh/equipment, lighting changes, renderer or gameplay. No runtime hot files touched. No external assets used. These are procedural exemplars, not scanned photoreal assets or a finished scene.

| Surface | Repeat in meters | Mean roughness dry/wet (128 px, seed 42) | Max normal length error |
| --- | ---: | ---: | ---: |
| forest_loam | 1.0 | .861/.515 | .00437 |
| trail_clay | 1.2 | .781/.435 | .00394 |
| river_gravel | .8 | .829/.467 | .00597 |
| coastal_sand | 1.2 | .910/.553 | .00131 |
| limestone_outcrop | 1.6 | .878/.509 | .00517 |
| mossy_stone | 1.1 | .912/.549 | .00510 |

Each surface has deterministic repeatable color, metric height-derived tangent normal and packed ORM (R AO, G roughness, B metalness=0). Wetness affects diffuse and roughness, not relief; does not simulate puddle geometry, runoff or water. Dry/wet texture variants are reference states, not a mandate to keep both resident on device. Base color sRGB; normal/ORM linear; GL normal +Y; no baked directional light. Cell-based gravel, ripple sand, soil clods/cracks and stone strata/moss are distinct patterns.

## Reproduce / acceptance
From repository root, with Node 20+:
```sh
node --test data/art-manifest/m35-world-pbr.test.mjs
node data/art-manifest/m35-world-export.mjs /tmp/tf-m35 256 42
```
Expected output: 36 PNG maps, manifest.json, swatches.gltf, swatches.bin (39 files). Import the glTF and adjacent textures together into an isolated Godot project. Inspect normal orientation under grazing light, verify sRGB/linear import and mip behavior; preserve repeat scale on actual terrain instead of using the swatch panel UV scale. Do not place generator in gameplay hot path. Do not change shared state or world geometry.

Executed during authoring: six materials, 128px, dry/wet, repeated dry and alternate seed (24 bake invocations); deterministic repeat, alternate-seed color change, identical wet/dry normals, all nonmetal, decreasing roughness and color sums, normal length tolerance .014, horizontal seam/ordinary neighbor ratio .522–2.002 (limit 3). Node PNG/glTF exporter tests, vertical seam test, Godot import and actual device visual/FPS evidence are **not yet executed**. Numeric maps are not renders. A wrap-neighbor ratio is a diagnostic rather than proof of visual seamlessness.

## Device budget (proposed, not measured)
Start with 256²/512² per material; no 1024² by default. Six sets × 3 RGBA8 maps × 256² × 4/3 mip factor = ~6 MiB for one state before driver overhead; 512² ~24 MiB. Dual state doubles those upper estimates. Actual texture compression, memory and frame time depend on platform and renderer. Verify Godot import formats and device reports on iPhone and MacBook M2 8 GB; use actual backend. Compare identical world seed, camera, sun/exposure, resolution and wetness. Keep original runtime textures as baseline until WORLD/LEAD accept the new look. No performance claim.

## Review and registry
Suggestions:
1. P0 ART/WORLD: after WD-4, compare dry and wet swatches in native Metal and matched web, then select only the materials that visibly improve the scene.
2. P1 ART: replace procedural reference patterns where macro repetition or uniformity is visible, using licensed/authored high-frequency sources with provenance and measured texel density.
3. P1 WORLD: test a single resident surface set plus roughness/darkening wetness modulation before loading both variants; evaluate blend seams and distant mip shimmer.
4. P1 ART/WORLD: use distinct near/mid/far scale, anti-tiling rotation or macro variation only if justified by visual/CPU/GPU measurements.
5. P0 LEAD: run node:test and glTF validator, route integration via approved hook; add accepted proposals to HANDOFF and regenerate suggestion board. No merge or acceptance inferred.
