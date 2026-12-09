# M3.8 tranche 22 — packed portable water staging
Parent #914 at 8bee31816ff7ff67fba4c6a980e110f961478c7b. No main/runtime edits or deployment. WD-4 approval not confirmed in available coordination evidence. Existing QA A (#876), E (#880), F (#881) own independent validator/import/capture respectively; this tranche supplies an ART export candidate, not their acceptance results.

## Actual in-memory export
Full adaptive terrain plus water glTF assembled from pinned WORLD #873 b249ea89834a10ea691bfc93f87b1e54d8f0651b. Water mesh 18,802 triangles, 11,242 indexed vertices. Byte-for-byte unchanged POSITION, NORMAL, COLOR_0, TEXCOORD_0, _DEPTH, _FLOW and indices relative to prior Float32 appearance exporter.

| Raw bytes | Previous Float32 masks | Aligned glTF masks | Separate RG8 sidecars |
|---|---:|---:|---:|
| Lake | 40,296 | 20,148 | 10,074 |
| Rivers | 49,640 | 24,820 | 12,410 |
| Total | 89,936 | 44,968 | 22,484 |

The portable attribute _WATER_MASK is normalized UNSIGNED_BYTE VEC4 with stride 4: R foam, G roughness, B/A zero reserved. The native-sidecar proposal is tightly packed RG8 (2 bytes per vertex) in exact matching POSITION index order; explicit loader required. Do not assume Godot preserves arbitrary glTF custom attributes. Do not count both copies as a saving if both are retained in memory.
Actual water raw payload 832,300 → 787,332 bytes (5.40% smaller). Full terrain+water raw payload 2,686,440 bytes. Maximum decoded mask difference 0.001959725. 44,986 canonical and 30 synthetic assertions passed in V8. Independent Khronos validator and Godot import not run; no native effect or FPS claim.

## Reproduce
`node data/art-qa/m38/water-packed-gltf.test.mjs`
`node data/art-qa/m38/export-golden-water-staging.mjs <pinned-world-checkout> <new-output-dir>`
CLI checks exact blob hashes, writes glTF, lake/rivers RG8 and manifest with SHA256 of files. CLI authored but not executed as Node filesystem process here. Full pure assembly and binary accessor comparisons were executed in memory. Current main world data differ from immutable source; revalidate after WORLD approval.

## HANDOFF
- QA A #876: independently run CLI and official validator; attach hashes and errors. QA E #880: check import and custom attribute preservation or fail closed.
- WORLD/ART: choose single mask representation, verify vertex index mapping after import, use explicit loader if necessary; do not silently bind sidecars to reordered vertices.
- QA F #881: use existing capture format, baseline/candidate/restored, actual native build and Metal after approval.
- LEAD: append intake once, reconcile stack with main, no WD-4 claim, merge or deployment request. The material is opaque diagnostic PBR, not the integrated dynamic shader.
