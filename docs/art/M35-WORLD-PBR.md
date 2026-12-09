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

## Revision 3 — metric anti-tiling and distance transitions
Implemented independent CPU reference sampler (not a Godot shader). Four smoothly weighted, independently rotated and offset samples per 4.3m cell, normals inverse-rotated into common axes before normalization; 3.7m/12m macro color variation; linear-light base-color mip averaging, normal vector averaging and squared-roughness averaging; continuous trilinear LOD based on texel footprint. Cross-material transitions preserve endpoints and blend linear color and squared roughness, not sRGB bytes. No extra source textures required. Sample cost increases: 4 rotated taps per surface (each trilinear), 8 in transition, so mobile runtime must benchmark or simplify. No performance claim.

Executed from fetched repository source in V8: all eight new regression cases passed after fixing exact coarsest-mip coordinate independence (first run 7/8). A lightweight assertion adapter ran the actual test bodies; Node's test runner and full repo CI were not run in this revision. Six 128px materials, seed 42, 400 sample locations per material per distance, 7200 distance samples total, 2400 repeat-offset comparisons, 1260 seam comparisons across both axes. Baseline mean linear-color difference after exactly one source repeat was <= 4.1e-16, multiscale .00543 to .03165. Maximum seam change 1.9931e-5 across a 2 micrometer separation, tolerance 1e-4. Maximum unit normal error 3.34e-16. These establish loss of exact tile repetition and local continuity, not absence of all visible patterns.

| Surface | mean absolute linear RGB delta after one tile (multiscale) |
|---|---:|
| forest_loam | .00543 |
| trail_clay | .01510 |
| river_gravel | .02332 |
| coastal_sand | .01794 |
| limestone_outcrop | .02178 |
| mossy_stone | .03165 |

Actual CPU comparison: [m35-distance-reference.png](../shots/m35-distance-reference.png) (576x288), 18 panels, 3 material pairs: loam/clay, gravel/sand, limestone/moss. Each pair has repeat on left and multiscale on right; both have identical 0.45m smooth transition and fixed lighting. Rows nominal 1/5/15m, equivalent orthographic patch widths at 60deg FOV. Not a perspective camera, Godot capture or GPU mip evidence. The panel size is 96px; automated distance metrics used a distinct 440px footprint. Reproduce:
```sh
node --test data/art-manifest/m35-world-sampling.test.mjs
node data/art-manifest/m35-world-distance-preview.mjs /tmp/m35-distance.ppm 96 42
```
No licensed scans added in this revision; original procedural assets only. Native shader/import, visual acceptance, independent glTF validation, real Apple GPU measurements, main integration remain open.

Suggestions:
1. P0 WORLD/ART: compare one-, two- and four-tap variants on Metal using the same 1/5/15m scene and measured frame time, choose lowest visually equivalent variant.
2. P1 ART: add scan-derived assets with explicit license/provenance after approval; benchmark alongside procedural materials with matched scale.
3. P1 WORLD: use material masks from authoritative terrain and wetness, not procedural preview borders; handle normal variance/mip specular aliasing in runtime.

## Revision 4 — authored ground inclusions, matched source-map comparison
Added deterministic metric-scale leaf litter with veins, twigs, fragments, rounded pebbles, shell ridges, limestone pits and moss clusters. Stamps wrap around tile boundaries, skip subpixel details, blend linear color and roughness and combine added height slopes with the previous tangent normals. Wet/dry share geometry, coverage and normal maps. Original procedural art, no scan/photo asset or external license claimed.

Actual CPU render at identical light and scale, seed 42, 256px per panel, top BEFORE / bottom AFTER:
- [forest soil / clay / gravel](../shots/m35-v4-detail-1.png)
- [sand / limestone / moss](../shots/m35-v4-detail-2.png)

| Material | Coverage of added details | Mean absolute base-color byte change |
|---|---:|---:|
| forest loam | 6.21% | 1.174 |
| trail clay | .97% | .093 |
| river gravel | 6.03% | 1.314 |
| coastal sand | .59% | .112 |
| limestone | 1.02% | .162 |
| mossy stone | 5.91% | .708 |

These are local additions, especially subtle for clay/sand/limestone, not a photorealism score. Actual images still reveal flatness, uniformity and stylized forms. V4 remains a candidate; no claim of native rendering, FPS or scan-based quality. Seven new regression test bodies executed from fetched source in V8 with lightweight assert adapter; 7/7 passed (determinism, wet/dry normals and coverage, opacity, nonmetal, darkening, unit normals, input guards and no source mutation). Node test runner and revised exporter execution pending. The optional exporter variant retains baseline default and same map count; use a fresh output dir to avoid overwrite.

```sh
node --test data/art-manifest/m35-world-details.test.mjs
node data/art-manifest/m35-world-detail-preview.mjs /tmp/m35-detail.ppm 256 42
node data/art-manifest/m35-world-export.mjs /tmp/m35-v4 256 42 detail
```

Suggestions:
1. P0 ART: assess larger licensed scan-derived surface samples with documented provenance; prioritize soil, clay and limestone where the local additions are not a sufficient visual leap.
2. P1 ART/WORLD: near-camera leaves and stones should optionally become sparse geometry with matching texture palette; bake-only details do not change silhouette.
3. P0 LEAD: execute both exporter variants, validate PNG/glTF, and retain prior baseline until native visual comparison passes.

## Revision 5 — CC0 scan import pilot, blocked on source bytes
Poly Haven asset license https://polyhaven.com/license verified 2026-12-08; individual source pages and physical widths recorded in m35-scan-candidates.json. Six candidates, not approved replacements. Coast Sand 01 is aerial at 15m (512px = ~34 texels/m, insufficient for close-up); Rock 01 is not proven limestone. Repository CREDITS.md already identifies older Poly Haven ground maps, but only aggregate provenance and diffuse/normal pairs; no verified exact per-file identity or source hash. Keep baseline and no duplicated runtime assets. API and CDN access failed (DNS resolution and download failure); zero new scan files imported. Do not fabricate source hashes or claim that official previews represent our game.

Offline converter requires Python 3.9+, Pillow and NumPy. Supply a reviewed local manifest of this shape (placeholders are deliberately invalid until filled):
```json
{
  "id": "forest_loam",
  "asset": "forest_floor",
  "sourceUrl": "https://polyhaven.com/a/forest_floor",
  "license": "CC0-1.0",
  "meters": 2.1,
  "normalConvention": "GL",
  "maps": {
    "baseColor": {"file": "diff.png", "sha256": "REPLACE_WITH_VERIFIED_SHA256"},
    "normal": {"file": "nor_gl.png", "sha256": "REPLACE_WITH_VERIFIED_SHA256"},
    "orm": {"file": "arm.png", "sha256": "REPLACE_WITH_VERIFIED_SHA256"}
  }
}
```
Hashes verify local content, not independently authenticate license/provider. Prefer lossless packed ARM (AO/Rough/Metal) and normal. Converter rejects unreviewed source URL shape, invalid license, bad dimensions/paths/hashes, metallic ground, invalid normals, and upsampling; averages linear color, normal vectors and squared roughness; exports sRGB-tagged color and untagged linear data maps with manifest. No auto-download or engine dependency.
```sh
python -m unittest discover -s data/art-manifest -p 'test_m35_scan_import.py' -v
node data/art-manifest/m35-world-export.mjs /tmp/m35-v4 512 42 detail
python data/art-manifest/m35_scan_import.py /tmp/scan-spec.json /tmp/source-maps /tmp/scan-out --size 512
python data/art-manifest/m35_scan_compare.py /tmp/m35-v4 /tmp/scan-out /tmp/m35-scan-compare.png
```
Executed seven unittest cases on synthetic 512px source maps in Python (Pillow 12.3.0, numpy 2.3.5), all passed, ~0.45s; local importer and test Git blob hashes matched repo. Comparison script is authored but not executed; real candidate render and native comparison blocked. It uses fixed physical patch widths 1/5/15m, identical lighting/exposure, bilinear sampling plus 16 subpixel samples. Not a native camera/GPU mip benchmark. No wet variant manufactured from a pre-wet source.

Suggestions:
1. P0 ART: retrieve official diffuse/normal GL/ARM maps from an environment with CDN access and verify hashes and author/width; compare forest first, no blind bulk download.
2. P0 WORLD/ART: avoid using 15m aerial sand as a close-detail texture; use it only as macro layer if visual tests pass.
3. P1 LEAD: record exact identities, map hashes and physical scales of existing ground textures to avoid duplicate memory and assets.

## Revision 6 — unblock with existing credited ground maps
External CDN is not needed for this pilot. GitHub connector retrieved all six original JPEG blobs from `client/public/assets/ground/` at the branch revision, then decoded them in memory using jpeg-js v0.4.4 decoder (upstream Git blob 1982481806e5fe29bd38cb008297f35731ade20b; used only as offline evaluation tool, not vendored or added to runtime dependencies). All six maps decoded as 1024x1024 RGB. CREDITS.md identifies the ground group as Poly Haven CC0; exact individual upstream ID, physical scale and normal convention remain unverified. These are reused repository images, not newly acquired scans.

| Pair | Git blob SHA diffuse | Git blob SHA normal | Invalid normal samples replaced |
|---|---|---|---:|
| dirt | 088eecae70231b40bcaa218484a42428c8868497 | 075954f6318c8024d3498ff6ebe145da38dc237a | .0495% |
| rock | 21f7d1fab43f5c0930caf09a7b4d373d3645d0cc | e5bade4de50dc9f664254c810352092ec91b0ae1 | .00582% |
| sand | e43d84e6a24edb3a4d1d7539814a622f195db0af | bca049a5f459250defa4ccef7392d294d055f5f4 | .0677% |

The provisional adapter averages diffuse in linear light and normalized normal vectors, supports both GL/DX hypotheses, counts invalid normal pixels (flat fallback), explicitly supplies AO=1, authored roughness .78/.88/.91, metalness=0. It does NOT recover original roughness/AO from photos or claim a scanned full PBR set. No new runtime textures or hot files. Four new test bodies executed from fetched source in V8 via lightweight assert adapter: 4/4 passed (linear-light filtering, normal handedness/length, invalid argument guards and fallback). Native Node runner and full CI not run here.

Actual CPU before/after comparison: [m35-v6-existing-ground.png](../shots/m35-v6-existing-ground.png), 768x768, 256px per tile. Columns dirt/clay, rock/limestone candidate, sand. Row 1 V4 procedural, row 2 existing map under GL hypothesis, row 3 existing map under DX hypothesis. Same light, exposure and normalized UV patch; physical source tile sizes not verified, so this is NOT a matched-meter comparison. Roughness is authored and not necessarily equal to baseline. Images show markedly richer source detail, but existing rock is brown and not confirmed limestone; sand may be compacted/coarse rather than suitable coastal sand. Do not silently replace existing palette or approve any asset solely on this board.

Reproduce with a local copy of upstream jpeg-js v0.4.4 decoder (review license; use a .cjs filename for CommonJS):
```sh
node --test data/art-manifest/m35-legacy-ground.test.mjs
node data/art-manifest/m35-legacy-ground-preview.mjs client/public/assets/ground /path/to/decoder.cjs /tmp/m35-existing.ppm
```

Suggestions:
1. P0 ART/WORLD: verify exact per-file scale and normal convention against source and current terrain renderer; compare same-meter crops under Golden Scene light.
2. P1 ART: reuse existing dirt/rock/sand as separate candidates, select regional palette by art direction rather than assuming rock is limestone; procure verified ORM when available.
3. P0 LEAD: review connector-acquired preview and integration contract; do not wait on external CDN for independent shader or terrain tasks. Record accepted suggestions in HANDOFF; no automatic integration claimed.

## Revision 7 — independent specular filtering pilot
V6 source texture reuse stays unchanged. New opt-in CPU sampling modes `repeat-aa` and `multiscale-aa` preserve the existing default modes and base color/AO/normal outputs. They estimate unresolved normal variation from the pre-normalization mean length, ignore .008 length deficit for RGB8 quantization, and add bounded variance to GGX alpha squared (perceptual roughness^4), at strength .5. No extra map reads or resident textures in the reference implementation. This is a heuristic, not a physical derivation or a measured GPU performance improvement; legacy mip data and multi-material blend endpoints need separate review. Test candidate only, not enabled in runtime.

Executed source with V8 assertion adapter: new suite 7/7 cases, 76,706 assertions including 7,200 dry/wet procedural samples across six materials, two sampling modes and three distances (64px source, seed 42). Separate old-vs-new check: 2,000 synthetic samples, 8,000 assertions; original modes JSON-identical, candidate color/AO unchanged, unit normals, roughness never decreased. Node runner and Godot/Metal not run. Synthetic alternating normals at roughness .25 show a mean increase of ~.309 for broad footprints, intentionally an extreme stress case. Real procedural change is much smaller:

| Surface | Mean dry delta at 15m | Mean wet delta at 15m | Max wet delta |
|---|---:|---:|---:|
| forest loam | 0 | 0 | 0 |
| trail clay | 0 | 0 | 0 |
| river gravel | .0023 | .0070 | .0122 |
| coastal sand | 0 | 0 | 0 |
| limestone | 0 (rounded) | 0 (rounded) | .0014 |
| moss | 0 (rounded) | 0 (rounded) | .0013 |

These are roughness deltas, not temporal shimmer or visual quality metrics. No V7 visual capture; prior V6 PNG remains valid evidence of reused-source detail only. V7 must not be called an artistic leap; it is a technical candidate for later temporal A/B. No fresh CC0 assets imported, exact existing map scale/convention unresolved.

```sh
node --test data/art-manifest/m35-normal-filter.test.mjs
node --test data/art-manifest/m35-world-sampling.test.mjs
```

### V7 suggestions intake (LEAD / WORLD / ART)
- P0 ART: measure real source normal variance and compare same-meter crops once source physical width/convention is verified; use original V6 JPEG pairs while external acquisition is unavailable.
- P1 WORLD/ART: compare off / strength .25 / .5 with fixed exposure and moving camera (wet gravel, grazing light); record temporal highlight variance, frame time, memory, and near detail retention on Apple devices. Do not enable on the strength of synthetic tests.
- P1 WORLD: benchmark one/two/four tap sampling separately from normal variance; preserve approved art and don't duplicate M3.7 lighting changes.
- P0 LEAD: keep V7 experimental, append these proposals to central HANDOFF and regenerate board only through coordinated ownership. Continue independent material work; do not wait on external CDN. No merge or deployment requested.

## Revision 8 — natural metric material borders
Independent offline transition candidate. Three profiles (woodland, shoreline, rock/moss) use 0.55/0.38/0.26 m nominal blend widths and 0.38/0.22/0.18 m maximum perturbation, respectively. World-coordinate two-scale continuous noise breaks straight edges; footprint-dependent attenuation removes subpixel noise and widens the reference ramp. Authoritative signed distance remains an input: no change to terrain, collision, biome assignment, water level, or gameplay. Raw weight is passed to the existing smooth blend exactly once. Existing sampling and runtime untouched; the shoreline profile represents gravel/sand material borders, not actual water interaction.

Executed exact transition test bodies in V8 with assertion adapter: 4/4 tests, 135,907 assertions, 3,000 coordinate/footprint combinations, 63,000 distance evaluations plus determinism repeats, endpoint bounds, monotonicity at fixed world position, continuity, different seed, far-noise attenuation and input guards. Node runner/CI not run. Actual CPU output from repository source: [m35-v8-transition.png](../shots/m35-v8-transition.png), 576x192, 12 panels. Each adjacent pair plain ramp (left) and natural (right); pairs woodland/clay, gravel/sand, limestone/moss; top row 2m patch, bottom row 6m patch. Identical V4 source maps, multiscale samples, fixed light and exposure. Straight authoritative edge chosen to isolate effect; not a terrain screenshot or proof of production improvement. No new scanned maps.

| Profile | nominal width | max offset | Pixels with >.05 weight change, 2m / 6m |
|---|---:|---:|---:|
| woodland | .55m | .38m | 19.11% / 8.79% |
| shoreline | .38m | .22m | 13.12% / 6.46% |
| rock/moss | .26m | .18m | 11.50% / 4.75% |

Weight change is a mask metric, not a quality or frame-rate score. The render uses a synthetic straight SDF; no evidence of arbitrary curved SDFs, 3-way intersections, chunk-origin integration or native texture filtering yet. PNG generated from CPU RGB with lossless uncompressed DEFLATE; external PNG decoder not run.

```sh
node --test data/art-manifest/m35-world-transition.test.mjs
node data/art-manifest/m35-world-transition-preview.mjs /tmp/m35-transition.ppm 96 42
```

### V8 suggestions intake
- P0 WORLD: expose authoritative metric boundary distance with stable global coordinates; confirm chunk seams and region ownership, including shore collision and terrain deformation.
- P1 ART: add separately reviewed material-specific three-way junctions and sparse geometric inclusions; avoid painting a noisy border over established biome palette.
- P1 WORLD/ART: assess near/far transition temporal stability with fixed camera paths, comparing one/two/four-tap sampling; measure Metal cost rather than assume it.
- P0 LEAD: reconcile main/branch mergeability, route these recommendations into HANDOFF and regenerate board. Do not merge or deploy without WD-4, native capture and coordinated review.

