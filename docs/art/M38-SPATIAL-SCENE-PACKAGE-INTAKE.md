# M3.8 tranche 34 — combined spatial terrain and water package
Parent #934 at 9e3162166aa80ecf616109c6490678bb4083ae82. Immutable WORLD M1d #906 at 939c391d9763337245ef592cca4b5871f2644520. No runtime, main, collision, lighting, or water authority changes.

## Actual combined assets
Reuse existing spatial exporters. Preserve each mesh node, material and exact encoded attributes/indices. Remap accessors and buffer views into one 4-byte aligned binary buffer. Deduplicate only byte-identical serialized material definitions; canonical scene still has three different materials (terrain, lake, river). Single buffer does not imply a single draw call; independent mesh bounds remain. This is terrain and water only, not full game scenery. No shader compilation.

| Terrain/water block m | Nodes | Mean candidate triangles | Mean candidate blocks | Raw bytes |
|---|---:|---:|---:|---:|
| 500/500 | 3 | 79,602 | 2.69 | 2,595,556 |
| 60/60 | 114 | 32,134 | 41.75 | 2,803,056 |
| 60/100 | 98 | 32,893 | 36.82 | 2,791,284 |
| 100/60 | 58 | 36,838 | 22.86 | 2,712,592 |
| 100/100 | 42 | 37,597 | 17.94 | 2,700,820 |

All retain 82,594 triangles (63,792 terrain + 18,802 water). 100/100 reduces mean main-camera candidate triangles by 52.77% with about 4.06% more raw bytes than unpartitioned baseline. 60/60 reduces by 59.63% with about 7.99% more raw bytes. The 100/100 candidate is the default offline export for fewer mesh blocks, not a validated device preset. Compare 60/60 as alternative; no assumption of FPS improvement. 261 or 669 source buffers respectively consolidated to one, 12 or 24 bytes padding. Three materials remain, not merged across unlike properties.

## Evidence
540 paired camera samples (five combinations x 3 existing M1d spots x 36 headings) using conservative AABB frustum estimates. 6,288 canonical assertions include byte equality over each full view, accessor metadata parity, references, materials and triangle counts. 24 synthetic assertions check material equality, padding, source immutability, invalid references and unsupported resources. Executed in V8 using import/assertion/encoding adapters. Not actual submitted geometry, native draw calls, shadow passes, occlusion, GPU allocation or FPS. No independent validator or native capture.

## Reproduction
```sh
node data/art-qa/m38/spatial-scene-package.test.mjs
node data/art-qa/m38/export-spatial-scene-package.mjs <M1d-pinned-world-root> <new-output-dir> 100 100
```
Separate exporter checks three pinned WORLD blobs and expected inventory/byte counts, writes glTF and SHA256 manifest to fresh directory. Authored, not executed in Node filesystem process. Full canonical assembly executed in memory. Old two-node water receipt and native loader intentionally not reused for this format; native adapter must honor bufferView offsets and explicit per-block custom attributes. Do not overwrite old receipt.

## Next actions
WORLD/QA E: independently validate combined glTF, preserve per-node bounds, material semantics and custom water attributes, reject if unsupported; use separately reviewed native mapping, not guessed importer order. QA F: use existing matched captures, same terrain policy within water comparisons, verify shoreline/phase/seams and restore. PERF: compare actual main and shadow passes and per-device thermal/frame timing; engine owns culling. LEAD append intake once and reconcile stack; no merge/deploy request. WD-4 approval and native run unconfirmed; local Godot unavailable.
