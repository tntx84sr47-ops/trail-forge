# M38-NATIVE-03E — matched appearance scene package
Claim #941. Parent #1006 e33735fd4114dd09e4cde3611e955c605c449b0f. Immutable M1d WORLD revision 939c391d9763337245ef592cca4b5871f2644520. Separate candidate; canonical #938/#959 receipts and runtime untouched.

## Implementation
Compose #982 local bank colour, #984 shallow substrate blend and #1006 local confluence colour/roughness on the existing static protected terrain and packed water. Use original terrain source vertex indices to set block colours; patch original indexed water before partition, preserving vertex ordering. Combine both baseline and candidate using the same spatial partition. Explicit candidate appearance tag. Strict comparison requires identical scene/mesh/material/accessor/view metadata and permits byte changes only within Float32 COLOR_0 and water mask G (roughness). Foaming and reserved mask channels, geometry, depth, flow, UV, indices and padding remain byte-identical. No new geometry or textures; no authority change to physics or lighting.

## Actual evidence
| Span | Blocks | Vertices | Triangles | Changed terrain colour records | Changed water colour records | Changed roughness records | Binary bytes (both) |
|---|---:|---:|---:|---:|---:|---:|---:|
| 100m | 42 | 45,933 | 82,594 | 34,421 | 7,978 | 27 | 2,700,820 |
| 60m | 114 | 48,185 | 82,594 | 36,477 | 8,080 | 27 | 2,803,056 |

71,222 canonical assertions from two in-memory matched pairs, including original audited serialization length, geometry and metadata parity, native data conversion, nonappearance native fields/masks and lossless compact roundtrip. Actual binary differences 394,837 and 414,590 bytes respectively, all permitted appearance bytes. Ten additional synthetic assertions: accept allowed changes, reject altered foam/reserved bytes, invalid colour, wrong metadata or appearance tag. V8 with import/base64/assert adapters; synthetic fixture is only a comparison layout fixture, not full valid glTF. Full Node filesystem exporter not run here. Initial fetch exceeded connector call cap; split source retrieval using an unreferenced scratch Git blob, then both complete assemblies succeeded. No actual native decode, renderer, screenshots, device memory, FPS or Metal measurements.

## Reproduction and acceptance
```sh
node data/art-qa/m38/appearance-scene-pair.test.mjs
node data/art-qa/m38/export-appearance-scene-pair.mjs <M1d-pinned-world-root> <fresh-output-dir> 100
```
Use fresh output directory; optional 60 for second configuration. Exporter creates baseline/ and candidate/ each containing scene.gltf, expanded.json, compact/combined-native.json, compact/combined-native.bin and compact/manifest.json; comparison.json identifies both distinct source versions and digests. All assembly/parity/roundtrip checks precede output creation. A disk write failure can leave a partial directory; never use partial output. Existing compact receipt verifier accepts same format and explicit source provenance. Host independently approves each manifest digest; do not treat self-generated hashes as approval. Do not run the old canonical expanded exporter on the variant (serialization length deliberately differs). First test baseline from #959/minimal snapshot; then compare candidate with identical world, terrain geometry, camera, light and renderer. Reuse existing WORLD/QA E/F host and capture workflow, no new QA framework. Verify actual native colour and roughness transfer; report actual frames, not offline estimates. Current source river breaks remain in WORLD scope. LEAD owns consolidation; no merge or deployment request.