## Revision 9 — regional ground palette pilot
Five independent Florida-inspired study profiles (hammock, pine flatwoods, wetland margin, limestone ridge, coastal dune) reuse the six V4 procedural material families at their existing metric repeats. Two continuous world-space fields (4.8m/1.25m) vary relative material weights; artist-controlled moisture/exposure adjust the weights and a trail signal can shift up to 88% of the remaining blend toward clay. This is a palette experiment, not ecological simulation, actual water, authoritative biome assignment, terrain changes or scanned Florida soils. Default-branch connector code searches for biome/wetland/WD-4 returned no matches; therefore no production biome IDs or signal sources were assumed. No runtime files touched.

Executed exact new test bodies with V8 assertion adapter: 7/7 cases, 75,626 assertions; 10,800 profile/coordinate/signal combinations plus pairwise distinctness, normalized nonnegative weights, deterministic output, local continuity, moisture response, trail override and exact one-hot material endpoints. Node runner and CI not executed.

Actual CPU comparison: [m35-v9-regional.png](../shots/m35-v9-regional.png), 640x256, 10 panels, 5m patches, 128px/panel. Top row is a synthetic uniform six-material blend repeated for comparison, NOT prior production visuals; bottom row shows the five neutral-signal palettes in the above order. Fixed light, same V4 maps and multiscale sampling, no weather or geometry changes. PNG encoded from CPU RGB, no independent decoder run.

| Profile | Main weight(s) on board | Mean absolute linear RGB change vs uniform |
|---|---|---:|
| Hammock | loam 68.9%, moss 13.6% | .0829 |
| Pine flatwoods | clay 30.7%, loam 28.9%, sand 28.2% | .0177 |
| Wetland margin | loam 62.6%, moss 19.0% | .0809 |
| Limestone ridge | limestone 63.3% | .0381 |
| Coastal dune | sand 79.0% | .1125 |

Hammock and wetland are still similar in palette; flatwoods shift only modestly against the uniform study baseline. These are weight/color diagnostics, not visual quality or geographic correctness scores. Ground wetness here changes material weights, not shader water response; board uses neutral signals and dry maps to isolate palette. Full six-way blend is expensive (up to 24 rotated surface samples before trilinear cost) and deliberately not a mobile runtime proposal. No new texture assets, no native performance claims.

```sh
node --test data/art-manifest/m35-regional-ground.test.mjs
node data/art-manifest/m35-regional-preview.mjs /tmp/m35-regional.ppm 128 42
```

### V9 suggestions intake
- P0 ART/WORLD: establish canonical region IDs and moisture/exposure inputs with WORLD; map these study profiles only after review; verify ecological visual references and actual source-map physical scale.
- P1 ART: separate hammock/wetland via leaf-litter, roots, exposed saturated soil and region-specific geometry, not arbitrary stronger tint; improve flatwoods sand/needle detail.
- P1 WORLD/ART: investigate sparse continuous two/three-material masks or offline splat baking with matched visual error and measured device cost. Avoid abrupt top-k selection; no six-way shader by default.
- P0 LEAD: append accepted proposals into HANDOFF and regenerate registry; keep V9 study-only until native Golden Scene, WD-4, device acceptance and coordinated review. Independent art work continues without external CDN.

## Revision 10 — metric ground detail geometry pilot
Five authored, deterministic low-poly meshes (stone, root, twig, leaf, needle cluster), two mesh LODs, per-vertex linear color, explicit double-sided flags for leaf/needle. Meter-scale, +Y up. Stable 0.45m world cells with one candidate per cell; five V9 profiles control kind distribution. Three nested density tiers (1/.55/.22 of requested density); surviving instance IDs, transforms and mesh seeds remain stable. Rectangular half-open query partition avoids duplicate boundary instances. These are offline prototypes: no collision, terrain height fitting, contact shadows, material texture UVs, native instance renderer, glTF export, exclusion masks or gameplay changes. Root geometry may extend below the local reference plane intentionally; actual burial and slope alignment require authoritative terrain sampling. LOD mesh changes/density switches may pop, not proven seamless.

WORLD PR #873 has a data-only 500m Golden Scene contract; V10 does not alter its canonical checkpoints or assume production biome IDs. Integration remains WORLD/LEAD-owned.

Executed 11/11 exact test bodies with V8 assertion adapter: 8,712 assertions including 160 generated meshes (5 kinds x 16 seeds x 2 mesh LODs), finite/index/range checks, nondegenerate triangles, closed-mesh consistent edge pairing, deterministic mesh/scatter, partition and nested LOD. Node runner and independent mesh validator not executed. Actual depth-tested CPU render [m35-v10-geometry.png](../shots/m35-v10-geometry.png), 800x320, 10 panels. Top row without geometry; bottom with geometry; five V9 profiles in order, 2.4m patches, 160px/panel, fixed light and camera. Underlying maps are V2 procedural (not the V9 V4 enriched maps) in BOTH rows to isolate physical geometry. No cast shadows or native GPU renderer. Pixel coverage only 1.34–4.30%, so sparse geometry is a starting point, not a finished photorealistic result. PNG generated from CPU RGB, no independent decoder run.

| Profile | Instances / triangles, 2.4m patch | Visible coverage |
|---|---:|---:|
| Hammock | 24 / 818 | 2.63% |
| Pine flatwoods | 24 / 446 | 1.34% |
| Wetland margin | 24 / 1153 | 4.30% |
| Limestone ridge | 24 / 833 | 3.30% |
| Coastal dune | 24 / 1009 | 2.73% |

100m² study, seed 42, density .8, full mesh / mid / far tiers (399 / 218 / 77 instances per profile):
| Profile | Near triangles | Mid triangles | Far triangles |
|---|---:|---:|---:|
| Hammock | 14975 | 3561 | 1194 |
| Pine flatwoods | 9460 | 2343 | 713 |
| Wetland margin | 22300 | 4864 | 1697 |
| Limestone ridge | 15452 | 4872 | 1817 |
| Coastal dune | 16012 | 4760 | 1721 |

Counts are submitted source triangles for a single patch, not visible triangles, GPU frame time or a mobile budget. Far tier uses reduced mesh + lower density, no billboards. Do not instantiate the entire 500m window at near density. All independent commits remain on M3.5 draft branch.

```sh
node --test data/art-manifest/m35-ground-detail-mesh.test.mjs
node data/art-manifest/m35-ground-detail-preview.mjs /tmp/m35-geometry.ppm 160 42
```

### V10 suggestions intake
- P0 ART: improve sparse coverage, wetland root clusters, needle litter, region-specific shell fragments, shape variety, vertex normals/UVs, contact shadow evidence; use paired V4/V6 material look without double-counted detail. Export validated instancing-ready glTF asset prototypes.
- P0 WORLD: fit to authoritative height/slope and exclusion masks, reject placement across trails/water/buildings; preserve IDs at chunk seams and design LOD hysteresis/crossfade, no unreviewed collision hooks.
- P1 WORLD/ART: cap per-view instance/triangle counts, batch by mesh/material, evaluate visibility ranges and GPU costs on iPhone and M2; 100m² counts show wetland near tier is particularly expensive.
- P0 LEAD: coordinate with #873 and M3.8 native capture, intake recommendations into HANDOFF and regenerate registry. No automatic merge, deploy, native approval or closure of M3.5. External source CDN is not a dependency for these independent improvements.

## Revision 10.2 — clustered geometry and portable glTF
Five metric cluster prototypes (root fan, leaf litter, pine litter, stone group, driftwood) compose V10 meshes with deterministic offsets, scale and yaw. Two mesh LODs preserve a nested prefix of component types. These are composed intersecting meshes, not continuous branching root anatomy; there is no terrain fitting, contact shadow, UV/texture authoring, scatter integration or runtime change. Cluster materials are double-sided because they mix open and closed components. The standalone source mesh audit confirms positive signed volume for closed stone/root/twig; it does not prove self-intersection absence or perfect normals.

Actual self-contained [m35-ground-clusters.gltf](../../data/art-manifest/m35-ground-clusters.gltf) contains 20 named meshes/nodes (10 kinds × 2 mesh LODs), 1,014 vertices and 1,598 triangles across ALL displayed variants, 46,100 binary bytes embedded as a data URI. POSITION float32 with min/max, area-weighted NORMAL float32, linear COLOR_0 float32, uint16 indices, two dielectric materials. Nodes arranged as a study grid, not a world scene; no native instancing extension or automatic LOD switching. The low and high variants coexist in the study, not an instruction to render both in production.

| Cluster | Near triangles | Reduced triangles |
|---|---:|---:|
| Root fan | 336 | 64 |
| Leaf litter | 184 | 24 |
| Pine litter | 109 | 9 |
| Stone group | 144 | 48 |
| Driftwood | 288 | 64 |

Executed 7/7 test bodies with V8 assertion adapter, 39,570 assertions: 192 closed mesh signed-volume checks, 320 generated cluster meshes across 5 types/32 seeds/2 LODs, deterministic and nested parts, finite vertices and unit normals, actual decoded glTF binary length, buffer alignment, position bounds, color range and index range. Node runner, Khronos validator and actual Godot import not run. No new V10.2 raster capture; V10 board remains prior evidence only. No external assets used.

```sh
node --test data/art-manifest/m35-ground-cluster.test.mjs
node --input-type=module -e 'import {buildGroundClusterGltf} from "./data/art-manifest/m35-ground-cluster-gltf.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-ground-clusters.gltf",JSON.stringify(buildGroundClusterGltf().doc,null,2)+"\\n")'
```

### V10.2 suggestions intake
- P0 ART: compare imported meshes at grazing angles, author branching root silhouettes and richer litter rather than just intersecting parts; add UVs, physically reviewed material palettes and contact shadows. Check normals of open leaves and fine needles with back-face lighting.
- P0 WORLD/ART: map cluster density and placement to authoritative height, trail and wetland exclusions, using a measured near/mid/far budget; avoid submitting a cluster on top of every prior single-object cell.
- P0 LEAD: run Khronos validation and native import in isolated scene; coordinate actual Golden Scene captures with M3.8 and WD-4, intake proposals into HANDOFF. No automatic merge or closure.

## Revision 10.3 — refined roots, curled leaves and planar shadows
Independent authored geometry candidates for two priority families. Root fan uses tapered, bent, irregular cross-section tubes with five branches at near LOD and three at reduced LOD; junctions overlap rather than forming a single fused manifold. Leaf litter uses nine individually curled leaves at near LOD, four at reduced LOD, variable dimensions, edge waviness and vertex-color midrib detail. Both emit UV coordinates; root longitudinal coordinates repeat in metric increments, leaf coordinates cover 0..1. UVs are not a completed texture bake or a new glTF export. Existing V10.2 assets and runtime are unchanged. Root UV seam duplicates vertices; seam normal welding and cap UV separation require review before textured export.

Initial orientation test found all new leaf triangles faced downward; corrected winding in b65536b. Re-run of exact new test bodies using a V8 assertion adapter: 2/2 tests, 54,464 assertions over 128 generated mesh variants (2 types x 32 seeds x 2 LODs), index/UV/color counts, finite values, nondegeneracy, positive root signed volume and upward leaf faces. Signed volume is not a manifold/self-intersection proof; Node runner and independent mesh validation not run.

Actual CPU comparison: [m35-v103-refined.png](../shots/m35-v103-refined.png), 576x384, six panels. Rows root fan (1.05m patch), leaf litter (.48m patch); columns V10.2, V10.3 geometry only, V10.3 same geometry with planar projected soft ground shadows. Same camera, V2 forest loam, light and exposure within each row. Shadow mask projects elevated triangles onto flat ground along the fixed light vector, then box-filters it; no terrain deformation, object self-shadow, dynamic light, ambient-occlusion proof or native renderer. PNG generated from CPU RGB, independent decoder not run.

| Family | V10.2 near triangles | V10.3 near / reduced triangles | Geometry coverage old / new | Additional shadowed ground pixels |
|---|---:|---:|---:|---:|
| Root fan | 336 | 900 / 150 | 6.08% / 6.07% | 5.00% |
| Leaf litter | 184 | 576 / 48 | 8.89% / 11.53% | 9.43% |

The geometry cost increased, particularly near LOD; the reduced tiers save 83.3% and 91.7% relative to their respective V10.3 near meshes. Coverage and shadows are diagnostics of these small patches, not a photorealism score or measured performance. Root coverage is unchanged despite added shape complexity. No external server or source assets needed; no Godot/Metal testing, texture bake or gameplay integration.

```sh
node --test data/art-manifest/m35-refined-ground.test.mjs
node data/art-manifest/m35-refined-ground-preview.mjs /tmp/m35-refined.ppm 192 42
```

### V10.3 suggestions intake
- P0 ART: weld shading normals across duplicated root UV seam, improve caps/junctions and texture bark/leaf detail before exporting refined assets. Confirm that projected shadow approximation is visually useful against real native lighting.
- P0 WORLD/ART: preserve V10.2 low-cost variants, cap refined meshes to close camera ranges, use stable IDs and exclusion/height masks; do not multiply density and triangle counts indiscriminately.
- P0 LEAD: coordinate native import and matched capture with WORLD and M3.8, intake these proposals into HANDOFF. Continue V10.4 terrain-fit/placement tests independently; no merge/deployment requested.

## Revision 10.4 — terrain fitting and balanced placement budgets
Independent placement adapter for V10/V10.2/V10.3 mesh candidates. WORLD supplies height, blocked flag, water depth and conservative clearance from forbidden regions. Estimate local slope from central differences, construct a right-handed tangent basis, rotate and scale the exact candidate mesh, reject forbidden footprint/vertex samples and excessive slope/curvature, fit the lowest relative vertex to terrain with 6mm burial. This is sampled vertex support, not continuous triangle collision or a proof against floating parts/penetration on arbitrary terrain. The provider must supply reliable clearance and terrain at the required resolution. Defaults (3/9/16m view ranges, 32deg slope, 55mm maximum tangent-plane departure, 12,000 triangles, 500 instances) are experimental parameters, not hardware-derived limits. No runtime, collision, water, terrain or canonical WORLD files changed.

Initial nearest-first budget study exposed starvation of middle/far tiers: 23 accepted instances, 11,999 triangles, only one far instance. Corrected by reserving 45/35/20% triangle shares and attempting cheaper variants when a candidate exceeds its tier budget. Unused shares are not borrowed; geometry selection and distance sorting may change discontinuously as camera moves. The global instance cap can still starve farther tiers when saturated, and budget rejections can precede terrain validation. These are known follow-up issues, not solved streaming/hysteresis. Reuse sampled vertex heights for curvature checks.

Executed exact test bodies with V8 assertion adapter: final suite 5/5, 145 assertions, including planar slope contact across all five families and three tiers, right-handed orthonormal transforms, synthetic blocked/water/clearance/slope/curvature cases, duplicate guards, order-independent selection and tier reservation/fallback. Node runner/CI not executed.

Actual synthetic 20m x 20m wetland study, seed 42, camera [0,4.5], 1,577 raw candidates. Same terrain and budget before/after balancing:
| | Nearest-first | Balanced |
|---|---:|---:|
| Accepted | 23 | 174 |
| Submitted triangles | 11999 | 11166 |
| Near instances / tris | 19 / 11954 | 14 / 5397 |
| Mid instances / tris | 3 / 42 | 87 / 4200 |
| Far instances / tris | 1 / 3 | 73 / 1569 |

Unbounded control: 438 accepted, 36,888 triangles (same distance limits); balanced retains 174 instances at 69.7% fewer triangles than unbounded. Independently reconstructed all 6,904 selected mesh vertices in the balanced study; zero sampled exclusion violations; maximum deviation from the prescribed minimum contact clearance 4.50e-16 m (floating-point numerical residual, not terrain accuracy). No slope/relief rejections on this specific map; those branches are covered by separate synthetic tests. Rejection counts are order-dependent, not a census of all invalid candidates.

Actual CPU top-view diagnostic images: [nearest-first](../shots/m35-v104-terrain-fit.png) and [balanced](../shots/m35-v104-terrain-fit-balanced.png), 512x256 each. Left raw candidate dots; right accepted placement centers colored by tier; blue water, tan blocked ground, green permitted ground, red camera. These are placement diagnostics, not 3D renders or actual Golden Scene terrain. PNG independent decoder not run. No native FPS/memory evidence.

```sh
node --test data/art-manifest/m35-terrain-fit.test.mjs
node --input-type=module -e 'import {runTerrainStudy} from "./data/art-manifest/m35-terrain-fit-study.mjs"; const s=runTerrainStudy(); console.log(s.fit.triangles,s.tiers,s.fit.rejected)'
```

### V10.4 suggestions intake
- P0 WORLD: expose authoritative height/clearance provider from Golden Scene #873; ensure continuous conservative masks for buildings, trails and water; test actual irregular terrain, not just sampled vertices.
- P1 WORLD/ART: reserve instance counts per tier as well, add camera-distance hysteresis and budget stability, profile sample/mesh caching and avoid evaluating dense scatter in every frame. Compare device costs, not just submitted triangle count.
- P0 ART: complete V10.5 texture and normal-seam work, keep inexpensive fallback variants; compare matched native captures with M3.8.
- P0 LEAD: intake recommendations into HANDOFF; coordinate WD-4 and actual device acceptance. No automatic merge or deployment; independent work remains unblocked by external CDN.

## Revision 10.5 — welded root UV seam normals and portable UV-ready study

Implemented in an isolated adapter over V10.3 (source blob c211c48f1582078d79822689fa89eb480f395652); no change to prior geometry generators, terrain fit or runtime. Area-weighted normal sums at duplicated root side seam vertices are combined before normalization; distinct U=0/U=1 coordinates and metric longitudinal repeat remain intact. Cap ring vertices are separated from side shading, with radial UVs and a separate endgrain material primitive. Root branch junctions still overlap; no fused manifold or tangent-space normal texture is provided. Root/leaf color and roughness remain placeholder vertex colors/material factors, not new photo textures. The topology adapter explicitly checks V10.3 layout; if that generator changes, review adapter indexing.

