# W1 Agent10 — combined native evidence and integration handoff
Checkpoint 32. Review only. Owner #181, native QA #880, art #941/#936, QA-F #881. No production integration, GPU/Metal, device or visual acceptance. W2-10 retains independent review; W2-04/PERF owns hardware timing. This is a handoff of existing components, not another runtime implementation.

## Actual execution / independent artifact check
- Workflow commit 2e50b424f237a1b94729aaebaa2169b82cbb3b1c; run [48684507707](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48684507707), all five jobs success.
- [Combined prop job 149643629838](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48684507707/job/149643629838): six matched cases, 54 PNGs, 4650 assertions, no failures. All 330 original collision shapes retained; 331 prop meshes excluding review terrain. M37 lighting, M38 static/dynamic layers, and props restore separately. Canonical cameras unchanged.
- [Full artifact 16473832939](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48684507707/artifacts/16473832939), 12601172 bytes, actual downloaded ZIP SHA256 281dd7e8cbf704426d1f7918e8fbcd4cafb13ce070d620f1057f6ba9d7c40b10 matches API, CRC clean. Independent local Python/Pillow/NumPy recheck: all 54 PNGs exactly 640x360, all hashes match report, all 18 independent layer restoration comparisons exact.
- Existing native props run 48681239856/job149632545711 6795/0, 327 source roots, original collision preserved; existing #1021 rock clamp A/B run48683973325/job149641792161 2907 changed float components/8532 bytes, 31/34 buffers identical, both native runs 6795/0, matched RGB image difference zero. Formal locked T-45 remains separate.
- Existing M38 all-five variant channel check 2458327/0, actual world host31904/0, static lifecycle1357/0, software shader72/0, corrupt package12 cases/61 checks/0; prior logs in #880. Not current production gameplay or benchmark.

| Golden case | Prop changed pixels | Prop restore | M38 restore | M37 restore | Final near-dark pixels (%; max RGB <20, descriptive only) |
|---|---:|---:|---:|---:|---:|
| camp12 |120616|0|0|0|0|
| camp23 |120786|0|0|0|12.16|
| river12 |2433|0|0|0|0|
| river23 |2429|0|0|0|4.50|
| market12 |40102|0|0|0|0|
| market23 |42415|0|0|0|26.64|

## Exact intake / preimages
Main inspected 8ac005b94ca5c30fdf75b1d41b9a546e2ca21d1f; recursive tree untruncated, all seven WORLD preimages still match tested pins:
- godot/scripts/world.gd 944aa8190461e4a8ff09756ba145f922684d343e
- godot/scripts/main.gd d860dd71a1771ee9657c3da256c0b4fbc4f91bc9
- godot/scripts/bench.gd 867f4607bff9d4efadff8abe813384dc5a6b4f7c
- godot/project.godot 0e26c6a8cfb367844e3c111c8efe64b21f54f228
- godot/data/golden-v2-s42.json d28b8cad21229e87efb2e105cddf26d620e64cb3
- godot/data/golden-height-v2-s42.bin 3cb0be5ad53dcec208b1960348be7dab486a920e
- data/world-map.json 566090decf33fca3904b9d5405588c851125fda9

Verified ART sources: M37 17d8477fd86116f8893cb24236464ac346365624, existing nativeFiles manifest (11); M38 1e449e8cfa3331e3c3b6a49879b027c9d19e00d8, original reader blob 121fba33dae32e147fe9222b7b08b319ba89b802, exact minimal review candidate blob 4e9dc1f74dc6e68787bdeb90936147e7da5721bf, existing swap dfff68536506a31d8073fadfb8f21ac6cf604375. Props composer baaf4e496859cb4a2787c1bfd19c74b1c81f5f8e, frozen prop data source 1919bda3b03e3c3383040c71ff5a33fb02c2452a, rock repair c10d1f078b0ca3611e4c033d42bc9d7207b9531c. Old rivers differ, so retain current M38 terrain/water. M38 package source.worldRevision 939c391d9763337245ef592cca4b5871f2644520 is receipt provenance, not current main.

