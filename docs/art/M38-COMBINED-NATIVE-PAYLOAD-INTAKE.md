# M38-NATIVE-03A — combined scene native conversion (claim #941)
Owner: ChatGPT ART M3.8. Parent #938 db1bdbb4ace9feb5906a2d270055688dac889683. Immutable WORLD M1d #906 939c391d9763337245ef592cca4b5871f2644520. Scope: new ART staging files only. No live integration, main, hot files, collision, lighting or deployment changes.

## Delivered
combinedNativePayload decodes the single aligned buffer with explicit bufferView offsets. Validates review scope, receipt inventory, identity scene roots, unique mesh/accessor/view references, layouts, bounds, finite values, normalized masks, winding, material indices, completeness and zero padding. Retains all terrain and water channels; derives UV2=(depth, flow magnitude), retains original flow vector separately, reverses each glTF triangle to clockwise Godot winding. Emits separate blocks in original world coordinates, with material references and actual AABB. No dependence on arbitrary glTF importer ordering. The host must independently verify input provenance before use; the manifest hash is not a signature, and this is not a general hostile glTF validator.

## Actual evidence
| Candidate | Blocks | Vertices | Triangles | Native JSON chars |
|---|---:|---:|---:|---:|
| 100/100m | 42 | 45,933 | 82,594 | 8,967,161 |
| 60/60m | 114 | 48,185 | 82,594 | 9,232,246 |

Both: 63,792 terrain, 9,505 lake, 9,297 river triangles. Three source material definitions preserved. 1,363,820 canonical scalar/index assertions and 32 synthetic assertions executed in V8 with import/encoding/assert adapters. Ten canonical malformed variants rejected; synthetic fixture adds eleven mutation cases. JSON size is not engine memory usage. Native payload has not been loaded into Godot.

## Reproduce in complete checkout
```sh
node data/art-qa/m38/combined-native-payload.test.mjs
node data/art-qa/m38/export-spatial-scene-package.mjs <M1d-world-checkout> <fresh-scene-dir> 100 100
node data/art-qa/m38/export-combined-native-payload.mjs <fresh-scene-dir> <new-payload.json>
```
New CLI checks WORLD pins, known configuration, size/inventory and manifest digest, limits input files, refuses overwriting output. CLI authored but not executed in Node filesystem process here. Old two-node receipt and adapter unchanged. Canonical V8 conversions performed in memory only.

## Claim and next work
#941 A source candidate implemented, not native acceptance or merged. Next B: separate staged mesh builder with correct material/custom-channel mapping and reversible visibility swap. C: deterministic native package receipt and bounded lifecycle. D: synchronized world-space waves/material updates with rollback. E: visual improvements driven by actual matched captures. F: reconcile accepted package with LEAD. Existing QA A/E/F independent checks remain their own; WORLD owns live integration and all Godot/Metal execution, M3.7 owns lighting and clock. Local Godot unavailable; no measured FPS, native import, screenshot or WD-4 approval. LEAD record claim and suggestions; no merge/deployment request.