Seed 42 reference, measured angular discontinuity of duplicated side normals before/after:
| LOD | Seam pairs | Mean before | Max before | Max after | Vertices before/after | Triangles |
|---|---:|---:|---:|---:|---:|---:|
| Near | 50 | 38.0507° | 69.9707° | 0° | 510 / 600 | 900 |
| Reduced | 15 | 73.6915° | 85.1023° | 0° | 96 / 126 | 150 |

The corrected shading normal is identical at each pair; this does not establish tangent continuity or native rendered appearance. Four exported variants in [m35-refined-surfaces.gltf](../../data/art-manifest/m35-refined-surfaces.gltf): 1,148 vertices, 1,674 triangles, 60,556 embedded binary bytes, six primitives and three placeholder dielectric materials. POSITION, NORMAL, COLOR_0, TEXCOORD_0, uint16 indices; separate cap material and double-sided leaves. All original triangle counts preserved. The study lays both LODs out for inspection; no runtime selection implied.

Executed actual test bodies from fetched and authored source in V8 with a lightweight Node assertion/Buffer adapter: 2/2 surface cases (51,936 assertions, 128 mesh variants), 1/1 glTF case (202 assertions, two seeds, decoded accessor round trips). Node test runner, independent Khronos validation, tangent generation, native Godot import, screenshots and Apple GPU performance remain unverified.

```sh
node --test data/art-manifest/m35-refined-surface.test.mjs data/art-manifest/m35-refined-surface-gltf.test.mjs
node --input-type=module -e 'import {buildRefinedSurfaceGltf} from "./data/art-manifest/m35-refined-surface-gltf.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-refined-surfaces.gltf",JSON.stringify(buildRefinedSurfaceGltf().doc,null,2)+"\n")'
```

### V10.5 suggestions intake (ART / WORLD / LEAD)
- P0 ART: author or acquire verified bark/endgrain/leaf texture maps, with sRGB albedo, linear ORM and correct GL normal convention; derive tangents from corrected normals and UVs, audit mirrored/degenerate UVs and inspect grazing light. Compare against untextured V10.5 and V10.2 fallback before adoption.
- P0 WORLD/ART: integrate only approved refined near variants using V10.4 terrain masks and measured placement budget; preserve inexpensive variants and reserve per-tier instance capacity. No new runtime hooks in this tranche.
- P0 LEAD: reconcile branch divergence, validate glTF externally and capture actual Godot/Metal Golden Scene on iPhone and M2; transfer approved proposals into shared HANDOFF without overwriting concurrent updates.
- P1 ART: improve branch junctions and leaf vein texture detail; compare actual shading and geometry cost, not just numeric seam improvement. Independent work does not depend on the external CDN.

Commits: 034f72bd (surface preparation), 944ca1db (surface regression), fb390378 (glTF exporter), 9d954273 (glTF tests), a602a54d (portable asset). No merge or deployment requested.

## Revision 10.5b — original textured bark, endgrain and dry leaves
Continues existing V10.5 seam-welded UV-ready export without duplicating or replacing it. Three original procedural dielectric PBR materials, each with 128x128 RGBA8 base color (sRGB-tagged), tangent-space normal (linear, GL convention), and ORM (linear, R AO/G roughness/B metallic zero). Bark repeats in U/V; endgrain and leaf use clamp. Bark uses longitudinal irregular ridges and cracks, endgrain radial growth patterns, leaf midrib/lateral microstructure, color variation and roughness. These are stylized authored procedural candidates, not scanned textures or a claim of photorealistic fidelity. Stone/twig/needle textures remain outside this tranche.

Added area-weighted UV derivative tangent frames, orthogonalized to prepared normals, with side seam accumulation and tangent handedness. Not a MikkTSpace equivalence claim. Tests found zero degenerate UV triangles or tangent fallbacks for tested meshes. Four portable mesh variants, 1,148 vertices and 1,674 triangles (unchanged geometry), 65,148 embedded geometry bytes; nine external PNGs totaling 591,672 bytes (stored DEFLATE, uncompressed payload; optimize delivery separately). glTF and maps are in [m35-textured-detail](../../data/art-manifest/m35-textured-detail/). Base color textures replace old dark vertex colors to avoid multiplying two dark albedos; leaf individual vertex hue variation therefore is not retained in this study. Samplers request mip filtering; actual importer/texture residency unverified.

Executed 5/5 exact test bodies in V8 with lightweight assertion adapter and a stored-DEFLATE decoder adapter: 375,500 assertions; 12 generated material maps sets (3 materials x 2 seeds x 2 sizes), byte-level PNG scanline round trips and Adler validation, normal length quantization bounds, map role tags, 64 tangent mesh variants, tangent orthogonality/unit length/handedness/seam equality, glTF image/material links. Native Node runner/zlib, independent PNG validator, Khronos validator and Godot importer not executed.

Actual matched CPU raster: [m35-v105b-textured.png](../shots/m35-v105b-textured.png), 576x384, rows root fan and leaf litter; columns V10.5 vertex colors, textured base color only, textured base color + tangent normal and ORM. Same UV-ready geometry, top view, fixed light, same BRDF, neutral background; no shadows, mip filtering, or native GPU evidence. Root 2,239 covered pixels, mean absolute linear shading delta .02075 full PBR vs albedo only; leaf 4,249 pixels, delta .00442. These are shading differences, not improvement scores; leaf microrelief remains subtle and cap appearance is not isolated in this top view.

```sh
node --test data/art-manifest/m35-textured-detail.test.mjs
node --input-type=module -e 'import {buildTexturedDetailGltf} from "./data/art-manifest/m35-textured-detail-gltf.mjs"; import {mkdirSync,writeFileSync} from "node:fs"; const root="/tmp/m35-textured-detail"; mkdirSync(root,{recursive:true}); const g=buildTexturedDetailGltf(); for(const [name,data] of Object.entries(g.files))writeFileSync(root+"/"+name,data);writeFileSync(root+"/m35-textured-detail.gltf",JSON.stringify(g.doc,null,2));'
node --input-type=module -e 'import {renderTexturedDetailBoard} from "./data/art-manifest/m35-textured-detail-preview.mjs";import {detailPng} from "./data/art-manifest/m35-textured-detail-gltf.mjs";import {writeFileSync} from "node:fs";const b=renderTexturedDetailBoard();writeFileSync("/tmp/m35-textured.png",detailPng(b.width,b.height,b.rgb,true));'
```

### V10.5b suggestions intake
- P0 ART: inspect actual Godot grazing-light normal orientation, tangent handedness and cap appearance; improve bark natural irregularity, dry-leaf vein realism and retained per-instance color variation. Add stone/twig/needle textures without duplicating existing surface assets.
- P1 ART/WORLD: compare compressed texture payloads/mip memory and mobile sampling cost; retain untextured V10.5 as baseline and cheap distant fallback. No hardware savings claimed.
- P0 WORLD: continue V10.6 stable LOD selection and instance tier caps; connect authoritative terrain provider only with WORLD ownership.
- P0 LEAD: run native Node tests, Khronos validation and matched Golden Scene captures with M3.8; intake proposals into HANDOFF and coordinate WD-4. No runtime edits, merge or deployment requested.

## Revision 10.6 — authored root bark, endgrain and leaf PBR candidates

Original deterministic procedural albedo, tangent-space normal (+Y in UV basis), and packed ORM (AO/roughness/metallic=0) for three material families. Bark is periodic in U and V, with longitudinal grain, fissures and sparse lichen; endgrain and leaf use clamp samplers and authored growth rings/splits or vein/mottling fields. No external source bytes or photogrammetry. Resolution 32–1024, baker default 256. RGB8 data maps are linear; only albedo PNG receives sRGB tag. Normal strength is authored in UV units, not a measured physical displacement; texel density differs with root diameter and leaf size.

At 256px seed 42: bark red range 100–148, mean roughness .83915, max decoded normal length error .005042; endgrain 89–164, .89560, .004609; leaf 114–178, .85185, .004053. These are diagnostics, not a photorealism rating. Periodic field checked at 100 positions across both axes; no claim of mip stability or calibrated scanned appearance.

V10.6 area-weighted tangent reference projects accumulated UV derivatives onto normal plane, preserves mirrored handedness, combines root seam pairs before normalization and rejects degenerate triangles or mixed vertex UV signs. Not certified MikkTSpace; native importer equivalence, tangent-space sign under actual backend and backface shading still require visual review. No change to previous geometry or runtime. New textured study omits old vertex COLOR_0 binding to avoid double-darkening authored albedo; old color accessors remain in its binary, so optimization is still possible. Three materials, nine embedded PNG images, four geometry variants, 1,148 vertices and 1,674 triangles. Geometry binary 78,924 bytes vs 60,556 previously. Checked-in 64px self-contained study is a low-resolution transport sample, not a final texture budget. Generator can produce 128/256px or larger offline; PNG uses RGB lossless stored DEFLATE, not production compression. Actual GPU allocation unknown.

Checks executed in V8 from fetched/authored source: material suite 3 cases / 452,244 assertions; tangent suite 1 case / 112,673 assertions across 128 variants; independent PNG/export round-trip verification 115,016 checks, including all 64px RGB samples, chunk CRC, zlib stored blocks and Adler checksum, and tangent buffer ranges. Total 679,933 checks; not a full Node CI run. The committed Node zlib regression test remains to be run in Node. No Khronos validator, native Godot, Metal, or actual device benchmarks.

Matched top-view CPU before/after [V10.6 comparison board](../shots/m35-v106-textured.svg): 144px per panel, 256px source textures, same geometry, camera and approximate lighting; roots 1,569 covered pixels in both versions, mean visible RGB difference 14.55 bytes/channel; leaves 3,270 covered pixels in both, difference 8.52. This is an appearance-change measurement, not a quality score. Simple depth test and diffuse/specular approximation, no shadows, mip filtering, native screenshot or measured frame time. Endgrain is less visible in top view; grazing-angle and close-up native reviews remain necessary.

```sh
node --test data/art-manifest/m35-refined-material.test.mjs data/art-manifest/m35-refined-tangent.test.mjs data/art-manifest/m35-refined-textured-gltf.test.mjs
node --input-type=module -e 'import {buildTexturedRefinedGltf} from "./data/art-manifest/m35-refined-textured-gltf.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-textured-256.gltf",JSON.stringify(buildTexturedRefinedGltf(256,42).doc,null,2)+"\n")'
node --input-type=module -e 'import {texturedRefinedBoardSvg} from "./data/art-manifest/m35-refined-textured-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-v106.svg",texturedRefinedBoardSvg(144,42).svg)'
```

### V10.6 suggestions intake
- P0 ART/WORLD: run independent glTF validation, actual Godot import and a grazing-light/front/back normal orientation comparison. Audit tangent signs, mip stability and color space; keep V10.5 fallback until acceptance.
- P0 ART: remove repeated exposed cut-end look on living roots by designing tapered/buried junctions; review endgrain only where exposed wood is appropriate. Improve leaf species silhouettes and moisture/weathering variation without excessive tiling.
- P1 ART: generate compressed mobile candidates (compare suitable ASTC formats and mip-chain budgets on actual Apple hardware); remove unused vertex color accessors/buffer data from optimized export. No measured GPU savings claimed.
- P0 WORLD: keep terrain exclusions and per-tier limits, tackle temporal LOD stability and reserved instance capacity before integrating dense refined ground.
- P0 LEAD: reconcile divergent branch, coordinate with M3.8/WD-4; review and intake recommendations into shared HANDOFF. No merge or deployment in this tranche.

Commits: 81a642c9, 9aad16ef, 99a67638, 9fdf6d93, 687680bd, e8e75249, 6d5f369b, ec2cd0f6, ffd45ff0. Study files are isolated in M3.5 branch; no runtime files modified.

## Revision 10.7 — temporal LOD selection and reserved instance capacity

The branch already contained a separate V10.6 texture tranche when this work began; temporal LOD is numbered V10.7 to avoid duplicate revision IDs. Offline planner caches three individually terrain-fitted variants per stable object ID from V10.4, for a static terrain snapshot. The WORLD owner must invalidate/rebuild on height/mask changes. Missing variants fall back to a coarser cached variant where possible. Frame planner reserves both triangle and instance capacities per desired tier (default 5400/4200/2400 triangles and 70/150/280 instances); these are study settings, not device-derived budgets. Separate entry/exit distances around 3/9/16m thresholds use .35/.65/1m hysteresis. Retained objects get a .8m priority preference; within the same desired tier a degraded selected object cannot upgrade, limiting quality oscillation but potentially retaining unnecessarily cheap geometry. Tier crossing or deselection resets that policy. Canonical state ordering ensures deterministic serialization across input order. Actual chosen variant can change its fitted Y position; no morph, alpha fade, dither or shader implemented. No runtime hooks.

Three exact regression test bodies executed via V8 assertion adapter: 3/3, 2,326 checks. Includes 300 boundary oscillation steps, large camera jumps, terrain mask exclusion, cached transform preservation, 80 frame comparisons with reversed input, per-tier caps, fallback and retention. Initial JSON comparison exposed noncanonical state key order, corrected before final passing run. Node runner/CI unverified.

Actual matched synthetic camera traces: [m35-v107-lod-trace.json](../shots/m35-v107-lod-trace.json). Same 1,577 candidates / 448 cached eligible IDs, terrain, triangle/instance caps for both controls; stateless resets previous frame at each position; stable retains previous state. 120 jitter positions and 121 walk/return positions (241 per mode, 482 frame evaluations). Counts exclude first-frame population and measure membership/variant changes, not rendered pixels or FPS.

| Path | Mode | Adds + removals | Actual LOD changes on retained IDs | Desired tier changes | Min–max instances | Peak triangles |
|---|---|---:|---:|---:|---:|---:|
| Jitter | Stateless | 2551 | 298 | 1393 | 177–185 | 11293 |
| Jitter | Stable | 2 | 0 | 1 | 178–178 | 11119 |
| Walk/return | Stateless | 1216 | 232 | 546 | 173–209 | 11653 |
| Walk/return | Stable | 692 | 102 | 449 | 194–231 | 11653 |

Jitter membership churn fell 99.92%; walking membership churn fell 43.1%, actual retained-LOD changes 56.0%. Walk/return mean selected count rose 185.50→212.45. These are path-dependent planner metrics, not a guarantee of invisible transitions, improved FPS or actual Apple behavior. Cached terrain preparation is still expensive and unprofiled, no chunk streaming/eviction, no fade allocation, no true camera frustum or occlusion, no native tests. Retention can introduce history-dependent layouts by design; same camera with different previous state need not produce identical results.

```sh
node --test data/art-manifest/m35-stable-detail-lod.test.mjs
node --input-type=module -e 'import {runLodTrace} from "./data/art-manifest/m35-lod-trace.mjs"; console.log(JSON.stringify(runLodTrace()))'
```

### V10.7 suggestions intake
- P0 ART/WORLD: prototype a bounded two-variant dither/crossfade policy that accounts for BOTH meshes against triangle and instance budgets; test actual camera paths and fitted transform deltas. Do not call hysteresis a visual fade.
- P0 WORLD: revision-scoped chunk cache and invalidation, frustum/occlusion filtering, stable priority and bounded upgrade cooldown; measure cache build time and memory.
- P0 LEAD: coordinate native acceptance with M3.8, #873 and WD-4; run Node tests and actual iPhone/M2 captures. Intake proposals into HANDOFF; no runtime edits, merge or deployment requested.

## Revision 10.8 — bounded complementary LOD fade planner
Offline reference operating on V10.7 selected targets, not a renderer or Godot shader. Each ID has at most two submitted variants, with complementary deterministic pixel-threshold masks and a nominal .24s transition. Entry/exit use one variant. A reversal swaps endpoints and inverts mask polarity, preserving the exact sampled pixel assignment at zero elapsed time. A third target during a fade keeps the dominant endpoint and restarts; this may visibly jump. When an outgoing draw cannot fit, the planner hard-cuts rather than exceeding triangle or submitted-instance caps. The target planner must leave explicit headroom if fades are desired. Identity assumes static prepared transforms and terrain snapshot; no mesh morphing, continuous geometric coverage guarantee, temporal antialiasing, world-anchored mask, camera frustum or GPU measurement. Different silhouettes and fitted Y positions can reveal holes or ghosting even with complementary thresholds; native rendering must be assessed. Dither reference uses screen-pixel coordinates with a stable seed; movement shimmer is not ruled out.

Final exact test bodies executed in V8 with a lightweight assertion adapter: 5/5 cases, 73,380 assertions including 20,480 pixel threshold combinations, reversal pixel continuity (8,192 checks), entry/exit/endpoints, fallback, retargeting and 200 adversarial frames with reverse input order and both submitted variants counted. Node runner/CI not executed.

Actual matched synthetic walk/return sequence, 448 cached IDs, 241 positions per mode, 723 planner evaluations. Same path, terrain, .24s nominal duration, 1/60s synthetic timestep and total per-tier limits 5400/4200/2400 triangles and 70/150/280 submitted instances. Reserve is deducted from base target triangle and instance caps, not from total caps. [Frame-by-frame trace](../shots/m35-v108-transition-trace.json).

