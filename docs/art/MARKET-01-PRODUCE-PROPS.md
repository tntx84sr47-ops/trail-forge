# MARKET-01 — market produce crate, portable ART study

Base: 630f60cca861452500f6abc85951cbc75212a54e. Scope claim: #375 comment 7541614234. P1 independent art, not a replacement for ASSET-QA-01 or WD-4. Original procedural source, no third-party inputs. No runtime, market prices, inventory, collision, scene placement or shared hot files changed.

## Delivery
`data/art-market/market01/market-crate.mjs` builds two self-contained glTF 2.0 files in meters, +Y up, with ground-centered origin, 13 individually shaped potatoes, slatted timber, raised display insert and nail heads. Color variation is vertex color (linear), not a photographic texture or normal map. LOD1 preserves major silhouettes and omits nail heads. Proposed LOD1 switch 12 m, not a measured runtime threshold.

| Metric | Initial LOD0 | Revised LOD0 | Revised LOD1 |
|---|---:|---:|---:|
| Triangles | 4972 | 3928 | 744 |
| Vertices | 3940 | 3172 | 812 |
| Raw buffer bytes | 171672 | 137760 | 33696 |
| Material primitives | 3 | 3 | 2 |

Dimensions approximately 0.64 × 0.449 × 0.51 m. LOD1 triangle reduction vs revised LOD0: 81.06%. No FPS, GPU memory or draw-call claim. Material primitives are not measured draw calls. The 3928-triangle near asset is a study, not an approved mobile production budget; use instance counts and profiling to decide if more decimation is required.

## Checks and review
Source core executed in JS for both LODs, repeated LOD0 byte-equivalence checked; attributes finite, normals unit-length, indices in bounds, positive outward Float32 faces, ground origin and bounds. Exact results in `audit.json`. Node CLI, Khronos validator, Godot import, actual rendered comparisons, UV texture inspection, potato contact/interpenetration review and iPhone/Mac performance NOT run. Geometry source currently has no UVs or PBR textures; use vertex colors as a baseline, not final photorealism.

Reproduce from the directory with `node market-crate.mjs`; compare file contents, then run the project QA glTF workflow. Capture fixed 3/4, eye-level and low angle on a neutral background, then matched Golden Scene lighting. Verify slat gaps and produce support, material colors, LOD popping, and device cost. No native scene assembly before approved gate.

Suggestions: (1) P1 ART: reduce nail primitive via atlas/vertex tint if profiling calls for it; improve wood and produce UV/textures on evidence. (2) P1 QA: validate the actual files, contact/occlusion and matched LOD captures under existing M3.8 acceptance. (3) P2 WORLD: use approved assets for market staging only after gate; preserve item IDs and server authority. (4) P2 ART: once this crate is accepted, reuse the pattern for apples, grain sacks, woven baskets; avoid expanding the unreviewed asset backlog.

## Tranche 2 — textured portable study
The vertex-color-only description above is the tranche 1 baseline, superseded by the current glTF files. Both LODs now have face-aligned timber UVs, seam-split potato UVs with wedge-specific pole coordinates, and one procedural 128×64 atlas (two tiles, four-texel gutters). Three embedded RGB PNGs: sRGB base color multiplier, linear tangent-space normal, linear roughness/metallic packed (R=255, G=roughness, B=0 for nonmetal surfaces). Nail material remains untextured. No third-party assets. UV duplication increases vertices without changing triangles. Current LOD0 3928 triangles / 3471 vertices / 176292 mesh buffer bytes; LOD1 744 / 981 / 47628. Each has 74124 additional encoded PNG bytes before base64; images are identical across the two files but actual engine texture deduplication is not established. Linear filtering without mipmaps is intentional for this study to avoid cross-tile bleed, but may shimmer; proper mip-safe packing remains a production task.

Actual checks: source-core geometry and UV tests, deterministic atlas and LOD0, both serialized files fetched back from GitHub and independently decoded with `audit-textured.mjs` core. PNG chunk CRCs, stored deflate blocks and Adler32, image dimensions, gutter replication, encoded unit normals and ORM channels, buffer lengths, accessor bounds, indices, attribute counts, UV ranges and texture bindings all passed. PNG CRC32 fingerprints: baseColor 3806925177, normal 3359294930, orm 303965060, identical in both LODs. Node CLI commands `node market-crate.mjs` and `node audit-textured.mjs` are provided but not run as Node processes in this session. No native importer, Khronos validation, tangent convention render, screenshot, contact or device profiling. Atlas is a small procedural art study, not a photorealistic texture set. Wood end grain, potato seam color continuity and tangent direction require visual inspection.

Suggestions: (1) P1 ART: move atlas to shared texture assets and test mip-safe borders/LOD transitions, based on renderer evidence; (2) P1 QA: use existing M3.8 intake to validate serialized glTF and actual normal map appearance, especially pole/seam and bevels; (3) P2 ART: design apple/pear crate and woven grain container only after current quality gate; (4) WORLD: no integration until approved gate and asset review. Preserve server economy and scene ownership.
