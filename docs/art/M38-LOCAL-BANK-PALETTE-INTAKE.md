# M38-NATIVE-03E — local bank vertex-colour refinement
Claim #941. Parent #980 at 5a1bcf772abea6bd7dff1cb4c00b9c0c40088501. WORLD M1d immutable 939c391d9763337245ef592cca4b5871f2644520. No response or authoritative hydrology correction observed at inspection. All source gaps retained.

## Actual change
Previous terrain vertex colour uses hard global lake-height thresholds: a vertex below waterLevel+.6 is sand regardless of nearby water. Slope thresholds also switch abruptly. New local-bank-palette.mjs replaces that with smooth grass/soil/stone blends and a bank blend based on nearest actual water triangle in XZ, with distance taper (1–6m) and vertical fade (.45–2.2m above local water). Local mud-to-sand blend follows elevation relative to that water. Uses spatial bins of triangle bounds expanded by 6m, nearest planar triangle point and interpolated surface height, not approximate centreline width or a new hydrology model. Candidate linear Float32 vertex colours only, no changes to position/normal/UV/index, material definitions, water mesh, physics or source WORLD. No M3.5 PBR texture work duplicated. Existing receipt and minimal review snapshot deliberately unchanged; this is a separately reviewed appearance variant. Apply via applyBankPalette on single terrainReviewGltf output; not wired into canonical combined exporter. If accepted, WORLD/LEAD agree a new package/receipt and per-block mapping.

## Actual evidence
Rebuilt exact pinned canonical geometry in V8: meta d28b8cad21229e87efb2e105cddf26d620e64cb3, height 3cb0be5ad53dcec208b1960348be7dab486a920e, map 566090decf33fca3904b9d5405588c851125fda9. Terrain 32,397 vertices / 63,792 triangles, water 18,802 triangles. 328 old sand-coloured vertices have no water within 6m. 8,785 vertices receive nonnegligible bank blend (>0.001); 32,397 vertices change colour because dry palette/slope transitions also change. 291,584 actual V8 assertions: baseline Float32 colour equals prior exporter, candidate decoded colour matches intended value, range, all non-colour buffers and node/accessor/material metadata identical; two raster invariance checks.

Actual orthographic RGB software rasters render the original and new linear vertex colours under identical simple diffuse lighting and sRGB display transfer, exact same triangles and highest-Y depth test. Left old, right candidate. No PBR/texture, native reflections or shadows.
| View | Water pixels | Changed dry pixels | Changed water pixels | Depth/coverage changes |
|---|---:|---:|---:|---:|
| 500m overview, 220x220 each | 4303 | 44089 | 0 | 0 |
| 80m ford, 160x160 each | 4306 | 21294 | 0 | 0 |
No uncovered terrain pixels. PNGs inspected; bank colour follows shoreline more closely, large unrelated rectangular sand patches disappear, smoother boundaries. Still flat diffuse appearance, not actual game screenshots or professional PBR acceptance. The five pre-existing source river breaks remain; do not hide with paint or artificially lift water.

Images: local-bank-overview.png (444x220, blob 5be148d1f1d02da1bbf68a33fbeb36859a1dd362), local-bank-ford.png (324x160, blob 512112013ee6007e5ce21a6cd9d404436fac5d39).

## Handoff and limits
Review candidate with M3.5 and WORLD; do not replace approved PBR textures or baseline silently. Native QA E/F should compare old/new terrain palette in identical actual Godot frames (same geometry, water, lighting, renderer); verify vertex-colour transfer, land material blending, camera closeup, and colour continuity under different light. Only after approval integrate as explicit separate appearance version and regenerate pinned receipts. No native engine run, device performance, WD-4, source hydrology change, main edit or deploy. LEAD append intake once. 03E visual diagnostic and candidate prepared, native visual acceptance still pending.
