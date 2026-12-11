# FAUNA-03A — connected UV charts and mobile vertex cost
Base FAUNA-02 A–F pin 686a8e938b4d5035a92e7be47473d4031f011daf, PR #886. Additive only. Existing FAUNA-02 sources unchanged; this is an optional candidate export path, not production integration.

## Implementation
Deterministic connected triangle chart growth (max 32 faces, normal threshold .60), reject folded projections and positive-area overlaps; uniform physical texel density, shelf packing, 8 px near / 4 px mid gutter (previous 2 px), shared chart vertices and tangent basis, same source face order, isolated chart dilation. Keep exact geometry, skin, rig, existing animation exporters. BaseColor, normal and roughness maps remain at 1024² near / 512² mid. All six default atlas and glTF documents generated. Same three maps and one primitive. New default export uses no mip filtering, same as old. No GPU or texture-residency reduction claimed. No runtime edits.

| Species/tier | Old render vertices | New | Triangles unchanged | Charts | Old/new color MAE (8-bit sRGB) | Vertex stream bytes saved |
|---|---:|---:|---:|---:|---:|---:|
| Deer near | 4224 | 1366 | 1408 | 87 | .276/.317 | 240072 |
| Deer mid | 3648 | 1199 | 1216 | 80 | .576/.853 | 205716 |
| Boar near | 3324 | 1124 | 1108 | 87 | .493/.850 | 184800 |
| Boar mid | 3012 | 1045 | 1004 | 89 | 2.215/1.905 | 165228 |
| Raccoon near | 3708 | 1225 | 1236 | 88 | .632/.270 | 208572 |
| Raccoon mid | 3132 | 1026 | 1044 | 73 | .554/.696 | 176904 |
Total render vertices 21048 → 6985 (-66.81%); 1,181,292 fewer bytes in uncompressed vertex streams at 84 bytes per exported vertex, summed across six alternative assets (not measured simultaneous GPU residency). Index/clip streams and texture dimensions unchanged. Near glTF binary buffers: deer 610184, boar 309640, raccoon 408988 bytes (excluding PNGs).

## Evidence and limits
Exact source V8 adapters: six chart-pair audits, 62,982 assertions, 28,064 material/ownership sample points, zero raster interior overlap pixels and zero foreign chart footprints at base bilinear and level 1 in sampled points. Level 2: 26 failures for boar mid; levels 3/4 more widespread. Model of aligned box-reduction footprint only, not native GPU filtering. Keep no-mip sampler for now. Small faces with no pixel-center raster hit: deer mid 3, boar near 13/mid 21, raccoon mid 1. Chart dilation/centroid fallback fills texels, but local fidelity can decline. Color MAE worsens in four of six cases; max errors and roughness metrics available via audit. No claim of visual parity, production unwrap, or full mip-safe atlas. Actual render vertex streams preserve exact source indices, weights, joints, positions, normals and rig; tangent unit and orthogonality checked. All six in-memory glTF documents generated separately with expected position counts, triangle indices, 3 images, 10/6/7 clips and no-mip filter. No external validation, Node CLI/filesystem/zlib, native playback, FPS or hardware measurements executed. Prior exact A–F pin preserved.

[Actual source atlas comparison](FAUNA-03A-UV-COMPARISON.svg) shows deer near base color/normal thumbnails (identical downsample); not model render.
 
## Reproduce
`node data/art-manifest/fauna03-cli.mjs audit`
`node data/art-manifest/fauna03-cli.mjs export /tmp/tf-fauna03`

## HANDOFF intake
2026-12-09 | ART FAUNA-03A | Suggestions: (1) P1 FAUNA-03B improve mip isolation (chart-aligned packing, per-chart mip generation or texture arrays) and allocate additional texel density to dental/face charts; compare surface normal errors and actual screenshots; (2) P1 distant geometry and animation LOD plus shared palette/residency policy, no runtime until gate; (3) P0 independent ASSET-QA delta after pinned original scope, compare native import and actual device costs; (4) LEAD append once to registry. No merge/deploy. 
