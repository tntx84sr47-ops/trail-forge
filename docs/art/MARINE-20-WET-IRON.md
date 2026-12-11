# MARINE-20 — waterline wetness and forged fittings
Continues #899 from 25aaa7c0aeddd7501b1a34654c72528d3f86b9ff. At start PR mergeable false, four main commits behind, M3.4 #847 unmerged. Keep existing flat and MARINE-19 oak-only defaults. No hot/shared files, server logic, runtime hook or deployment.

## Candidate
Uses existing shared 128px oak maps, adds 64px forged_iron from same pinned M3.4 source commit ee839c4d0f1794635d0c8aa644974d5320b5218a (blob e87f37376c495879a4c46290e4943a1491bb00d7), grade 2, seed 42, condition .72, absolute albedo. Source generator not copied. Iron UV scale .32m, oak .6m. Rowlocks and cap of each existing ferry cleat classified iron; base of cleat remains wood. Whole rowlock base is an artistic material assignment, not historical construction claim. Neutral vertex colors on metal avoid multiplying the absolute albedo by dark wood. Oak keeps existing vertex palette. Source topology, sockets and positions preserved. Iron ORM blue values 34–255, 4059/4096 texels >=128; preserves local low-metal oxidation rather than enforcing uniform metallic surface. No separate normal strength, salt deposit or environment reflection setup; actual metal lighting needs real render.

Wood wetness uses smoothstep mask from local Y +.14m (dry) to -.24m (fully wet) only on hull/endwalls. Uniform strength 0..1, max 26% linear diffuse darkening and .24 roughness reduction (floor .18). Not physical water interaction; rowboat interior shell shares hull tag and is affected below band. Deck, seats, rails, oars and iron stay dry in this pilot. No splash, drip, displacement, real water height/boat wave coupling. Shader patch checks expected Three.js chunk markers; source string tests only, GLSL compile and browser rendering unverified. Explicit geometry/material injection, six shared DataTextures per view; no per-boat copies. Material array introduces extra draw groups, not zero cost. Existing default and MARINE-19 unchanged.

| Mesh | Total tris | Iron tris | Groups | Buffer bytes |
|---|---:|---:|---:|---:|
| rowboat near | 1884 | 72 | 2 | 349736 |
| rowboat mid | 612 | 24 | 2 | 107096 |
| ferry near | 1610 | 120 | 2 | 250300 |
| ferry mid | 734 | 72 | 2 | 107060 |
| oar mid | 96 | 0 | 1 | 17088 |
| total | 4936 | 288 | 9 | 831280 |

Geometry +50104 bytes vs MARINE-19 (781176), about 49 KiB, +6.4%. Extra iron base textures 49152 bytes, complete RGBA8 mip chain 65532 bytes (~64 KiB). Shared oak + iron estimated mip payload 327672 bytes; combined geometry + textures 1,158,952 bytes (~1.105 MiB) excluding engine overhead, instance matrices, CPU copies and actual GPU residency. All four body buckets active: 9 material groups incl oars vs 5 with oak only (excludes piers/other passes); actual draw calls unmeasured. Same triangles, no performance gain claim. Explicit quality tradeoff; if device measurements reject, retain oak-only option. Future atlas or shader strategy only after real visual and GPU review.

## Evidence and visual review
node data/art-manifest/marine20-check.mjs: exact fetched source and audit in V8 with Node import/assert adapters; 271890 numeric assertions PASS. Group coverage, exact Float32 reconstruction, wet mask bounds, retained source geometry, iron source distribution and patch marker mismatch rejection. First iron assertion failed because oxidized pixels below 128 were expectedly present; revised test checks exact pinned distribution, not art approval. Node CLI, tsc/Vite, real GLSL compile, WebGL, CI, physical hardware, actual rendered visual approval not run. /src/labs/marine20.html DEV lab compares flat, oak, wood+iron and wetness slider, matched camera, actual view adapter, PNG capture. Not performance harness. docs/art/marine20-wet-mask-preview.svg actual mesh projection with approximate CPU diffuse shading/average iron color and averaged wetness per face, NOT PBR, normal/roughness effect or game screenshot. 
P0 LEAD/WORLD resolve #899 conflicts and run actual build before further production hook; ART review real material screenshots and measured costs, including shader compatibility, environment and seam transitions. P0 keep occupant fit gate, do not claim player/horse/cart fit. P1 MARINE-17 benchmark with material variants only after browser validation; consolidate maps with M3.4 when merged. No automatic activation.

2026-12-09 | ART ChatGPT | MARINE-20 #899: shared iron source, authored group classification, local wetness mask, optional material bundle and matched lab, 271890 V8 assertions PASS; 9 theoretical groups vs 5, +49KiB geometry +64KiB mip payload. HOOKS none. LEAD append once. No merge/deploy.
