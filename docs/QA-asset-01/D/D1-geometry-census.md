# QA-D checkpoint D1–D3 — independent geometry census (2026-12-09)

Issue #879, parent #874. Owner: ChatGPT QA-D. Base main e999f61afc84999799eecc427fdcb08eb5219ede. Output path proposed to LEAD; no source art edits, runtime, main, CI, or merge. This is partial evidence, not acceptance. 

## Frozen input ledger
- FAUNA #870 f033dc11580d1a77a675371607d9a3ecf0d09a9b: data/art-manifest/fauna01-mesh.mjs blob e24c74bd64c1da9036c9e6eea60f2cc09e346101.
- MARINE #858 dfa8ba4ab6abb2e10e1e5082dcceaa7e399d1d5e: data/art-manifest/marine01-geometry.mjs blob aeadd433f248819a91e490c87648d93fe967519b. PR head has advanced to 0230a521cbc0f91b1668a5ebee1fb4349ba95670; do not silently mix.
- HERO/HORSE/NPC #826 aaa9db6e7baa6ff7ace96b17a123c8bea9778794. PR head advanced to 0a77ee3fbe23ee78017277e60d904e323d24c93f; delta outside this checkpoint.
- HERO LOD #818 current pin f432737b45f2be5e964b8523f0e72386e366b801: client/src/render/gfx/hero-detail-policy.mjs blob c3af4a42f3610e7db87488f1b012ecd2d283d6b1.
- M3.6 3b83f53ce8ec2e446b33f5a46e2b3edda72b30cf; file inventory located, numerical gear clearance pending.

## Independent execution, source recipes
Exact fetched ES functions executed in a V8 isolate; only export declarations removed to expose pure functions. Independent per-face cross products, summed vertex normals, finite position scan, normal lengths, AABB. Not ART's original assertion script. Area cutoff 1e-10 m² (diagnostic, not official budget); winding here means consistency with supplied normals, not external proof of outward orientation or manifold topology. Raw bytes = float32 position/normal/color/UV + uint16 indices where indexed; excludes JS objects, padding, compression, textures, morphs, GPU allocator and duplication. 

| Asset | Near tris / vertices | Mid tris / vertices | Reduction tris | Near / mid bytes | Max directional support delta m |
|---|---:|---:|---:|---:|---:|
| Deer | 1008 / 548 | 528 / 304 | 47.62% | 25776 / 14112 | .009526 |
| Boar | 1056 / 576 | 528 / 304 | 50.00% | 27072 / 14112 | .072735 |
| Raccoon | 1180 / 634 | 616 / 348 | 47.80% | 29904 / 16224 | .022800 |
| Rowboat | 1884 / 5652 | 612 / 1836 | 67.52% | 248688 / 80784 | .064794 |
| Ferry | 1586 / 4758 | 710 / 2130 | 55.23% | 209352 / 93720 | .025726 |
| Oar | 192 / 576 | 96 / 288 | 50.00% | 25344 / 12672 | .004823 |

Total 12 mesh variants, 9996 triangles across variants (not simultaneous scene). All 12 PASS finite positions, no triangle area below cutoff, no inconsistent face/normal direction. Minimum observed area 7.454678391848605e-5 m² (near raccoon), max normal length error 3.3306690738754696e-16. All three fauna Ymin=0 both LODs; no ground collision test. Marine rowboat Ymin=-.39m, ferry -.43m; waterline declared 0, not buoyancy. Rowboat Z extent 3.6m, ferry 6.48m; nominal body width 1.25 / 2.25 m; rowboat rowlocks increase overall width to 1.309m near / 1.300m mid. All 3 marine socket maps identical between near/mid (4 rowboat, 9 ferry, 3 oar). Deck support and occupied swept volumes still BLOCKED without full physical integration evidence.

Support delta: 19 polar x 72 azimuth samples (1368 directions/asset, duplicates at poles included), max absolute difference of maximum vertex projection. A convex-support envelope proxy, not a rendered silhouette, concavity or actual pixel error. P1 D-01 boar .072735m, near tusk detail missing at mid; source shows tusks conditional on near, causal contribution to maximum not isolated. P1 D-02 rowboat .064794m, hull/ribs/rowlock changes; causal part not isolated. Proposed review trigger >.05m (not existing approved threshold), route to respective ART owners; require matched fixed-scale views and screen-space error before acceptance. No source edits.

## Frozen committed glTF inventory (metadata inspection, not decoded buffer validation)
Counts from actual pinned JSON mesh primitives/accessors, buffer.byteLength includes animation when present and excludes image data URI outside buffer. Primitive counts are not draw calls. SHA below is Git blob SHA, not SHA256 generated-export hash. PASS inventory metadata; BLOCKED independent binary audit for these assets in this checkpoint.