Actual artifact files SHA256:
- combined-m38/compact/manifest.json 4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5 (42 blocks, 2700820 binary bytes, 82594 triangles, nativeAcceptance=false)
- combined-m38/compact/combined-native.json 81888758fa4317e4a355611ab5f0ba6d8a2269608d9cc2b3bd354a6455ac238b
- combined-m38/compact/combined-native.bin 1e8f3667334c323340de5560b05f3ebccfa7114edb08a61784422ea2d2e6dd8b
- combined-m38/expanded.json 60d655ccffa1e036eeb41ed491fea3d491ed289c7442283293fe6277a9321338
- rock-corrected-export/golden-props-review.gltf 9d0a5aedb38bf23e0c646d6025c4d15e5b47b33fd3478a340fa155093c61c769
- rock-corrected-export/golden-prop-roster.json f1153542b3195324e2c7cf1d0cac22ca48544f699f0eed28c4134c822a5ec1f5
- rock-corrected-export/golden-props-summary.json 0938459a4e57899101e54b4bf50b2ea98c885c22b73d49b96488b5b36c7d482b

Disposable instrumented Git blob receipts, NOT production file replacements:
world.gd 0e2f4303bd0f3e834ffb017ec3f9e14c813753ea; m37_capture.gd 297ece603436ca9f018380ffaac69cafd0e144d4; matched_capture.gd 943172d711c73f7e5dc46a8e9fa58c1860ae7f8d; corrected prop glTF f5e8038b7b7b758cea96eeb63ac53f9be3b45a9c. Existing combined helper b5d50ee532c90e42beb21957f367b6e6dbfd4402.

## Actual asset complexity (independent decoded glTF inventory)
Recursive traversal of scene roots and primitive index counts in actual corrected exported glTF. Not draw calls, visible triangles, actual engine GPU memory, or FPS. 746 glTF nodes, 18 unique mesh resources, 36 material definitions, 0 textures. Old terrain removed from combined preview. Counts include repeated instances.
| Group | Mesh instances | Primitive instances | Instanced triangles | Unique mesh templates |
|---|---:|---:|---:|---:|
| Trees |87|218|194473|4|
| Rocks |228|228|72960|3|
| Buildings |12|36|23588|6|
| Procedural stable/hearth/fire/field |4|4|548|4|
| Prop subtotal |331|486|291569|17|
| Excluded old terrain |1|1|67038|1|
| Full old export |332|487|358607|18|
Combined review M38 82594 + props 291569 = 374163 instanced triangles in these two layers only. Not full scene or rendered cost. Trees ~66.7% prop triangle count; rocks ~46.9% primitive instances. PERF/WORLD should assess existing MultiMesh/culling/LOD strategy and native material sharing before choosing a new renderer; preserve source anchors and all collision/interaction mappings. Do not assert performance from counts.

## Owner integration sequence and acceptance boundaries
1. ART/QA-A: accept exact minimal reader correction and #1019 defensive copy via existing reviews; formal T-45 on exact three rock candidates; keep resource validation and artistic acceptance separate.
2. WORLD/LEAD: compare current preimages again, add explicit refs at existing visual creation points through owner-controlled review, keep original colliders, gameplay and river revision. Avoid merging disposable capture code as runtime. Reuse existing M37 adapter and M38 controller; gated optional selection, original fallback and strict manifest receipt. Exclude GoldenAdaptiveTerrain from prop layer. Four tested LOD/restore combinations and real-world ray contacts are evidence; new production lifecycle needs separate tests. Keep default production state unchanged until approval.
3. QA-E/W2-10: verify exact new artifact and actual integrated revision, negative gates and startup/failure/restore. QA-F: inspect actual combined frames, HOLD on art. M37/M38/props technical compatibility demonstrated in isolated llvmpipe, not art approval.
4. ART priorities from actual combined frames: material maps on rocks (probe run48685139859 pending), grass/ground detail, less blocky vegetation, riverbank dressing, market night readability/local lights and approach camera. Camp foreground tree and market stable obstruct fixed shots. Keep canonical cameras and gameplay anchors; additional route shots, not relocation. Existing material source recipes preferred. No fake quality metric.
5. W2-04/PERF: real Metal/device only approved batch; measure same scene/quality/thermal state, report backend and raw frame metrics; do not infer FPS from software or instanced triangles. No deployment.

## Resume
Current branch head before receipt 50345d6f61a39bc8b408dfc02ca8d4bb3520bd8a. Rock material probe run48685139859/job149646219061 still in progress in combined capture at observation, maps diagnostic not yet executed. Existing web texture pins and approximate material mapping only; next inspect actual probe logs and rendered frames, fix genuine errors, pass receipt to ART/QA-F. No main, other branch, production CI, merge or deploy changes.