| Reserved headroom | Hard-cut events | Peak submitted triangles | Peak submitted instances | Mean selected targets | Peak concurrent active fades | Retargeted events |
|---|---:|---:|---:|---:|---:|---:|
| 0% | 287 | 11722 | 242 | 215.85 | 53 | 1 |
| 15% | 39 | 11562 | 243 | 202.32 | 67 | 53 |
| 25% | 5 | 10974 | 231 | 189.33 | 74 | 41 |

Relative to no reservation, 15% reduces hard-cut events by 86.4% at 6.3% lower mean target count; 25% reduces events by 98.3% at 12.3% lower target count. Different reservations change the target selection itself, so these are whole-policy comparisons on one path, not a controlled same-target fade-completion ratio. Hard-cut events do not include third-target retarget discontinuities. Recommended first native comparison: 15% and 25%, no automatic production choice. No proof of seamless visuals or FPS improvement. No runtime files changed.

```sh
node --test data/art-manifest/m35-lod-transition.test.mjs
node --input-type=module -e 'import {runTransitionStudy} from "./data/art-manifest/m35-lod-transition-study.mjs"; console.log(JSON.stringify(runTransitionStudy()))'
```

### V10.8 suggestions intake
- P0 WORLD/ART: measure native dither with opaque/depth-compatible material and stable per-instance seed, verify shadow passes, grazing angles, TAA/no TAA and fitted transform differences. Compare 15/25% reservations and actual Apple GPU cost.
- P1 ART/WORLD: reduce abrupt third-target retargeting and prioritize costly near silhouette transitions, without exceeding both budgets. Test rapid camera turns, teleports, moving terrain and low frame-rate dt.
- P0 WORLD: V10.9 bounded revision-scoped cache, chunk streaming/eviction and validation of canonical terrain provider; cache must not survive geometry or mask revisions.
- P0 LEAD: reconcile main/branch divergence, route recommendations to shared HANDOFF, run Node/CI and native M3.8/WD-4 device acceptance. No merge/deployment requested.

## Revision 10.9 — bounded chunk residency and revision-safe streaming study