| File (data/art-manifest/) | Git blob SHA | Tris | Vertices (per primitive sum) | Primitives / materials | Buffer bytes |
|---|---|---:|---:|---:|---:|
| hero-portable-complete-body.gltf | c343cb865887a248614cc2e1e235a1938fbd779b | 8404 | 4678 | 4 / 4 | 505808 |
| hero-portable-eyes.gltf | b2cc2fce9cfeb09647ff5e068f561b09e0ffa9ab | 172 | 96 | 2 / 1 | 4104 |
| hero-portable-hair-mid.gltf | ee940919f892b60c0d2ee481f356aeacf03e15ff | 1354 | 1611 | 2 / 2 | 65436 |
| hero-portable-hair-near.gltf | e068515263666294bbd559ff033b2e77d3b2a63e | 3994 | 5131 | 2 / 2 | 207996 |
| hero-portable-head.gltf | 50111a8e0f7128c1a46d83716809737672b376a7 | 8612 | 4531 | 2 / 2 | 356324 |
| hero-portable-outfit.gltf | 5d8e1e118d9575af316fbaade75dc107c5f50207 | 4840 | 2732 | 1 / 1 | 215392 |
| horse-portable-mid.gltf | ac4be2c4e5387960cf2ed0d82ebdecbaa14335fa | 2912 | 1625 | 4 / 4 | 198500 |
| horse-portable-near.gltf | 182247a84cbde46fdd36736983bad06a313d7bfb | 5096 | 2747 | 4 / 4 | 287900 |
| npc-portable-smith.gltf | ce2d9a4b893240f209c6b9e1309f0c646c3b7824 | 8440 | 4435 | 1 / 1 | 405440 |

Assembly contract: complete body replaces legacy outfit; head placeholder eye primitive (172 tris) hidden when separate eyes attached; near/mid hair mutually exclusive. Estimated assembled visible hero near = 8404+8440+172+3994=21010 tris; mid=18370 tris. Not whole-scene/render count. D-03 P1: full head retained, hair-only reduction saves 2640 tris (~12.6% whole assembly); need screen-space/CPU/texture resource measurement and actual far head reduction after profiling. Actual hero lab draw-range optimization retains full allocation per ART docs, no memory savings assumed. Eye 1024² texture in manifest: hypothetical RGBA8 full mip chain ~5.33 MiB, actual format unknown; don't equate with source file size. Horse near/mid ground minimum 0 in accessor metadata, axes +X forward versus hero/fauna/marine +Z; D-04 P1 integration hazard: explicit adapter conversion, not a source defect; retest facing and socket continuity. Horse near 5096 vs mid 2912 tris (42.86% reduction); no skeleton test (QA-B).

## Hero adaptive LOD synthetic replay
Exact #818 policy fetched/executed. Each profile at 60 Hz dt; 360 samples 500px/10ms, 360 at 35ms, 1200 at 10ms, one 50px/10ms. Desktop tiers 2→0→2→0 (1,2,2,1 transitions); phone 1→0→1→0 (1,1,1,1). PASS expected caps and synthetic recovery. Not GPU timing or device FPS. Near-to-mid thresholds are projected CSS pixels, not world distance. Need test jitter, dt invalid/background, camera travel, sustained thermal load separately. No native claims.

## Remaining scope
- M3.6 source gear clearance and exact generated buffer counts BLOCKED pending independent checks.
- Generated MARINE/FAUNA export SHA256 and actual export metadata BLOCKED pending Node exporter/QA-A; no claim of exported files generated.
- Real GPU resident bytes, instance count/draw calls, native import, on-device frame and thermal, fixed-camera before/after BLOCKED in this isolated connector environment; QA-E/F and WORLD handle their respective pieces.
- No device, screenshot, Godot, Node CLI, production or CI result claimed. No P0 malformed geometry found in the limited source scan; other checks remain open.

Suggestions:
1. ART P1 preserve boar tusk envelope or justify pixel error; check rowboat upper envelope under fixed-scale comparison.
2. WORLD P1 ensure explicit horse +X / world +Z basis, invariant anchors, mutually exclusive LOD and instanced oar mesh; do not increase n+2 marine draw-call contract without measurement.
3. LEAD P1 route D-03 to hero art/perf owner, distinguish visible triangles from allocated buffers and texture residency.
4. QA-A provide generated hashes; QA-F consume D-01/D-02 only as numeric witnesses, not screenshot or final PASS.
