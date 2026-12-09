# FAUNA-02C — coat and facial surface
Base B 06b1c7bb7c6494b7e944253cbc011c3765b3dbaf, PR #886. New isolated ART modules, optional UV/tangent exporter extension. Existing FAUNA-01 #870 and A/B pin preserved; all four legacy near/mid A/B glTF JSON documents exactly identical to B pin in V8. No gameplay, world authority, shared/hot files or native engine port.

## Artistic implementation
- White-tailed deer reference: FWC https://myfwc.com/wildlifehabitats/profiles/mammals/land/deer/ and UF/IFAS https://blogs.ifas.ufl.edu/sarasotaco/2022/05/16/wild-sarasota-spotlight-white-tailed-deer/ ; seasonal coat reference https://mdc.mo.gov/discover-nature/field-guide/white-tailed-deer . Original procedural field, no copied photographs or models. White throat/belly/chin/tail underside, eye and muzzle bands, directional coat fibers along torso, neck and legs, different eye/nose/hoof roughness. Three coats summer, winter and fawn-pattern, deterministic individual seed. Fawn pattern is only a coat on existing adult rig, not a fawn body, no antlers or sexual dimorphism mesh yet.
- 150 locally subdivided shared facial edges (+300 triangles), shallow ocular relief, tear duct and muzzle refinement. Body/support vertices and weights below 1.23 m unchanged, 21-joint rig preserved. Eye iris, eyelid and pupil are baked appearance masks with limited geometric relief, not separate optical eye or blinking rig; fur is material relief not strand geometry.
- Baked original linear field to sRGB baseColor, tangent-space normal and linear roughness/metallic RGB (R unused constant 255, G roughness, B zero). Per-face triangle charts, padded 2 px, explicit UV/tangent attributes, render vertex splits preserve original positions/weights. 1024² near / 512² mid. Portable glTF with existing ten clips, one opaque material and one primitive; no texture mip filtering in review sampler until chart padding/mip validation, possible aliasing/visible seams in native renderer. Not a production UV unwrap.
 
| Metric | A/B near | C near | C mid |
|---|---:|---:|---:|
| Welded vertices | 556 | 706 | 610 |
| Render vertices after UV splits | 556 | 4224 | 3648 |
| Triangles | 1108 | 1408 | 1216 |
| Skin joints | 21 | 21 | 21 |
| Atlas dimensions | none | 1024² | 512² |
| 3 raw RGB maps | none | 9 MiB | 2.25 MiB |
| Approx. 3 GPU RGBA8 maps, no mips | none | 12 MiB | 3 MiB |
| Binary mesh+10 clips (excl PNG) | not comparable | 850256 bytes | 800720 bytes |

Memory is a calculation, not measured hardware residency. Multiple individuals with unique atlases should share a small palette of texture variants, not allocate three maps per animal. Near budget <=1500 triangles, mid higher than preferred; actual vertex and texture overhead needs independent review. Proposed next optimization: shared anatomical UV charts, material variants and mip-safe padding, preserve welded topology and test visible texture continuity.

## Actual checks
Exact fetched source adapters in V8: 124,273 assertions pass; 768 deformation probes (six cycles + four terrain transitions, two LODs), 0 strict crossings detected, unchanged sampled hoof FK; welded oriented manifold Euler 2. UV bounds, tangent orthogonality, seam positions/weights, decoded Float32 UV/tangents/weights, stored PNG CRC32/Adler32 and exact RGB roundtrip for all six summer maps passed. Both near/mid summer atlases generated; mid summer/winter/fawn baseColor FNV-1a32 e2dbbf5b / 7dc0e66d / d41e8029, distinct deterministic candidates. 900 field samples variant determinism/range checked. Four default A/B exports byte-for-byte JSON equal to B-pin exporter. No claim of full suite, production render, external Khronos or Godot import, Node zlib/CLI invocation, native mip seams, frame rate or artistic parity. Strict crossing probe ignores adjacent faces/tangencies/coplanar overlap and is sampled only. 

## Review and reproduce
[Matched source atlas raster](FAUNA-02C-COAT-COMPARISON.svg): actual source geometry, baseColor/normal/roughness samples with software raster and fixed light, whole-body and face before/after. This is not a game screenshot. Visual inspection of actual native render remains pending.
`node data/art-manifest/fauna02-deer-coat-audit.mjs`
`node data/art-manifest/fauna02-deer-coat-cli.mjs /tmp/tf-fauna02c summer 17`
Also export winter and fawn in separate directories/variant names. CLI uses Node deflateSync, distinct from stored PNG test implementation.
 
## HANDOFF intake
2026-12-09 | ART FAUNA-02C | Suggestions: (1) P1 ART FAUNA-02D species-specific boar anatomy, coat/rig and locomotion, do not clone deer proportions; (2) P1 ART deer eye optical geometry, blink, accurate antlers and juvenile anatomy as separate LOD-balanced assets after native face review; (3) P1 ART improve anatomical UV chart reuse and mip-safe compression to lower render vertices and share variant textures; (4) ASSET-QA A/B/C/E delta external glTF/PNG and actual Godot material/skin review only after pinned existing scope, no duplicate claims; (5) LEAD append once to canonical suggestions registry, WORLD keeps existing animal behavior and LOD authority. No deploy.