Independent synchronous chunk cache and orchestration reference (not engine streaming). World-meter half-open rectangles, deterministic near-first requests, bounded resident chunk and item counts, inactive LRU eviction, bounded build calls per step. Default study geometry: 8m chunks and 18m request radius (covers V10.7's 17m far exit distance for centers); up to 40 chunks and two build attempts per step. The trace uses a 10,000-item limit and density .35. Active chunks can be truncated by count, pending by build budget or item cap; oversized chunks cannot enter cache. Under insufficient item capacity, active chunks can block new admissions, and oversized chunks may be retried. Counts are not byte bounds or memory measurements. Chunk-level build callbacks run synchronously and may be expensive; no worker, elapsed-time deadline, actual file loading, GPU upload or visibility culling. Retained inactive chunks are not submitted as current target items. Fade tails may still reference previously selected geometry until transition completes; native resource pinning/retirement is not implemented.

Revision token must change when terrain heights, exclusion masks, geometry, profile/seed/density or other preparation inputs change; not automatically fingerprinted. On revision change, cache, target history and outgoing fades are cleared so stale geometry cannot persist through new water/building masks. Teleports without a revision change may retain old fade tails for their bounded duration. V10.7 stable LOD and V10.8 fade are composed with 20% experimental target headroom and original hard caps. No authoritative Golden Scene provider or runtime hooks changed.

Exact test bodies executed via V8 assertion adapter: 5/5, 586 assertions; negative coordinates, half-open chunk partition equal to whole-rectangle scatter, gradual admission, LRU eviction, teleport, residency bounds, invalid/oversized payloads and immediate revision reset of prior selected/fading geometry. Node runner/CI not executed.

Actual synthetic 80m walk and return, initial/rest positions, then teleport to [500,500] with revision change; 246 planner steps. [Full trace](../shots/m35-v109-streaming-trace.json).
| Metric | Result |
|---|---:|
| Chunk builds | 165 |
| Active chunk hits (per-step) | 6262 |
| Evictions / revision invalidations | 100 / 40 |
| Peak resident chunks / prepared items | 40 / 4399 |
| Peak submitted triangles | 12000 |
| Steps with no pending active chunk | 201 / 246 |
| Steps with zero builds | 163 / 246 |
| Peak build attempts per step | 2 |
| Peak terrain sample calls per step | 102142 |
| Total terrain sample calls | 6878028 |

At teleport, 40 chunks invalidated; two rebuilt, 23 pending; last frame 25 active chunks, 2755 items, no pending and zero sample calls. Counts do not demonstrate a frame-time or RAM saving on Apple. Peak 102,142 terrain queries is a serious CPU scheduling warning: limiting chunk callbacks alone does not bound per-frame preparation cost. This is the next bottleneck; do not enable synchronous full-chunk preparation every frame in production.

```sh
node --test data/art-manifest/m35-detail-chunk-cache.test.mjs
node --input-type=module -e 'import {runStreamingTrace} from "./data/art-manifest/m35-streaming-trace.mjs"; console.log(JSON.stringify(runStreamingTrace()))'
```

### V10.9 suggestions intake
- P0 WORLD/ART: V10.10 split preparation into candidate/vertex work units with explicit sample/work quotas, cache mesh templates and reuse terrain queries; test progress, invalidation and starvation under a moving camera. Counts first, actual milliseconds on iPhone/M2 later.
- P0 WORLD: supply authoritative revision identity and conservative masks, define finite world bounds, admission recovery for over-capacity active sets, and pin resources for fade tails until renderer completion. Add frustum/occlusion and native streaming ownership.
- P0 LEAD: coordinate with WORLD #873, M3.8 and WD-4, intake recommendations into HANDOFF; run actual Node CI/native acceptance. No merge, deployment or production configuration chosen.

## Revision 10.10 — incremental terrain work quotas and mesh template reuse

Independent offline scheduler addresses V10.9's peak 102,142 terrain queries per step. Resumable per-candidate generator yields at each terrain-provider cache miss; retains partial candidate state between steps, shares exact coordinate samples across its three variants, and reuses bounded LRU mesh templates (64 default; 60 encountered). Terrain sampling must be pure for the revision. Near/mid/far single-candidate variant selection matches V10.7's isolated generous-budget preparation; no arbitrary lower-resolution height approximations. Partial chunks expose only completed fitted candidates. Limits separately bound provider calls, candidate completions, chunk admission attempts, resident chunks and raw candidate counts. LOD and fade retain original 12,000 submitted triangle cap. Revision identity includes caller terrain revision, profile, seed and density; changing identity clears partial jobs, templates, selection and outgoing fades. Caller must change terrain revision when height/masks change.

4/4 exact test bodies executed in V8 assertion adapter, 495 assertions: five-profile output parity, quota compliance, stationary convergence, revision cancellation including fade tails, movement and teleport bounds. Separate complete-fit comparison on 615 candidates (447 accepted): byte-equivalent JSON of prepared variants, 107,715 original vs 97,994 incremental provider calls (-9.02%); 60 template builds and 1,335 hits. Node test runner not executed.

Matched V10.9 246-step synthetic route, same terrain/density/camera and caps, with an additional stationary convergence tail measured separately. [Actual trace](../shots/m35-v1010-incremental-trace.json).

| Query quota per step | Peak provider calls | Full-ready steps / 246 | Mean selected targets | Peak triangles | Pending at route end | Extra steps to settle |
|---|---:|---:|---:|---:|---:|---:|
| 8192 | 8192 | 0 | 178.93 | 11999 | 23 | 108 |
| 16384 | 16384 | 0 | 186.21 | 12000 | 20 | 47 |
| 32768 | 32768 | 89 | 189.22 | 11998 | 14 | 16 |

Baseline V10.9: 102,142 peak calls, 201 fully ready steps, 4,399 peak prepared items. Incremental mode 32,768: 67.9% lower peak provider calls, same peak 4,399 prepared items, 40 peak chunks, 4,609 peak raw candidates, 70 zero-query steps, 120 template builds / 45,929 hits over two revisions. Each mode converged in the stationary tail. The lower quotas demonstrate a real readiness tradeoff: they never fully caught up on the main route. Total route query counts are not a like-for-like full-work comparison because preparation may remain pending or be evicted; use the separate complete-fit comparison for reuse efficiency. Peak count is not CPU milliseconds or a device benchmark.

No time-budget guarantee: generating mesh templates, vertex transformations between yields, scatter, candidate sorting, target/fade planning, and GC are unmeasured and not all individually time-sliced. Partial readiness can cause visible entry changes; nearest-first work may starve distant chunks during continuous movement. Cache bounds count objects rather than bytes; no native resource pinning, async worker, actual world provider, frustum culling or Godot/Metal integration. Synthetic step cadence is not actual FPS. The 32,768 quota is a comparison candidate, not approved iPhone setting.

```sh
node --test data/art-manifest/m35-incremental-detail.test.mjs
node --input-type=module -e 'import {runIncrementalTrace} from "./data/art-manifest/m35-incremental-trace.mjs"; console.log(JSON.stringify(runIncrementalTrace()))'
```

### V10.10 suggestions intake
- P0 WORLD/ART: add camera-direction prefetch, age-based fairness, coarse-first progressive variants and explicit pending backlog limits; compare against full-ready control without sacrificing terrain exclusions.
- P0 WORLD: implement actual worker or time-sliced native preparation, record elapsed CPU/GC time, allocations and byte-residency; adapt quota to measured frame headroom, not presumed Apple performance.
- P0 LEAD: coordinate M3.8/WD-4 and native Godot acceptance; run Node CI and actual device captures. Intake recommendations into HANDOFF. No merge or deployment requested.

## Revision 10.7-ART — living roots and mixed leaf silhouettes (parallel art tranche)

This is independent from V10.7–10.10 temporal LOD, fade, streaming and incremental preparation. Parent-first root plans attach child starts at analytical parent centerline, taper to 2.5% of initial radius, and place distal tips below deliberate local y=0 ground datum. Junctions overlap, not fused or independently proven manifold. Coarse parent tessellation and visibility require review. Living root caps use bark, not exposed endgrain. V10.4 minimum-vertex burial must NOT be reused directly for living roots: it would lift intentionally buried ends. Need explicit datum anchoring and authoritative terrain/exclusion checks.

Leaf litter mixes four stylized forms (oak-lobed, magnolia-like, gum-lobed, willow-like), not botanical accuracy claims. Reduced LOD preserves first four leaves' form/dimensions/age and first three branches' analytical parameters. No proof of pop-free transitions. Original V10.6 maps reused, no new scans, no runtime integration.

| Variant | V10.6 vertices / triangles | V10.7-ART vertices / triangles |
|---|---:|---:|
| Root near | 600 / 900 | 540 / 800 |
| Root reduced | 126 / 150 | 126 / 150 |
| Leaf near | 378 / 576 | 378 / 576 |
| Leaf reduced | 44 / 48 | 44 / 48 |

Executed exact new test bodies in V8 assertion adapter: 2 cases, 357,458 checks across 64 seeds × 2 families × 2 LODs = 256 variants. Valid indices, finite data, nondegenerate triangles, unit normals, orthogonal tangent basis, no degenerate/mixed-handedness UVs, positive aggregate root signed volume (not manifold proof), buried distal ends, smaller child radius, nested LOD parameters, upward leaf faces and distinct profiles. Independent glTF accessor round trips 17,854 checks. Total 375,312 checks, not Node CI.

Portable [living ground 64px glTF](../../data/art-manifest/m35-living-ground-64.gltf) includes 1,088 vertices, 1,574 triangles, 61,668 geometry bytes, six embedded PNG maps, two materials, four displayed variants. POSITION/NORMAL/TANGENT/TEXCOORD_0, uint16 indices, explicit datum/placement extras; removes unused COLOR_0 buffer and endgrain material from this study. Compared to V10.6 geometry buffer 78,924 bytes, reduction 21.86%; this is serialized binary, not GPU memory or FPS. Both LODs are study objects, not intended simultaneous production rendering.

Matched CPU [geometry comparison](../shots/m35-v107-living-ground.svg), 160px/panel, seed 42, shared V10.6 256px maps and approximate illumination/camera/scale within each row; old roots use endgrain, new caps use bark. Flat y=0 clipping plane; no shadows or terrain coupling. Root covered pixels 1,558 → 1,241; leaves 2,733 → 3,000. Mean full-panel RGB difference 3.306 and 2.733 bytes/channel respectively. Root coverage decreases deliberately with burial; neither coverage nor color difference is a quality score. No native screenshot or FPS claims.

```sh
node --test data/art-manifest/m35-living-ground.test.mjs
node --input-type=module -e 'import {livingGroundBoardSvg} from "./data/art-manifest/m35-living-ground-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-v107-art.svg",livingGroundBoardSvg(160,42).svg)'
node --input-type=module -e 'import {buildLivingGroundGltf} from "./data/art-manifest/m35-living-ground-gltf.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-living-256.gltf",JSON.stringify(buildLivingGroundGltf(256,42).doc,null,2)+"\n")'
```

### V10.7-ART suggestions intake
- P0 WORLD/ART: implement separate datum-anchored terrain fitting and invalidate caches by geometry revision before living root adoption; preserve end burial, slope/exclusion safety on actual terrain. Do not change existing V10.7–10.10 planner from art tranche.
- P0 ART: inspect branch intersections at grazing angles and improve joined topology; independent Khronos validation, actual Godot import and Metal capture required. Retain V10.6 fallback.
- P1 ART: add distinct age/moisture material states, species-specific vein patterns and economical macro variation; measure compressed textures and mips on Apple hardware.
- P0 LEAD: coordinate M3.8/WD-4, review branch divergence, intake recommendations into shared HANDOFF. No merge/deployment or runtime edits.

Commits: 6a30c729, 86c31805, c8c63e37, 22ded1bf, ee6a4fe5, 14086411.

## Revision 10.11 — coarse-first preparation and directional work priority

Offline study over V10.10: optional fit tier list defaults to original [0,1,2]; separate [2] coarse pass and [1,0] refinement pass preserve independent terrain validation for each variant. Ready coarse variants become available immediately, then validated finer variants merge by stable ID. Uses 65% coarse work reservation and remaining work for refinement, with unused work available to coarse preparation; independent pass completion counter (not unique candidate counter). Near-first chunk admissions and coarse work ranking can favor a point 6m ahead in observed travel direction; age credit reduces prolonged waiting, but does not guarantee fairness. Prediction is disabled for zero displacement and jumps above 4m per step. This is directional prioritization within the existing active 18m radius, NOT out-of-radius prefetch or a native streaming implementation. Periodic 12-step relaxation of the prior quality floor allows upgrades, but may cause more target churn. Both passes can repeat coordinate queries; no approximation of terrain or masks.

Executed 3/3 exact new test bodies in V8 assertion adapter, 293 assertions: split-pass exact variant equality across five profiles, strict call/completion/residency and submitted geometry limits, partial readiness and actual quality upgrade, stationary convergence and revision reset. Node runner/CI and native renderer not executed.

Matched V10.10 246-step 80m walk/return/teleport route, same 16,384 provider-call limit and 192 completion limit (new completion unit is a pass), same density, total 12,000 triangle cap, cache count caps and synthetic terrain. Three modes: old all-tier candidate fitting, coarse-first without prediction, coarse-first with 6m directional priority. [Actual trace](../shots/m35-v1011-progressive-trace.json). Baseline coarse-ready count is fully prepared chunks because baseline exposes no separate coarse pass; this compares availability of basic geometry, not identical quality.

| Metric | V10.10 | Coarse-first | Coarse-first + direction |
|---|---:|---:|---:|
| All active chunks basic-ready steps / 246 | 0 | 134 | 134 |
| Mean fraction basic-ready | 55.49% | 88.79% | 88.82% |
| All active chunks fully ready steps | 0 | 1 | 1 |
| Mean selected targets | 186.21 | 189.17 | 189.17 |
| Mean near high-detail selected targets | 9.17 | 8.83 | 8.83 |
| Peak submitted triangles | 12000 | 12000 | 12000 |
| Peak provider calls / step | 16384 | 16384 | 16384 |
| Forced hard-cut events | 4918 | 5127 | 5127 |
| Extra stationary steps to full readiness | 47 | 48 | 48 |

Basic availability improves substantially, but fine-detail readiness does not; directional priority adds only 0.033 percentage points in mean basic-ready fraction on this route. Hard-cut events increase 4.25%, mean near high-detail targets decrease about 3.8%. All modes converge in the stationary tail. No claim of seamless rendering, reduced CPU milliseconds, lower memory or real device FPS. Do not promote this as a blanket quality win; it is a useful candidate for faster baseline coverage. Test walking, running and mounted motion with real world masks and measured frame timings before selecting policy.

```sh
node --test data/art-manifest/m35-progressive-detail.test.mjs
node --input-type=module -e 'import {runProgressiveTrace} from "./data/art-manifest/m35-progressive-trace.mjs"; console.log(JSON.stringify(runProgressiveTrace()))'
```

### V10.11 suggestions intake
- P0 ART/WORLD: stagger upgrade admission by ID and enforce transition-aware quality budget; compare hard-cut events and fine-detail density. Avoid global periodic upgrade waves.
- P1 WORLD: compare actual out-of-radius directional prefetch under fixed residency and real walking/running/mounted speeds; retain simple priority as control since this trace does not justify a directional default.
- P0 LEAD: stop expanding offline studies indefinitely; route M3.5 candidate assets and acceptance checklist to native Godot/Metal QA with WORLD/M3.8, actual Node CI, authoritative terrain and device timings. Keep earlier fallback. No production integration, merge or deployment requested.

## Revision 10.8-ART — aged, mossy and rain-exposed surface study (parallel art tranche)

Independent from V10.8–10.11 LOD, fades and streaming. Three original procedural families: bark, leaf and stone, four presets fresh/aged/mossy/rain; continuous normalized age/wet/moss inputs. Damage uses patchy stains/pitting; growth changes color and relief on bark and stone, not leaves. Leaf aged and mossy states intentionally identical. Rain darkens and decreases roughness without modifying AO, relief or normals. No actual precipitation, water film, biological simulation, source scans or production shader. Stone is a new swatch candidate only, not an automatic replacement of existing terrain material. Same moss mask field used for bark/stone in this pilot; distinct ecological growth patterns are follow-up work.

Seed 42, 128px: mean roughness fresh/aged/mossy/rain:
| Family | Fresh | Aged | Mossy | Rain |
|---|---:|---:|---:|---:|
| Bark | .83915 | .85941 | .88785 | .71203 |
| Leaf | .85179 | .87337 | .87337 | .63118 |
| Stone | .86355 | .88464 | .90160 | .72223 |

Moss mask > .25 covers 58.80% for bark and stone, zero for leaves. Mean sRGB-weighted byte luminance from mossy to rain: bark 110.79→97.80; leaf 107.85→91.68; stone 126.26→111.25. These are material diagnostics, not measured luminance of a physical surface or a quality score. Normal RGB8 length tolerance .007, nonmetallic. Wet and mossy normal maps byte-identical for each family.

Executed exact test bodies in V8 assertion adapter: material 3 cases, 867,928 checks (48 material bakes in state matrix plus deterministic controls, two seeds and two sizes, periodic field comparisons, validity, rain darkening/roughness invariance, error handling). Export regression 1 case, 39 assertions, verifying byte-identical geometry and unchanged mesh/accessor/texture bindings across four states; wet and dry mossy normal PNG URIs identical. Total 867,967 checks, not Node CI. No native Godot or Khronos validator run.

Actual CPU [twelve-swatch weather board](../shots/m35-v108-art-weather.svg), 112px per panel, same fixed light/exposure with approximate GGX/Smith/Schlick shading. The leaf mossy column repeats aged by design. No native screenshot, temporal weather transition or physical measurement. Original V10.7-ART geometry reused by [single-state rain glTF](../../data/art-manifest/m35-weather-living-rain-64.gltf): four displayed variants, 1,088 vertices, 1,574 triangles, unchanged 61,668-byte geometry buffer, six embedded maps (bark and leaf only), two materials. Study exporter chooses one preset, does not keep all states resident. Checked-in 64px sample is a transport prototype; actual device texture format/memory and visual acceptance unverified. Previous V10.7-ART fallback remains intact.

```sh
node --test data/art-manifest/m35-weather-material.test.mjs data/art-manifest/m35-weather-living-gltf.test.mjs
node --input-type=module -e 'import {weatherBoardSvg} from "./data/art-manifest/m35-weather-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-weather.svg",weatherBoardSvg(112,42).svg)'
node --input-type=module -e 'import {buildWeatheredLivingGltf} from "./data/art-manifest/m35-weather-living-gltf.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-rain-256.gltf",JSON.stringify(buildWeatheredLivingGltf(256,42,"rain").doc,null,2)+"\n")'
```

### V10.8-ART suggestions intake
- P0 ART/WORLD: compare actual Godot material and lighting response under matched dry/rain cameras, grazing angle and mip transitions; verify tangent-space sign and native color space. Use V10.7-ART fallback until accepted.
- P0 WORLD: support explicit datum-anchored living root placement with exclusions; coordinate with current streaming and geometry revision owners, not duplicate their work.
- P1 ART: distinguish moss growth masks by surface and exposure, add local species-specific leaf vein/decay variants and reviewed stone mapping. Avoid repeated global weather pattern; no leaf moss in current pilot.
- P1 ART/WORLD: study single resident dry base + wetness modulation and shared normal resources versus preset switching, with measured device GPU memory and frame-time. No ASTC or Apple performance claims.
- P0 LEAD: coordinate native M3.8/WD-4 acceptance and shared HANDOFF intake. No merge, deployment or runtime files changed.

Commits: 734dd73b, 5d372630, 22b99ae2, bf0008b9, 40ea5ce2, 8a1b9347, 68769bad. Initial concurrent branch write returned 409; refreshed and retried the absent test file successfully without force overwrite.

## Revision 11a — real Golden Scene export placement audit; WD-4 still held

Checked main's WORLD contract and existing device ledger before proceeding. Golden Scene data is available; native assembly explicitly remains gated by WD-4. DEVICE-2026-12.md reports iPhone web 45–49 FPS, 1% low 33–34, below 55/40 goals; MacBook dev-server measurements are not comparable production results. Matched native rows are cloud llvmpipe only, not physical Apple devices. Do not change renderer or native runtime under this tranche.

Read actual main Golden Scene JSON blob 0659471ca212b8e6591256c16b3b90a55fca01d4 and little-endian uint16 height blob 3cb0be5ad53dcec208b1960348be7dab486a920e (126,002 bytes, 251² samples, 2m grid). Bilinear interpolation is a diagnostic approximation of this export, not canonical continuous heightAt or native triangulated surface. Adapter excludes lake radius +2m, river centerline corridor 12m either side (study assumption: export lacks river width), tree .32m and rock .75m circles, building solid radii +.5m, stable bounding circle +.5m and window boundary. No field/road/trail/decorative forest masks available; zero waterDepth is intentional because the corridor is represented by blocked, not invented depths. Actual WORLD owner must provide authoritative water/trail/footprint masks and terrain samples before runtime integration. Profiles chosen for study (camp pine_flatwoods, river wetland_margin, market hammock), not source biome IDs.

Exact test bodies run with V8 adapter: 2/2, 298 assertions for bilinear height, endian, boundaries, disks/corridor and invalid grid. Node runner not executed. Actual real-export diagnostic, 36m square per checkpoint, density .35, seed42, stable LOD target 20% headroom:
| Checkpoint | Raw candidates | Prepared IDs | Selected near/mid/far | Submitted target triangles |
|---|---:|---:|---:|---:|
| camp | 2205 | 2141 | 27/120/182 (329) | 9024 |
| river | 2222 | 568 | 0/0/87 (87) | 1918 |
| market | 2209 | 1662 | 0/91/128 (219) | 5276 |

6,636 candidates, 4,371 prepared IDs, 635 selected across separate checkpoint views. Independently reconstructed 13,532 selected mesh vertices: zero violations of the diagnostic mask, minimum center clearance minus radius positive per checkpoint, maximum floating-point deviation from prescribed 6mm support burial 3.78e-15m. Not proof of real gameplay exclusion or no triangle intersections. River and market checkpoint centers blocked by diagnostic masks; no near detail, river only far detail. This is a meaningful limitation, not a quality pass: broad water corridor and conservative market footprint need authoritative refinement. Work remains expensive: 1,226,306 provider calls for full preparation across all three views (offline, not per frame). No device timing.

Actual positions and source IDs: [audit JSON](../shots/m35-v11a-golden-audit.json). [Top-view placement diagnostic](../shots/m35-v11a-golden-placement.svg) plots actual accepted centers and conservative masks, not rendered assets, gameplay terrain, or matched screenshots. No native Godot import, no Metal, no WD-4 release, no production integration.

### V11a acceptance sequence and suggestions intake
- P0 LEAD/WORLD: keep WD-4 locked until matched physical device runs. Existing main instructions: docs/perf/WD-2-3-HOWTO.md, actual backend reporting and 120s benchmark scenes; repeat Mac web on production at matched resolution. Target mean >=55, 1% low >=40; review thermal degradation, memory and p95/p99. Pilot content is poorer than web and not a matched visual quality comparison.
- P0 WORLD: provide source river widths, trail/field/building masks, precise terrain sampling and revision contract. Re-run the checkpoint audit; do not put 12m assumed corridor into production.
- P0 ART/M3.8: once authorized, import M3.5 assets into isolated native capture scene, compare material-only / detailed geometry / bounded streaming at fixed camera/preset/resolution; record actual backend, screenshots, CPU/GPU timings, triangles, draw calls, memory, thermal. Include grazing-light normal orientation, LOD transition artifacts and near-detail density at river/market. Use existing QA ownership, no duplicate Golden Scene assembly.
- P1 ART: retain simple geometry and texture fallbacks. No merge, deployment, device claims or native runtime edits requested.

## Revision 10.9-ART — terrain datum anchoring and bounded living-root drape

Parallel art tranche, separate from the existing streaming/LOD scheduler. Living roots deliberately extend below local y=0; the V10.4 minimum-vertex lift would expose their ends if applied to this geometry. New rigid adapter aligns the datum to a sampled center tangent plane without lift, checks conservative horizontal disk clearance and every vertex for masks/water, and gates slope, relief, minimum basal/distal cap burial and visible exposure. Child root starts are interior junctions, not classified as buried terminal caps. Default limits: 32 degrees center slope, 35mm residual relief, 6mm sampled cap burial and 5mm sampled exposure. These are experimental art parameters, not hardware budgets or proof of continuous terrain intersection safety. Old control reproduces the minimum-vertex lift formula on the living mesh, not an existing deployed living-root integration.

Optional offline drape shifts world-oriented local vertices vertically by sampled terrain residual; preserves horizontal footprint, indices and UVs; rebuilds seam-welded normals and tangents. Rejects excessive correction (90mm), edge stretch/compression ratio above 1.55, degenerate or reversed-facing relative triangles, mask/water, slope, shallow sampled end or hidden mesh. Source branch metadata in returned mesh remains in original authoring coordinates and must not be read as deformed world positions. Unique mesh per accepted placement: cannot assume normal reusable instancing, native cache or device performance. Terrain snapshot/revision must invalidate drape; no runtime scheduler edits. Sampling does not prove burial over entire triangles, self-intersection absence, continuous collision safety or local slope limits away from center.

Actual V8 regression bodies executed: rigid 2 cases / 3,080 assertions (384 planar cases across 64 seeds, two LODs and three slope inputs plus rejection controls); drape 2 cases / 70,852 assertions (64 meshes and failure controls). 73,932 assertions total. Additional independently reconstructed 5,934 terminal cap vertices in hybrid trace: zero below the required 6mm sampled burial threshold. Node runner/CI, native Godot/Metal and actual device performance not verified.

Matched synthetic study: 256 candidate locations with slopes, ripples, water and blocked strip. Rigid accepts 29 (11.33%); old minimum-vertex lift exposes at least one terminal cap in all 29 matched accepted locations. Hybrid attempts drape only on rigid relief/exposed-end failures, recovers 151 and accepts 180 total (70.31%); remaining rejects 55 masks and 21 excessive corrections. Minimum rigid depth 6.64mm, recovered drape minimum 16.63mm. Maximum drape correction 89.97mm; maximum measured symmetric edge stretch ratio 1.2551. Recovered meshes alone total 2,879,592 bytes of estimated raw float32 position/normal/tangent/UV plus uint16 index data if resident simultaneously (2.75 MiB), excluding all other resources/driver overhead. This is not actual GPU allocation or a suggested resident count.

Evidence: [sampled clearance diagnostic](../shots/m35-v109-art-root-fit.svg), [rigid statistics](../shots/m35-v109-art-root-fit.json), [256-candidate hybrid trace](../shots/m35-v109-art-hybrid.json). SVG plots actual mesh edges by each vertex's own terrain-relative height; it is a diagnostic projection, not an actual terrain surface or native render. Example study:73 LOD1, previous lift 15.20cm, shallowest end depth -13.47cm (exposed), anchored depth +1.73cm. Acceptance rates are specific to this synthetic terrain; no gameplay density or FPS claims.

```sh
node --test data/art-manifest/m35-living-root-fit.test.mjs data/art-manifest/m35-living-root-drape.test.mjs
node --input-type=module -e 'import {runLivingRootHybridStudy} from "./data/art-manifest/m35-living-root-hybrid-study.mjs"; console.log(JSON.stringify(runLivingRootHybridStudy(),null,2))'
```

### V10.9-ART suggestions intake
- P0 WORLD/ART: integrate only through canonical terrain/exclusion and geometry-revision interfaces; test conservative clearance, sub-triangle coverage and cap burial on actual Golden Scene terrain. Preserve rigid as first choice.
- P0 ART/WORLD: limit unique draped meshes by byte budget and proximity, benchmark CPU preparation and GPU submission; prefer reusable geometry where valid, consider heightfield deformation only after native evidence.
- P1 ART: review root junctions and leaf weather variation, add matched grazing-light native comparisons; inspect drape for visible distortion and LOD transition discontinuity.
- P0 LEAD: coordinate M3.8/WD-4, run full Node CI, native import and actual Apple capture before acceptance; intake these proposals into shared HANDOFF. No merge/deploy, no runtime changes.

Commits: d8fb88d5, 77e344df, 719e4dcd, 7bf8a535, f46268d3, 85d737ca, 9122cf29, 7871535f, 8d4e116b.

## Revision 10.10-ART — woodland composition, local material palette and density budget

Separate offline art study, not the V10.10 streaming scheduler. Synthetic 4.8m square rolling ground with curved forbidden trail, authored moisture/shade/root/rock fields, three existing ground PBR families (forest loam, trail clay, limestone outcrop), existing living root/leaf meshes and stone clusters. Continuous normalized ground weights; simple moisture modulation of one ground map set. Object material wetness uses three discrete preview levels, not runtime weather. Shared deterministic 256-position candidate pool, per-kind quotas, conservative trail/edge clearance and same-kind footprint separation; roots use V10.9-ART rigid datum checks. Cross-kind footprints may overlap; leaf and stone preview vertices follow sampled heights, not a separately validated production terrain fit. No canonical biome mapping, water simulation, trees, canopy, actual shadow maps, runtime changes, or Golden Scene integration.

Matched control and spatial composition each use 5 roots (near), 18 leaf clusters (low), 12 stone clusters (low), 35 objects and 5,440 triangles. Dense candidate uses 2 near + 3 low roots, 36 low leaf clusters, 20 low stone clusters, 61 objects and 4,738 triangles. +74.29% objects, -12.90% source triangles; more instances may increase CPU/GPU submission cost, no FPS claim. Dense is a study budget, not an approved runtime setting.

Mean metrics across seeds 42–57 (16 seeds, 3 modes):
| Metric | Uniform | Spatial | Dense |
|---|---:|---:|---:|
| Root authored-field affinity | .2084 | .7069 | .7081 |
| Stone authored-field affinity | .1531 | .9386 | .7995 |
| Leaf shade affinity | .5060 | .9646 | .8213 |
| Leaf distance to nearest root (m) | .9631 | 1.0081 | 1.0845 |

Affinity is to deliberately authored synthetic fields, not an ecological or visual quality score. Root proximity did not improve on average; dense sacrifices peak regional affinities to cover more area. All tested footprints meet the study's conservative mask; does not establish triangle-level collision, inter-family overlap safety, or authoritative real-world masks. Exact V8 regression bodies: 3 cases, 30,311 assertions (16 seeds, 3 modes, counts, deterministic output, separation, buried root ends, continuous palette). Node CI not executed.

Actual CPU evidence: [palette/placement isolation board](../shots/m35-v1010-art-woodland.svg), [dense-budget comparison](../shots/m35-v1010-art-woodland-dense.svg), [per-seed metrics](../shots/m35-v1010-art-woodland-metrics.json). Six panels each, 160px/panel, top-down full 4.8m and 1.8m crop, identical camera and light within each row. Depth-tested raster with actual triangle geometry, sampled PBR maps, approximate BRDF, cheap contact-darkening mask; not cast shadows, native renderer, or production scene. Dense comparison seed 42 object-covered pixels: full 543/563/876; close 488/1099/1475, uniform/spatial/dense. Full coverage is still only 3.42% in dense panel. Visual inspection: scene remains sparse, flat and stylized, with visible bare ground; not a photorealism or artistic acceptance pass. Close-up occupancy depends on selected crop. Neither pixel coverage nor triangle reduction is a device benchmark.

```sh
node --test data/art-manifest/m35-woodland-composition.test.mjs
node --input-type=module -e 'import {woodlandCompositionSvg} from "./data/art-manifest/m35-woodland-composition-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-woodland.svg",woodlandCompositionSvg(160,42,true).svg)'
```

### V10.10-ART suggestions intake
- P0 ART: next prioritize coverage and realistic close-up shape/scale using leaf carpet, grass tufts, low understory and irregular moss patches, not just more individual sparse clusters. Compare real oblique camera and proper shadows. Keep texture/geometry costs bounded.
- P0 WORLD/ART: validate trail/terrain masks and placement against canonical Golden Scene provider; investigate cross-kind intersections, terrain revision and draw batching with existing scheduler owners.
- P0 LEAD/M3.8: WD-4 remains gated; actual native import, physical iPhone/M2 captures, matched quality/performance and Node CI still required. Intake recommendations into shared HANDOFF; no merge or deployment.

Commits: 4a0a09c8, edebccc6, 7a95c63b, 827d4f15, eec56e65, 9feff9f9, 4661d7c9, d4e88c26, 96969109.

## Revision 10.11-ART — understory, leaf carpet and balanced vegetation budget

Independent offline art tranche; existing V10.10-ART dense composition remains the matched base. New procedural grass blades (24/12 triangles near/low), fern leaflet clusters (130/42), and irregular moss mounds (32/10). Fern leaflets are stylized and do not yet contain a continuous rachis; grass uses colored mesh ribbons without a production vegetation shader, textures, translucency or wind. Moss is low-poly geometry, not scans. Deterministic world-space leaf carpet uses small oriented leaf silhouettes and center-anchored cell activation, soft approximate footprint edge filtering and authored shade/moisture/trail fields. Moss color layer separate. No extra ground triangles for these color layers; field evaluation cost is unprofiled, no true mipmapped atlas or continuous color guarantee at overlapping leaf selection boundaries. Trail center suppression and vertex footprint checks use the synthetic V10.10 provider, not authoritative WORLD masks.

At seeds 42–57 default triangle cap 4200 yields exactly 100 grass tufts, 18 fern groups, 42 moss patches (160 new placements, 3576 added triangles) each. Base 61 placements/4738 triangles, total 221 placements/8314 triangles (+75.47% triangles). New placement excludes conservative trail/edge disks and stone proximity; plant spacing uses .68 times summed radii, allowing some overlapping footprints, root/leaf overlaps not excluded. No claim of collision-free geometry or ecological simulation. Per-vertex draping in CPU preview only; no runtime integration.

Optional balanced quota allocation uses target per-family triangle weights 2400 grass / 756 fern / 420 moss. Priority order otherwise consumes budget on ferns then moss then grass. Seed 42, cap 1200: priority 1 grass / 18 fern / 42 moss, 1200 triangles; balanced 33 / 6 / 14, 1184. At cap 300 balanced 8/1/3, 264 triangles; priority 0/7/0, 294. At 4200 both 100/18/42 and 3576. Balanced may leave budget unspent rather than fill all families opportunistically; no device-approved preset. See [budget trace](../shots/m35-v1011-art-understory-budget.json).

Exact V8 regression bodies 4 cases / 271,979 assertions: 384 mesh variants (64 seeds × 3 families × 2 LODs), topology, deterministic data, bounded colors, 16 seeds with three priority caps and five balanced caps, conservative masks/spacing, field bounds and trail center suppression. Node CI not executed.

Actual CPU [top/oblique before-after board](../shots/m35-v1011-art-understory.svg), seed42, 208px panels, identical camera/light in each row. Top 4.8m square: geometry visible pixels 1478→3604 of 43264 (3.42→8.33%, 2.44x); carpet mask>.5 before object occlusion 3494 pixels, moss mask>.25 1383; oblique orthographic 40° elevation, 2.3m crop: geometry 1989→4903, carpet 5639, moss 0 in this crop. Mask coverage overlaps visible geometry and other masks; do not sum as unique coverage. Approximate CPU BRDF/contact darkening and iterative terrain intersection, no real cast shadows or perspective/game camera. Visual inspection still stylized, sparse in places, tiny leaf/grass detail and disconnected fern leaflets. No photorealism claim, native capture, device memory or timing. More objects could increase draw submission cost.

```sh
node --test data/art-manifest/m35-woodland-understory.test.mjs
node --input-type=module -e 'import {understoryBoardSvg} from "./data/art-manifest/m35-woodland-understory-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-understory.svg",understoryBoardSvg(208,42).svg)'
```

### V10.11-ART suggestions intake
- P0 ART: improve fern rachis and compound leaf shape, grass blade silhouettes/normal response, species-specific material and realistic wet leaf carpet; add shadowed perspective close-up. Avoid mere count increases.
- P0 ART/WORLD: compare baked mipmapped ground carpet vs analytic field, texture memory, vegetation batching, alpha overdraw if used, and actual mobile CPU/GPU cost. Test balanced 1200/2400/full variants under same camera before choosing.
- P0 WORLD/M3.8: canonical terrain/trail/water masks, native scene ownership and geometry-revision contracts; no duplicate streaming work. WD-4 physical-device acceptance and Node CI remain outstanding.
- P0 LEAD: intake proposals into shared HANDOFF, coordinate Apple device captures; no merge or deployment.

Commits: e1c0567c, fe2afa04, c97922ed, fbc0e490, ae2f1f1c, d36f6bd4, cfa9cd37, c7ac2a9a.

## Revision 11b — source-width water and footprint diagnostic

Continues V11a without modifying the native project or WORLD. Replaces the assumed 12m river half-corridor with authored widths (ridge_run and quiet 5m, lake_outflow 8m) from data/world-map.json, plus .5m diagnostic bank margin. Conservatively marks entire 2m bilinear grid cells near exported river segments (source riverReach = width/2+13m) if any corner is at or below the greater endpoint surface + .02m. This may overexclude cells and is not an exact gameplay water mask. Keeps the lake disk and exported solid-building radii; uses rotated stable rectangle and 4.2m field visual footprint with .5m margins instead of circular stable bound/omitted fields. Clearance capped at 2m. Missing true road/trail, bridge and dynamic building masks remain integration blockers; never infer curved roads from straight design edges. Zero waterDepth is intentional because exclusion is encoded by blocked. Source map blob 566090decf33fca3904b9d5405588c851125fda9, Golden meta/height blobs as V11a.

Use actual web golden-mode.ts stand-back convention x=cp.x-sin(heading)*back, z=cp.z-cos(heading)*back; compare back=0 and default 6m. Full all-checkpoint trial exceeded tool execution limit; completed matched river and market batches at density .2 (not the previous V11a .35). Same candidates within each old/new pair, same seed42, 36m square, target LOD budgets. 2,781 potentially wet cells in exported grid. 
| View | Old selected near/mid/far | New selected near/mid/far | Old/new total |
|---|---:|---:|---:|
| River center | 0/0/85 | 0/70/91 | 85/161 |
| River back6 | 0/20/82 | 11/71/89 | 102/171 |
| Market center | 0/97/129 | 0/97/129 | 226/226 |
| Market back6 | 1/93/132 | 1/92/131 | 226/224 |

River back6 no longer blocked; center remains blocked. Market both positions remain blocked by diagnostic masks; no intentional removal of solid building boundaries to inflate count. 17,651 reconstructed selected vertices across four refined views, zero sampled violations of these diagnostic masks. 3/3 exact regression bodies, 15 assertions using V8 adapter (source width, conservative wet cells, rotated rectangles). Node runner/CI not executed. This is not proof of continuous geometry exclusion, road safety, real gameplay water clearance, or native render quality.

Evidence: [river](../shots/m35-v11b-river-masks.json), [market](../shots/m35-v11b-market-masks.json). No new native screenshots, no device timings. WD-4 held. 

### V11b suggestions intake
- P0 WORLD: expose actual seed-specific road/bridge centerline geometry and widths, canonical riverAt depth and precise building/field masks in versioned export; coordinate before native integration. 
- P0 M3.8: audit camera placement outside solid footprints, including market alternative stand-back/turn angles, without moving authored gameplay anchors. 
- P0 LEAD: preserve WD-4 gate and route recommendations into HANDOFF; native import and real Apple acceptance pending. No merge/deploy.

## Revision 10.12-ART — folded botanical meshes, wind and close-camera upgrade study

Independent offline art tranche. New grass folded ribbon blades and fern rachis ribbons with compound pinnae and terminal leaflet. Stylized original geometry, not scanned anatomy. Rachis is continuous per frond, pinnae start at analytic centerline but are separate overlapping ribbon meshes; no fused topology or proof of attachment through all deformation. Two LODs; near/high is substantially more expensive and not suitable everywhere. V10.11 moss and base understory remain unchanged.

| Mesh | V10.11 near tris | V10.12 low tris | V10.12 near tris |
|---|---:|---:|---:|
| Grass | 24 | 24 | 144 |
| Fern | 130 | 168 | 1000 |

V10.12 low grass has four folded blades versus eight simpler old near blades; lower count can reduce silhouette coverage. Fern low compared to old *low* 42 tris is 4x, near 1000 vs old near 130 is 7.69x. Wind reference uses normalized per-vertex flex, world position/seed phase and three sinusoidal gust components, horizontal displacement cap 45mm grass/28mm fern at unit strength and flex. Roots/flex=0 fixed; Y unchanged. This is a CPU deformation study, not a physical simulation or runtime shader; independent pinna/rachis tessellation may separate visually. Shading approximation combines front diffuse, back transmission, wetness, procedural vein/rib color modulation and roughness-dependent specular. Not calibrated SSS, no actual texture normal maps, no wind LOD continuity or actual Metal tests.

Executed exact V8 regression bodies: botanical mesh/wind 1 case 500,512 assertions (128 mesh variants, 3 sampled times, bounds, fixed root vertices, valid UV/index preservation and nondegenerate triangles); lighting 1 case 1,201 assertions (two-sided orientation and bounds, backlight control); budget 1 case 5,888 assertions (16 seeds × 4 caps, deterministic output, conservative wind-expanded mask/stone proximity). Total 507,601 checks across three cases; Node CI not run. Wind tests do not establish no triangle inversion or physical attachment, only sampled nondegeneracy and bounds.

Actual [perspective CPU comparison board](../shots/m35-v1012-art-botanical.svg): six 192px panels, seed42, same camera/light per family, projected planar hard shadows and perspective-correct attribute interpolation. Old near / new low / new near at sampled wind pose use both different topology and shading; not an isolated geometry-only comparison. Grass visible pixels 1336/725/1157; fern 1215/905/2213. Detailed fern is fuller; grass coverage does not improve, and close-up still looks stylized. Ground texture aliasing and hard shadows visible in CPU reference; no quality acceptance. No native screenshot or FPS claims.

Static upgrade proposal preserves 221 base placements (8314 base triangles, excludes terrain geometry), ranks grass/fern within 1.5m of fixed camera, allows near geometry within .85m subject to extra triangle cap and conservative wind-expanded disk/stone exclusion. No dynamic LOD selection, batching, same-family separation recheck, actual rendering of full upgraded scene, memory/CPU/GPU timing or scheduler edits. Seed42 camera [-1.22,-.52], strength .7:
| Extra cap | Actual added tris | Total tris | Upgraded plants |
|---:|---:|---:|---:|
| 0 | 0 | 8314 | 21 |
| 600 | 498 | 8812 | 24 |
| 1200 | 1084 | 9398 | 23 |
| 2400 | 2282 | 10596 | 24 |

Zero extra cap swaps 21 grass meshes to same triangle-count low folded variants, not a proven visual improvement (fewer blades). Higher cap can change priority choices; no monotonic count guarantee. See [budget trace](../shots/m35-v1012-art-botanical-budget.json). No production setting chosen.

```sh
node --test data/art-manifest/m35-botanical.test.mjs data/art-manifest/m35-botanical-light.test.mjs data/art-manifest/m35-botanical-budget.test.mjs
node --input-type=module -e 'import {botanicalBoard} from "./data/art-manifest/m35-botanical-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-botanical.svg",botanicalBoard(192,42).svg)'
```

### V10.12-ART suggestions intake
- P0 ART: improve fern pinna attachment across wind and LOD, grass blade count/silhouette per triangle, true UV textures and micro normal detail; native two-sided shading and backlighting comparison. Keep V10.11 fallback.
- P0 ART/WORLD: compare static budgets against matched full-scene native capture, batch compatible materials, audit wind-expanded bounds and inter-plant overlap. Coordinate with existing LOD/streaming owner, avoid duplicate implementation.
- P0 M3.8/LEAD: WD-4 physical Apple device acceptance, full Node CI, runtime integration only after authorization and verified perf; intake proposals into shared HANDOFF. No merge/deployment.

Commits: 3d83a947, ae595cdd, 387549de, d9ddc11c, 482153be, 673c7c85, 34d54144, f8510fda, e7880817.

## Revision 11b.2 — actual exported market benchmark pose
Main now contains M1d bench spots and river widths in the Golden metadata (blob d28b8cad21229e87efb2e105cddf26d620e64cb3; same height and map blobs as V11b). Do not confuse authored market center or web default six-metre stand-back with the actual exported benchmark pose. At golden-market (299.6594,-94.8337), heading 1.931093, sampled height 5.68331m vs exported rounded 5.68m, the refined diagnostic mask permits placement around the pose. Same density .2 and target budgets as V11b: 1,317 candidates, 1,235 prepared, 215 selected (14/90/111 near/mid/far), 9,596 triangles. Reconstructed 6,634 selected vertices, zero diagnostic mask violations. Different pose, not a same-camera improvement comparison. Two exact regression bodies / eight assertions passed in V8 adapter; native Node runner not executed. [Actual market bench audit](../shots/m35-v11b2-market-bench.json). Other bench poses not audited in this tranche. Roads and authoritative water/field clearance still missing; no native integration or performance claims. M3.8 owns water/scene work; no duplication.
### Intake
- P0 WORLD: export generated road geometry and masks, not straight authored edges; reconcile metadata bench contract worldV=1 versus Golden worldV=2 before device comparison.
- P0 M3.8/QA: use actual exported benchmark poses for matched captures; inspect market density and terrain contact.
- P0 LEAD: retain WD-4 gate, run full native/device acceptance and intake these recommendations. No merge/deploy.

## Revision 10.13-ART — attachment anchors, green material maps and spatial batching

Independent offline art tranche. V10.12 low grass had four folded blades; new low mesh restores eight two-column curved blades at 24 triangles (40 vertices vs 28). Near grass remains 144 triangles. Fern pinnae and terminal leaflets attach at actual sampled rachis center vertices, with coincident position and flex at the anchor. 21 low / 65 near attachment pairs, unchanged 168 / 1000 triangles. Rachis center is flat at attachment, base fold ramps in along each leaflet. Separate UV islands/vertices are intentional; exact anchor coincidence is not a fused manifold or proof against entire-edge gaps, self-intersection, or visible LOD transitions. Source V10.12 retained.

Original green vegetation maps for grass/fern: sRGB base color, linear tangent-space normal, ORM (metallic zero), thickness. Procedural vein/rib fields, dry edges and color variation; size 32–512, default 128. No scans or calibrated transmission data. CPU preview samples base, normal and thickness; ORM generated and tested but not used to drive preview roughness/AO. No mip validation or production texture compression.

Exact V8 regression bodies: attachment 2 cases / 768,128 assertions (64 grass seeds; 128 fern variants, five wind poses, coincident anchors and nondegenerate triangles); maps 1 case / 258,066 assertions; batching 1 case / 349,096 assertions. Total 1,375,290 checks, not Node CI. Actual [matched perspective CPU comparison](../shots/m35-v1013-art-botanical.svg), 192px panels, seed42, same sampled wind pose/camera/light per family. Previous low / attached low / attached near visible pixels: grass 741/1019/1145, fern 913/1072/2447. Low coverage rises 37.52%/17.42%, same triangle counts, but these are one-pose pixel measurements and not visual quality scores. New shading and geometry are both changed. Perspective projected hard shadows and approximate tangent-space lighting remain stylized; no native screenshot.

Offline spatial batch reference sorts instance IDs, groups by 2m cell and material family, splits by configurable vertex cap (925–65535), transforms positions/normals, rebases indices, retains colors, UV, flex, world wind origin, seed modulo 127, scale and source ranges. Synthetic 120 plants, 28,940 vertices / 30,080 triangles: 48/20/6 batches at caps 925/2048/65535. 6 vs 120 source objects is 95% fewer candidate mesh submissions only if rendered as one draw each; actual renderer submissions, culling, shadow passes, memory and timings unknown. Batches do not contain tangents, dynamic bounds, or a runtime wind shader; must add compatible tangent attributes, wind coordinate convention and conservative bounds before using normal maps/wind in engine. No actual scene integration. [Batch trace](../shots/m35-v1013-art-batch.json).

```sh
node --test data/art-manifest/m35-botanical-attached.test.mjs data/art-manifest/m35-green-material.test.mjs data/art-manifest/m35-botanical-batch.test.mjs
node --input-type=module -e 'import {attachedBotanicalBoard} from "./data/art-manifest/m35-botanical-attached-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-botanical-v1013.svg",attachedBotanicalBoard(192,42).svg)'
```

### V10.13-ART suggestions intake
- P0 ART: improve compound fern silhouette, join bases beyond single anchor, expand foliage species and build a full-scene matched perspective comparison. Retain earlier fallback.
- P0 ART/WORLD: add batch tangent frames, wind-expanded bounds and culling tests; compare instancing vs batches including actual GPU memory, draw calls and thermal performance. Coordinate with LOD/streaming owner rather than duplicate.
- P0 ART/M3.8: native two-sided materials, color/normal sign, mip/specular stability and proper shadow comparisons; WD-4 remains gated on physical Apple evidence, full Node CI outstanding.
- P0 LEAD: intake proposals in shared HANDOFF; no runtime edits, merge or deployment in this tranche.

Commits: da4631af, 593d0768, 5e2f322f, ff5f85e9, 4270b5ec, 6cf78227, 7ac6973b, e558032d, 76cb778e.

## Revision 11c — matched portable market detail asset kit
Uses the actual V11b.2 market bench placement audit, not a new scene or terrain build. Two glTF documents share one geometry.bin, identical transforms, positions/normals and selected IDs; control uses vertex color, PBR applies existing bark/endgrain/dry-leaf textures only to refined variants. Both use the UV-ready geometry for those variants (cap vertices duplicated, same triangles). Local origin is the exported market bench x/z and sampled ground Y, recorded in extras; consumers must restore this origin relative to their scene. No terrain, light, camera, physics, roads, native scene or runtime ownership. Geometry shared by exact kind/seed/LOD/refined key; 215 nodes, 46 unique meshes, 9,596 submitted triangles, 3,937 unique triangles, 2,641 unique vertices, 163,572 raw shared buffer bytes. Five instances use textured refined variants; other materials unchanged, so this is a narrowly scoped material comparison, not a finished visual overhaul. PBR references nine existing PNGs in ../m35-textured-detail/. No new texture duplication.
Actual generated files: [kit](../../data/art-manifest/m35-market-bench-kit/). Commit ec4fc5a8 publishes control.gltf, pbr.gltf, geometry.bin and metrics.json; first publish attempt failed, retried on fresh branch head successfully. In-memory numerical audit: 20,882 checks of matched transforms, accessor ranges/alignment, indices and triangle counts; max Float64 reconstruction error 5.68e-14m using decoded float32 vertices (not native importer precision). Added Node regression fixture, but exact fixture re-run and post-publish file round-trip were blocked by tool-call limit. No Khronos/Godot importer, rendered A/B image, device FPS or RAM measurements. Existing diagnostic mask and missing road limitations remain.
### Intake
- P0 M3.8/QA: import each glTF separately into the same isolated authorized scene, restore worldOrigin, use the same camera/exposure/lighting, compare close crops of the five textured instances and frame timing. Do not load both at once; 215 nodes are not guaranteed native batching.
- P0 WORLD: authoritative road and water masks; reconcile benchmark contract version. P0 LEAD: retain WD-4 until device gate and full Node/Khronos validation; route to HANDOFF. No merge/deployment.

## Revision 11c.2 — full material coverage of the market benchmark kit

Independent asset-only extension of V11c. Three new original repeating 64px PBR material families (limestone, dry pine needle, leaf fragment), nine PNG maps, existing bark and refined leaf/endgrain maps reused. All 215 selected placements now have a textured variant, including mixed clusters whose children are assigned their own material families. 43 non-refined unique meshes use dominant-face planar projection with per-triangle duplicated vertices, original smoothed normals and explicit orthogonal tangents. This is a diagnostic fallback, not authored botanical/wood grain UVs or seamless triplanar blending; projection discontinuities, grain orientation and shading at face boundaries need visual inspection. No change to triangle coordinates, winding, placement matrices, terrain-fit or total count. Both new control/PBR documents share the same grouped primitive geometry and culling policy; control uses vertex colors, PBR textures replace old colors. No claim of same vertex layout or material submissions as V11c.

| Metric | V11c | V11c.2 |
|---|---:|---:|
| Selected objects | 215 | 215 |
| Textured objects | 5 | 215 |
| Unique meshes | 46 | 46 |
| Submitted triangles | 9596 | 9596 |
| Shared raw geometry buffer | 163572 bytes | 514200 bytes before splitting |
| Additional texture payload | 0 | 148683 bytes |

V11c.2 has 219 candidate primitive submissions (not measured draw calls), 5,655 projected vertices in addition to original retained buffer data; some old accessors are unused. The shared buffer is 3.14x the previous size, a material memory tradeoff, not optimization. Initial large-file publication failed; split at buffer-view boundaries into four files of 149738/149932/149968/64560 bytes, total 514198 bytes (two trailing alignment bytes omitted). Verified all 514,164 referenced buffer-view bytes exactly match pre-split data. All four buffers, two glTFs, nine new maps and metrics are published in [market full kit](../../data/art-manifest/m35-market-full-kit/). Existing nine PNGs referenced from sibling m35-textured-detail; keep relative directories when importing. [Actual texture contact sheet](../shots/m35-v11c2-map-board.png) shows rows limestone, needle, leaf fragment; columns albedo, normal, ORM; no scene rendering. Numerical V8 audit: 36,560 checks including exact oriented Float32 triangle coordinate multisets, shared accessor identities, normalized orthogonal tangent frames, nonmetallic/normal map bounds and submitted count. No independent glTF validator, native importer, Node CI, post-publish binary readback, rendered scene A/B, physical Apple performance or road-mask acceptance. 
### Intake
- P0 ART: reduce projected vertex duplication/unused buffers with indexed UV charts, continuous grain orientation on root/twig and needle silhouettes; compare native close-ups, not just texture swatches.
- P0 QA/M3.8: import control and PBR separately at identical worldOrigin/camera/lighting; confirm every external texture and split geometry buffer loads, inspect normal orientation and projection seams. Measure actual submissions, RAM, GPU frame times and thermal behavior. 
- P0 WORLD/LEAD: authoritative road masks, benchmark version and WD-4 device acceptance still gated. No runtime changes, merge or deployment.

## Revision 10.14-ART — worldwide natural-region direction and portable flora kit

User direction explicitly expands visual inspiration beyond Florida to worldwide nature. Retain Florida as one regional reference, not a limit on the game world. These six artist-authored study profiles are NOT authoritative biome IDs, actual geographic ranges, ecological inventories, or an approved world map. New original low/near mesh families: fan palm, broadleaf plant, heather-like shrub, conifer sapling, agave-like rosette, tussock. Meter-scale color/UV/flex geometry. Stems are uncapped open tubes and leaf intersections are separate geometry; no scanned material, species-level botanical accuracy, mature canopy, weather animation or collision contract.

| Family | Near triangles | Low triangles |
|---|---:|---:|
| Fan palm | 696 | 162 |
| Broadleaf | 244 | 80 |
| Heather | 396 | 70 |
| Conifer sapling | 1692 | 200 |
| Agave | 264 | 70 |
| Tussock | 224 | 54 |

Six distinct regional recipes use deterministic separated grid slots and explicit triangle caps; default 12 objects per study. Tropical forest 1262 tris, temperate woodland 1108, boreal forest 1718, arid scrub 760, alpine meadow 728, coastal subtropical 1056 (seed42). Low geometry only in patches, synthetic flat ground; no trail/water/exclusion integration. Species palettes are artist choices, not assertions about real co-occurrence or climate. No complete regional ecosystem or production biome implemented.

Actual CPU evidence: [six family close-ups](../shots/m35-v1014-art-families.svg) and [six region plots](../shots/m35-v1014-art-regions.svg), seed42, 176px panels, fixed orthographic lighting, planar shadows, vertex colors. Region plots deliberately sparse, clipped plot edges in some views; not an artistic quality pass. Close-ups reveal visibly low-poly leaves and simplified young conifers. No native screenshots. Portable [12-mesh glTF kit](../../data/art-manifest/m35-global-flora.gltf) contains 4710 vertices, 4152 triangles and 250992 geometry bytes, POSITION/NORMAL/TEXCOORD_0/COLOR_0 and custom _FLEX metadata, one double-sided nonmetallic material; no runtime wind, texture binding, tangent data or independent glTF validator run.

Exact final source V8 regression bodies executed: geometry/recipes 2 cases, 148432 assertions (384 mesh variants, 288 profile/seed/cap combinations); export 1 case, 59678 assertions (binary source attribute/index round trips and unit normals). Total 208110 assertions across 3 cases, not Node CI. First attempted write conflicted with concurrent branch update (409); refreshed paths, rebuilt/retested final source and saved without force overwrite.

```sh
node --test data/art-manifest/m35-global-flora.test.mjs data/art-manifest/m35-global-flora-gltf.test.mjs
node --input-type=module -e 'import {floraBoard} from "./data/art-manifest/m35-global-flora-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-flora.svg",floraBoard(176,42,"families").svg)'
```

### V10.14-ART suggestions intake
- P0 ART: establish global visual library, regional ecology and scale references before multiplying assets. Expand toward temperate autumn and winter, mature conifer/deciduous forests, rainforest layers, savanna, steppe, rocky desert, tundra and alpine snow, mangroves and coast; consider region-specific soils, water, light and weather, not palette swaps. These are proposed directions, not implemented zones.
- P0 ART: next close-up improvement needs mature foliage structure, leaf clustering, proper trunk/branch geometry, material/detail textures, moss, flowers, seasonal states and richer regional compositions. Avoid equating mesh count with quality.
- P0 WORLD/LEAD: coordinate actual biome geography, climate and seasonal systems, canonical placement masks and regional transitions with owners. Do not replace Florida Golden Scene or alter runtime without authorization.
- P0 ART/M3.8: native material and culling checks, physically measured Apple targets, complete Node CI and WD-4 acceptance still outstanding. Preserve existing fallbacks; intake recommendations into HANDOFF. No merge/deploy.

Commits: a0cadc93, 332a4433, b6cf15bd, 8750bf5e, 2c9d83d5, b88b96b2, ba773d13, 0a3539c1.

## Revision 10.15-ART — mature trees, seasonal foliage and matched crown expansion

Independent worldwide nature study after V10.14-ART. Four artist-inspired mature forms: oak, birch, spruce, acacia; meter-scale curved tapered trunk, parent-center branch tubes, twig clusters, explicit pointed folded foliage spray proxies. No scans or species-level botanical accuracy; wood tubes open-ended with overlaps, no fused junctions or collision mesh. Foliage cards are opaque geometric proxies, not individual botanically scaled leaves or alpha-texture cards. Spruce remains visibly sparse, acacia winter leaf drop is a generic artistic preset, not a realistic tropical climate rule. Need regional phenology (including wet/dry seasons) before production use.

Two LODs; reduced branch selection evenly spans trunk height including highest cluster. Shared cluster IDs, coordinates and per-cluster RNG preserve a subset of foliage positions for a common crown mode and season; no proof of temporal LOD stability. Spring/summer/autumn/winter change deterministic retention and color, while trunk/branch vertices and wood indices remain identical within LOD. Spruce retains foliage. No actual snow, falling leaf simulation, weather or calendar changes.

| Form | Near triangles | Low triangles | Near standard visible pixels | Near full visible pixels |
|---|---:|---:|---:|---:|
| Oak | 2598 | 676 | 1727 | 2756 |
| Birch | 2838 | 764 | 1207 | 1877 |
| Spruce | 3318 | 852 | 878 | 1675 |
| Acacia | 2118 | 588 | 1341 | 1954 |

Optional full crown mode symmetrically expands proxy spray dimensions (oak 1.85x, birch 1.75x, spruce 2.7x, acacia 1.55x), not triangle count; may increase projected area, overdraw and intersections. No claim of perf neutrality. Same seed42 orthographic camera/light per comparison, 176px panels, planar hard shadows, vertex colors. Actual CPU [forms/LOD](../shots/m35-v1015-art-forms.svg), [season comparison](../shots/m35-v1015-art-seasons.svg), [standard/full crowns](../shots/m35-v1015-art-crowns.svg). Visual inspection: fuller but low-poly, especially spruce; not a mature forest quality pass or native screenshot.

Final exact V8 regression bodies 3 cases / 1,432,440 assertions: 512 seasonal geometry cases (4 forms ×16 seeds ×2 LODs ×4 seasons), 128 LOD cluster pairs, 1024 crown-mode pairs; indices, finite positions, colors, UV lengths, nondegenerate standard triangles, season-invariant wood, evergreen retention, cluster IDs, full-mode topology/attributes invariance. Independent portable export accessor/normal checks 185,772; total 1,618,212 checks, not Node CI. Full-mode topology preserved, but no exhaustive expanded crown collision/overlap or triangle-area regression. [Portable full-crown summer kit](../../data/art-manifest/m35-mature-trees.gltf): eight meshes, 16,050 vertices, 13,752 triangles, 788,712-byte raw geometry buffer, POSITION/NORMAL/TEXCOORD_0/COLOR_0, seam-combined wood normals, one double-sided vertex-color material. No textures, tangents, actual native glTF validation, shadow map or measured Metal performance.

```sh
node --test data/art-manifest/m35-mature-trees.test.mjs
node --input-type=module -e 'import {matureTreeBoard} from "./data/art-manifest/m35-mature-trees-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-crowns.svg",matureTreeBoard(176,42,"crowns").svg)'
```

### V10.15-ART suggestions intake
- P0 ART: next prioritize true layered crown structure, dense conifer needle sprays with silhouette masks, branching junctions, species-specific bark and leaf/needle textures; compare matched close and distance views, not simply larger opaque leaves.
- P0 ART/WORLD: build mixed-age layered forest patches with canopy, understory and open ground; regional dry/wet and seasonal rules, no assumption all trees lose leaves in winter. Preserve existing M3.5 fallbacks.
- P0 WORLD/M3.8: coordinate canonical placement/geometry revisions and native import, device culling, material/overdraw, shadows and thermal performance; existing WD-4 gates, full Node CI and physical Apple evidence remain open.
- P0 LEAD: review worldwide direction with world/season owners, intake recommendations into shared HANDOFF. No runtime files changed, merge or deployment.

Commits: 42717c5b, 549693ee, 98219c1f, 7f5abfb3, f57ef6ee, 15083186, 9ace70f7, 92707f88, 26eb98d4, 3dd0189d, 2bc5b7d8, f775558d, c00c4121, 9f9a2e59.

## Revision 10.16-ART — layered alpha-masked crowns and needle sprays

Independent art tranche. Original procedural RGBA crown atlas per oak, birch, spruce and acacia; broadleaf ellipses or narrow needle ellipses, stochastic retention, color variation and vein modulation. RGB in transparent pixels has plausible base color, not full nearest-neighbor edge dilation. Leaf silhouette sprites are stylized, not scanned, botanically accurate or actual PBR normal maps. Spring/autumn retention is per shared atlas, winter leafless except spruce. Acacia seasons still generic art presets. Original wood from V10.15 retained. Layered folded cards replace opaque leaf proxies, with spruce groups sampled along primary branches. No fused branches, snow, falling leaves, mature forest scene or runtime wind. Radius and height recalculated for new geometry; no continuous collision/overlap proof.

Initial spruce alpha trial reduced visible coverage 2676 to 1417 pixels. Widened needle silhouettes and layered card dimensions, adjusted downward inclination, then retested. Final matched 224px orthographic CPU board, seed42, same camera/light, nearest atlas sampling with alpha threshold 128 and alpha-tested projected planar shadows:

| Form | Prior full tris | Layered tris | Prior visible pixels | Layered visible pixels |
|---|---:|---:|---:|---:|
| Oak | 2598 | 2118 | 4453 | 5296 |
| Birch | 2838 | 2310 | 3022 | 3760 |
| Spruce | 3318 | 2642 | 2676 | 3921 |
| Acacia | 2118 | 1734 | 3146 | 4256 |

Total 10872 to 8804 triangles (-19.02%). Pixel coverage is specific to one pose/angle and not a quality score. Higher projected foliage area and alpha test may increase fragment cost and shadow work despite fewer triangles. Final [comparison](../shots/m35-v1016-art-crowns-refined.svg), [initial comparison](../shots/m35-v1016-art-crowns.svg). Visual inspection: conifer silhouette improved substantially but still stylized, branch-tier gaps and broadleaf repetitions visible. No native capture.

Final exact V8 regression bodies 3 cases / 1,261,312 checks, including 256 seasonal mesh cases (4 forms x16 seeds x2 LODs x2 seasons), 24 atlas parameter cases, 256 bounds variants. Independent portable export checks 74,139 (indices and decoded RGBA including alpha, material bindings). Total 1,335,451 checks, not Node CI. Portable [low-detail summer kit](../../data/art-manifest/m35-layered-crowns-64.gltf), four meshes, eight primitives, 2772 triangles, 176616-byte geometry buffer, four embedded 64px RGBA PNGs, five materials including four alpha MASK materials (cutoff .5). Linear non-mip sampler in sample; no texture compression or native glTF validation. PNG uses stored DEFLATE, no production compression; manual round trip not independent external PNG validator. Source exporter supports different resolution/LOD. Wood vertex colors, no bark texture yet; no normal/ORM textures or tangents for these crowns. No device timing claims.

```sh
node --test data/art-manifest/m35-layered-crowns.test.mjs
node --input-type=module -e 'import {layeredCrownBoard} from "./data/art-manifest/m35-layered-crown-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-layered.svg",layeredCrownBoard(224,42).svg)'
```

### V10.16-ART suggestions intake
- P0 ART: follow up with actual branch structure, more realistic needle/leaf atlas shapes, species-specific bark maps, old/dead wood and mixed-age forest composition. Add close-up evidence and real light under canopy, not simply additional coverage.
- P0 ART/WORLD: compare alpha-preserving mipmaps, compressed texture alternatives, shadow passes, instancing and measured overdraw on native Apple targets; preserve earlier opaque fallback. Verify glTF with independent validator and Godot import.
- P0 WORLD/LEAD: coordinate mixed-age forest and world climate with canonical terrain/biome owners. WD-4, Node CI, physical device validation and shared HANDOFF intake remain open. No runtime changes, merge or deployment.

Commits: b589610f, 3a91c9b8, eb99a704, 01e5a5b7, 1b7d12c1, 59baf9d1, d84f8c9f, 861b7ee0, 43915a31, f6414b36.

## Revision 10.17-ART — deadwood, species bark and eye-level mixed forest

Independent offline art study. New original fallen log, hollow stump and standing snag, two LODs, separate bark/cut/interior index groups, jagged terminal rings and broken branch stubs. The stump cavity has a geometric wall and floor, not a flat painted hole. Overlapping tubes, distinct UV islands and double-sided preview; no claim of fused manifold, certified outward winding, collision or navmesh. No actual decay simulation. Low versus near changes branch count and ring resolution; no temporal LOD transition proof.

| Asset | Near triangles | Low triangles |
|---|---:|---:|
| Fallen log | 420 | 128 |
| Hollow stump | 308 | 112 |
| Snag | 420 | 128 |

New original periodic bark fields: oak, birch, spruce, acacia and deadwood, each with sRGB albedo, linear tangent-space normal and ORM (metallic zero); 15 generated map types, not source scans. Procedural birch lenticels/scars, vertical fissures, spruce plates and deadwood moss color. Species-inspired approximation only, UV scale not calibrated physically. Maps baked on demand (32–512px), no standalone production textures or native material integration. Scene and close-up renderer sample only bark albedo; normals and ORM generated/tested but not evaluated visually in this tranche.

Mixed forest is a deliberately authored flat-ground perspective study, not a Golden Scene placement or real forest inventory. Camera eye 1.68m, same camera, light and 13 main tree positions and mesh recipes across both modes; mixed ages represented by scale .40–1.22 only, not actual age-dependent anatomy. Mixed adds 4 deadwood objects and 24 low understory plants. No collision, overlap or authoritative terrain/water/trail mask validation. Triangles exclude ground. Uniform 13 objects/12400 triangles; mixed 41/16184 (+30.52% geometry, +215.38% placements). Actual CPU [eye-level comparison](../shots/m35-v1017-art-forest.svg) at 352x216 per panel, seed42: visible tree/deadwood/understory pixels 29653/0/0 versus 27149/5210/797; total object-visible pixels 29653 versus 33156. Planar alpha-tested ground shadow pixels 17371 versus 17465. Simple perspective-correct raster, distance fog, procedural flat ground, face lighting, nearest texture sampling, hard ground shadows only. No near-plane clipping (triangles crossing near plane omitted); no self/canopy shadows, realistic volumetric scattering or actual game renderer. [Metrics](../shots/m35-v1017-art-forest.json). Visual inspection: recognizable birch and mixed-scale woodland, but still sparse, flat, polygonal and not an art acceptance pass.

Actual [deadwood close-ups](../shots/m35-v1017-art-deadwood.svg), six 224px panels, matched camera per form, bark albedo and projected planar shadows. The hollow stump cavity is visible; rim and low-poly surfaces remain stylized, exposed wood uses vertex color, not endgrain maps. No photorealism claim.

Exact V8 test bodies: deadwood 1 case / 101120 assertions (192 variants, deterministic arrays, UV length, seam coincidence, valid indices, nondegenerate triangles, cavity checks); bark 1 case / 62725 assertions (periodicity, deterministic maps, channel validity); mixed forest 1 case / 144 assertions (16 seeds, same tree placement, counts and source triangle budget). Total 163989 checks, not Node CI. No independent glTF/native Godot/Metal/device profiling in this tranche.

```sh
node --test data/art-manifest/m35-deadwood.test.mjs data/art-manifest/m35-species-bark.test.mjs data/art-manifest/m35-mixed-forest.test.mjs
node --input-type=module -e 'import {mixedForestBoard} from "./data/art-manifest/m35-mixed-forest-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-forest.svg",mixedForestBoard(352,216,42).svg)'
node --input-type=module -e 'import {deadwoodBoard} from "./data/art-manifest/m35-deadwood-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-deadwood.svg",deadwoodBoard(224,42).svg)'
```

### V10.17-ART suggestions intake
- P0 ART: next address the flat barren ground and insufficient canopy depth in eye-level preview. Layer terrain contours, leaf litter, roots, grass, moss and irregular edge transitions; use species bark normal/ORM and endgrain, improve stump/branch silhouette and actual age-dependent tree anatomy.
- P0 ART/WORLD: compare a dense layered forest and distinct global landscape studies (boreal, temperate, tropical, arid) at matched player-height cameras; coordinate canonical biome rules, trail/terrain masks, collision and regional weather with owners.
- P0 WORLD/M3.8: actual native import and shadow/alpha overdraw, texture memory, batching and physical iPhone/M2 timing; full Node CI, WD-4 and shared HANDOFF intake remain open. No runtime changes, merge or deployment.

Commits: ab4ca922, 6560d2de, 65310a15, 7a06cce1, 2ef77ed7, 2bd1caaf, 62bc02f8, 92d6153d, 95a1b66b, 65c50680, c9724f91.

## Revision 10.18-ART — relief, ground cover and material/light studies

Independent offline art study, not canonical WORLD terrain or a native game scene. Analytic continuous heightfield, slope normals, curved trail mask, world-space leaf silhouettes and moss layer. Terrain sampled on 81 x 129 grid across x=-10..10m and z=0..32m at .25m spacing: min -.69708m, max .77332m, range 1.47040m, maximum sampled slope 19.244 degrees. 2012 sampled leaf masks >.5 and 1463 moss masks >.25 (can overlap); zero violations of complete suppression where trail mask=1. Counts are sampled field values, not unique render coverage. Ray marcher uses conservative global slope bound .85, 1mm hit tolerance, finite horizon and iteration cap; can miss grazing rays and does not model terrain meshes or authoritative collision.

The 41-object V10.17 mixed scene is retained exactly as the base recipe. New deterministic trail-edge placement uses existing reduced living roots, tussocks and broadleaf plants, radius-based clearance and partial same-layer footprint separation. Seed42 adds 16 roots, 88 tussocks, 18 broadleaf objects: 122 added, 163 total. Geometry 16184 to 24776 source triangles (+53.09%), ground analytically sampled and excluded from triangle count. No claim of no cross-family collisions, terrain fit for all original trees/logs, physical root cap clearance, or runtime allocation. Preview anchors original placements at center terrain heights and follows terrain per vertex for roots; this is not the validated V10.9-ART drape adapter, so no production adoption. No stone groups added in this pass.

Actual [matched relief comparison](../shots/m35-v1018-art-relief.svg) 352x216 per panel, seed42, same eye height 1.68m and light direction. Flat control retains mixed objects. Relief uses conservative ray intersections and approximate vertex-projected shadows on curved ground with 3x3 screen-space filtering; no self shadows, occlusion from intervening objects on shadow rays, near-plane clipping or physically simulated scattering. Ground-visible rays 32384/32638 before objects; visible tree/deadwood/understory/root pixels 27149/5210/797/0 versus 26958/5818/1746/194. Low understory visible pixels +119.07%, but not a visual quality score. [Metrics](../shots/m35-v1018-art-relief.json).

Second [same-geometry material/light comparison](../shots/m35-v1018-art-light.svg) uses identical 163 objects and 24776 triangles in both panels. Reuses V7+ mip-filtered world materials (loam and trail clay) and approximate normal/AO lighting, procedural litter/moss overlays, reduced distance haze and stronger diffuse/shadow contrast; not a full PBR BRDF. Species bark remains albedo-only in this preview. All visible category pixel counts match exactly. Visual inspection: warmer and more distinct trail, less washed-out foliage, but still sparse and visibly low-poly; harsh texture repetition/aliasing and simplified canopy remain. No artistic acceptance or claim of matching BDO/RDR2.

Exact V8 test bodies: terrain 2 cases / 34436 assertions (10449 field samples, 512 downward rays, bounds and masks); scene 1 case / 2126 assertions (16 seeds, preservation, deterministic placement, trail clearance and cap). Total 36562 checks, not Node CI. Render outputs executed from fetched source with stripped import/export wrappers; no independent native renderer or actual Apple timing.

```sh
node --test data/art-manifest/m35-forest-relief.test.mjs data/art-manifest/m35-relief-forest-scene.test.mjs
node --input-type=module -e 'import {reliefForestBoard} from "./data/art-manifest/m35-relief-forest-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-relief.svg",reliefForestBoard(352,216,42).svg)'
node --input-type=module -e 'import {forestLightBoard} from "./data/art-manifest/m35-forest-light-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-light.svg",forestLightBoard(352,216,42).svg)'
```

### V10.18-ART suggestions intake
- P0 ART: prioritize broad visual improvement rather than more object count. Build richer layered silhouettes and more continuous forest floor, introduce rock outcrops and distant canopy; fix texture aliasing, realistic bark/endgrain and shadow depth. Preserve earlier controls.
- P0 ART/WORLD: separate boreal, tropical, temperate and savanna perspective studies (not completed in V10.18), with different vegetation, terrain and weather, not palette swaps. Coordinate authoritative biome and collision interfaces before production placement.
- P0 WORLD/M3.8: use validated terrain/root adapter, verify native Godot/Metal import, mip/alpha overdraw, batching, memory/thermal/frame time on target Apple devices. Full Node CI, WD-4 and shared HANDOFF intake remain open. No runtime changes, merge or deployment.

Commits: 3750ef23, 99e02c1e, 405c9f34, 697b6031, 26a77896, eb08f462, 2aab8641, 6293f181, 85fb4b98.

## Revision 10.19-ART — four worldwide player-height landscape studies

Independent offline regional art work, not canonical WORLD biome IDs, geography, or production placement. Four artist-authored profiles: tropical (scaled oak-like broad canopy proxy, fan palms/broadleaf understory), boreal (spruce/birch, saplings/heather/tussock, mossy stone and gravel), savanna (sparse acacia and dry tussocks), temperate (autumn oak/birch, heather/broadleaf/tussocks). Tropical canopy is reused temperate oak geometry, NOT new tropical species anatomy. Region-specific analytic terrain, trail width/curvature, ground material IDs, cover, atmosphere and light. Region placement uses deterministic seeded candidates, source triangle cap 43000, conservative trail-center clearance using low tree vertices and full other asset radius, partial same-family spacing. No cross-family overlap guarantee, actual terrain collision, validated log fit, ecology, traversal, water, seasonal simulation or native world mapping. Upper canopy may overhang trail. Ground geometry not included in cap. Quotas are targets, not guarantees (tropical plant target 150 not achieved; boreal standard plant target 90 not achieved).

Actual [standard four-region board](../shots/m35-v1019-art-regions.svg) and [foreground/ridge variant](../shots/m35-v1019-art-regions-foreground.svg), 320x192 pixels per region, seed42, shared eye height 1.68m and camera lens, different terrain, palette and light per region. CPU perspective-correct raster, alpha mask, approximate vertex-projected terrain shadows, filtered ground base/normal/AO, bark albedo and distance haze. No full BRDF, near-plane clipping, self-shadowing, volumetric light, or native screenshot. Foreground variant prioritizes candidate placements near camera, uses low plant meshes in the prioritized candidates, leaves tree/rock/deadwood records identical, adds two analytic painted distant ridge silhouettes to sky rays only (not traversable terrain, geometry or shadows).

| Region | Standard objects / triangles | Foreground objects / triangles | Standard visible understory px | Foreground visible understory px |
|---|---:|---:|---:|---:|
| Tropical | 102 / 33622 | 99 / 31042 | 5085 | 3120 |
| Boreal | 147 / 42994 | 152 / 42810 | 3681 | 4649 |
| Savanna | 200 / 17548 | 200 / 17548 | 1506 | 2914 |
| Temperate | 162 / 35306 | 162 / 34150 | 1236 | 1730 |

Standard compositions: tree/understory/rock/deadwood 23/66/10/3 tropical, 29/85/28/5 boreal, 7/180/12/1 savanna, 20/120/18/4 temperate. Foreground understory count 63/90/180/120 respectively. Near (<10m depth-coordinate) understory counts standard 17/17/33/29, foreground 19/45/66/50. Tropical visible coverage worsens (-38.64%) despite additional nearby candidates; retain standard tropical as current art candidate, foreground for other three (+26.30% boreal, +93.49% savanna, +39.97% temperate). This is a provisional visual choice, not a native quality or performance gate. Pixel coverage is measured one camera/seed, not an artistic quality score. Both boards preserved. [Standard metrics](../shots/m35-v1019-art-regions.json), [foreground metrics](../shots/m35-v1019-art-regions-foreground.json).

Visual inspection: regions distinguishable, but simplified tree silhouettes, sparse ground cover, abrupt horizon and repeating texture detail remain; ridge layer improves depth but is a stylized backdrop. No BDO/RDR2 quality claim. Real tropical canopy, conifer architecture, continuous savanna grass carpet and dense autumn ground cover needed.

Final exact V8 test bodies: 3 cases / 45802 assertions, including 32 region/seed standard compositions, 32 foreground pairs, 10004 terrain samples and 256 downward rays, mask/normal validity, deterministic placement, cap and large scenery preservation. No full Node CI or native engine/device execution.

```sh
node --test data/art-manifest/m35-regional-landscapes.test.mjs
node --input-type=module -e 'import {regionalBoard} from "./data/art-manifest/m35-regional-landscapes-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-regions.svg",regionalBoard(320,192,42,"foreground").svg)'
```

### V10.19-ART suggestions intake
- P0 ART: improve silhouettes and continuous ground coverage rather than adding arbitrary counts; actual tropical tree forms with buttress roots and vine layers, savanna grass carpet, spruce crown structure and autumn forest litter. Keep matched camera controls and separate regional material/lighting decisions.
- P0 ART/WORLD: replace painted ridge placeholders with actual bounded terrain and distant canopy/rock LODs after coordinating canonical world owner. Improve foreground placement using visibility/occlusion checks across multiple player cameras, no duplication of runtime streaming work.
- P0 WORLD/M3.8/LEAD: agree authoritative biome/season and terrain interfaces, import chosen art assets in Godot, measure actual alpha overdraw, draw calls, memory/frame time on physical iPhone and M2, run full Node CI and WD-4 gates. Intake into shared HANDOFF. No runtime changes, merge or deployment.

Commits: e70676ae, 83c258db, faad8b83, ac8f4ae7, ff817a02, 6685a12a, 32ee2b64, 425bc273, 91072367, 00e05a1e.

## Revision 10.20-ART — tropical buttress anatomy and placement study

Independent tropical art prototype following V10.19. New original tropical-inspired tree (not a botanically identified species): tapered trunk with four radial basal buttress lobes integrated into ring geometry, branching canopy with folded alpha cards, hanging vine tubes from actual branch centerline endpoints. Phase-aligned ring sampling retains all four root peaks in both LODs; initial sampled mesh failed footprint check and was revised before commit. Near/low triangles 2664/760; seed42 height 15.171/15.148m, lower local radial footprint 1.717m both, primary branches 8/6, vines 4/3. Overlapping open tubes, no sealed collision mesh, actual roots not terrain-draped, no fused branch junctions, physical wind or verified vine attachment across deformation. Existing oak alpha atlas and bark albedo deliberately reused as temporary material proxies; no new texture sets. Vine tubes currently share bark material group in preview. Crown LOD random ordering not fully stable.

Matched replacement preserves original position/scale/seed/yaw and non-tree records, rejects enlarged footprints violating trail, tree spacing or triangle cap. Seed42 5/23 replacements, 1 trail rejection and 17 spacing rejections; 33622 to 35428 triangles, 102 objects in both. Across 16 seeds, 0–5 accepted replacements; seeds48 and51 accept none. Original assumption every scene would support replacement failed, so explicit fallback and rejection accounting retained. Replanting uses bounded greedy outward/longitudinal slot search, lower radial footprints including scaled vertices below 1.8m, tree spacing, trail clearance and conservative rock/deadwood disk exclusion; understory overlap permitted. Retains all non-tree placements and original candidate tree scales/seeds/yaws, can omit rejected trees. Seed42 20/23 trees replaced, 3 omitted, 99 objects/35584 triangles, maximum displacement 8.746m. Across 16 seeds 17–21 of 23 trees fit. No canonical terrain, global optimization, full geometry collision, ground/root fit, log fit, crown overlap, navigation or runtime performance proof. Study cap 43000 excludes analytic ground.

Actual [three-way eye-level CPU board](../shots/m35-v1020-art-tropical.svg), seed42, 320x192 per panel, same terrain, eye 1.68m, lens and light:
| Variant | Objects | Source triangles | New trees | Visible tree pixels | Visible understory pixels |
|---|---:|---:|---:|---:|---:|
| V10.19 control | 102 | 33622 | 0 | 33717 | 5085 |
| Matched slots | 102 | 35428 | 5 | 36003 | 4837 |
| Replanted | 99 | 35584 | 20 | 27132 | 5391 |

Replanted trees occupy less screen area (-19.53%) and reveal more understory (+6.02%) relative to control; not a quality score. Visible root flares and vines differentiate silhouette, but polygonal roots may float/clip on slope because center-height anchoring remains a preview approximation; canopy gaps, generic bark, repeating broadleaf atlas, low resolution and fog remain. No artistic acceptance or game capture. [Matched slot trials](../shots/m35-v1020-art-slots.json), [replant trials](../shots/m35-v1020-art-replant.json), [render diagnostics](../shots/m35-v1020-art-tropical.json).

Executed exact V8 test bodies 3 cases / 242031 assertions: 227520 geometry assertions (64 mesh variants) and 14511 final scene assertions (16 matched and 16 replanted seeds, deterministic layouts, guard/rejection accounting and caps). Full Node CI/native import/Metal/device performance not run.

```sh
node --test data/art-manifest/m35-tropical-tree.test.mjs data/art-manifest/m35-tropical-scene.test.mjs
node --input-type=module -e 'import {tropicalBoard} from "./data/art-manifest/m35-tropical-preview.mjs"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/m35-tropical.svg",tropicalBoard(320,192,42).svg)'
```

### V10.20-ART suggestions intake
- P0 ART: improve root-fin topology and terrain fitting (reuse validated datum/drape ideas; do not blindly lift base), distinctive tropical leaf/bark textures, smoother vine attachment and close-up evidence. Keep V10.19 fallback and both placement controls.
- P0 ART: next independent global art blocks: continuous savanna grass cover, better spruce architecture, actual mountain terrain and water-edge studies. These were not completed in this tranche.
- P0 WORLD/M3.8/LEAD: coordinate canonical terrain and placement/collision interfaces before adoption. Native Godot import, Metal, measured Apple performance, Node CI and WD-4 remain open. Shared HANDOFF not edited; intake recommendations here. No merge/deployment/runtime changes.

Commits: 448e7640, 20f2845b, 5e17d9c9, af8ecbc9, 76c0e0d4, 11bc5084, 5388e63b, a1496371, e48af01e, 831e513f, 808978dc.
