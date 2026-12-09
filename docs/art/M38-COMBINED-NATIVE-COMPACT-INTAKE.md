# M38-NATIVE-03C — compact typed native transport
Claim #941; parent #944 b3a002e218723b21c85f9e37fbec047f269ab055. Separate ART-only transport, no runtime changes.

## Delivered
Little-endian binary streams with four-byte alignment, exact Float32 positions/normals/colors/UV/depth/flow, U8 RGBA masks and U16/U32 clockwise indices selected by vertex count. UV2 is reconstructed exactly in JavaScript from original depth and flow (same Math.hypot as #943). No duplicate UV2 array on disk. JSON descriptor contains bounds, stream offsets/length/count/type, material definitions, node identities, stats and optional source provenance. Decoder checks exact ordered stream layout, zero padding, range, channels, winding, bounds and complete inventory. No quantization or change to source geometry. This is a trusted reviewed ART format, not a general hostile-file parser or authorization signature.

## Actual canonical evidence
| Config | Expanded JSON bytes | Binary bytes | Descriptor bytes | Combined | Reduction |
|---|---:|---:|---:|---:|---:|
| 100/100m | 8,967,161 | 2,700,820 | 25,552 | 2,726,372 | 69.596% |
| 60/60m | 9,232,246 | 2,803,056 | 64,235 | 2,867,291 | 68.943% |

All 82,594 triangles retained in each. The binary size equals the aligned source glTF buffer size; compact transport saves expanded JSON overhead, not additional GPU memory. Byte counts exclude provenance/outer manifest. 856,905 + 883,873 individual numeric scalar comparisons, repeat encodings byte-identical, 1,742,711 total canonical assertions (includes metadata, size and malformed input checks), plus 16 synthetic assertions. Nine malformed canonical cases and eleven synthetic failure cases rejected. Executed in V8 with import/base64/assert adapters; no actual filesystem export, native decode, Godot or Metal. The audit was saved in a separate call after the computation reached the connector call limit; calculation itself completed.

## Reproduce
```sh
node data/art-qa/m38/combined-native-compact.test.mjs
node data/art-qa/m38/export-compact-native-payload.mjs <verified-expanded-payload.json> <new-compact-dir>
```
CLI verifies source pins/known configuration, bounded regular input, roundtrip equality, writes fresh binary, descriptor and SHA256 manifest of both, records input JSON SHA256. Authored, not executed in Node here. Host must verify source provenance independently; a consistent manifest alone is not trust. Do not overwrite old #926 receipt or #943 expanded payload. Compact transport currently has portable JS decoder only; WORLD cannot directly load it with #944 GDScript until a separate reviewed native binary bridge exists. Do not claim faster native load or reduced peak RAM before measurement.

## Next
Finish 03C with native compact bridge, exact readback and receipt verification (WORLD/QA independently execute); 03D shared gated dynamic water state and rollback; 03E visual defects from real matched images; 03F consolidated handoff. All remain reserved in #941. Existing QA A/E/F, WORLD, M3.7 and PERF retain their ownership. LEAD append intake; no merge/deploy. Local Godot absent; WD-4 and native acceptance pending.
