# W2-10 — independent M38 provenance and actual WORLD intake

Scope: independent QA evidence under #880, W1 owns existing workflow and disposable host hooks, ART #941 owns source adoption, WORLD owns production hooks, QA-F #881 matched visual evidence, W2-04 hardware. No alternative exporter, reader, workflow, or production gate. Baseline inspected main 6937ba9e853044da770150515bbf985536e2e8ef. All references are review-only.

## Actual independent checks, 2026-12-10

1. GitHub raw source bytes fetched at 939c391d9763337245ef592cca4b5871f2644520, decoded base64, independently computed SHA1 of Git blob header + actual bytes (V8):
   - golden-height-v2-s42.bin 126002 bytes: 3cb0be5ad53dcec208b1960348be7dab486a920e
   - golden-v2-s42.json 11962 bytes: d28b8cad21229e87efb2e105cddf26d620e64cb3
   - data/world-map.json 55973 bytes: 566090decf33fca3904b9d5405588c851125fda9
   - all 3 match manifest, 251 x 251 uint16 height samples. Complete Git tree queries show all 11 selected WORLD inputs/scripts unchanged across WORLD immutable 939c391d, ART 1e449e8c, M37 WORLD c58a6947, current inspected main 6937ba9e (the 3 inputs plus world.gd, bench.gd, main.gd, hero.gd, project.godot, main.tscn, shared/world/golden-scene.ts and bench-contract.ts).
2. Independently replayed exact existing 15 pure M38 module functions from 1e449e8cfa3331e3c3b6a49879b027c9d19e00d8 in V8, adapting only ESM import/export loading and base64/UTF8/hash helpers. Same 100/100 span, exact raw WORLD data, existing plan and audit, sequence from three existing CLI scripts. Explicit JSON serialize/parse between combined payload and compact pack as real CLI does. SHA256 implementation self-tested with abc; all five digests below match CI. Existing unpack roundtrip also deep-equal (857074 scalar comparisons; not independent native test). No Node CLI process or filesystem exporter run in this replay. Reproduction via existing Node scripts on approved checkout:
   node data/art-qa/m38/export-spatial-scene-package.mjs "$WORLD_ROOT" "$OUT/scene" 100 100
   node data/art-qa/m38/export-combined-native-payload.mjs "$OUT/scene" "$OUT/expanded.json"
   node data/art-qa/m38/export-compact-native-payload.mjs "$OUT/expanded.json" "$OUT/compact"
   node data/art-qa/m38/verify-compact-native-receipt.mjs "$OUT/compact" "$OUT/expanded.json" 4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5
   Use new directories, preserve existing reviewOnly and nativeAcceptance=false.
3. Initially bypassing JSON boundary gave raw binary SHA256 509c0dcc9c1edcfeaa0d810e993dc87be359e6ab8b55fc2e1fb53f8101c0189e. Found exactly 524 negative-zero values (398 normals, 126 UV) and exactly 524 changed sign bytes (0x80 -> 0x00 only at Float32 sign byte offsets); canonical JSON reparse restores exact expected hash. This is an in-memory harness difference, not an ART defect; no change needed. Keep serialization boundary in future reproductions.
4. Actually downloaded full artifact 16372671948 from run 48485228153 (workflow 305392cdf834126e9e312f53ee5f983abf688660); Python zipfile.testzip None, SHA256 c60ba34abcd187782a5cc0ad5934206adb1a7d53ba7bfee5774705adfe48687e matches GitHub. Independently unpacked 833629 raw little-endian stream values using Python struct; zero mismatches against expanded JSON, no negative-zero encodings, no padding or derived UV2 discrepancy within 1e-14. Values: positions 137799, normals 137799, colors 137799, UV 91866, indices 247782, depth 11512, flow 23024, masks 46048. 42 blocks, 82594 triangles, 45933 vertices. This is independent byte-level receipt verification, not a competing validator.
5. Actual candidate triangle samples from downloaded expanded JSON using barycentric interpolation in XZ compared to independently decoded WORLD bilinear height at the three benchmark spots: camp 10.731573 vs 10.739151 (-0.007578m); river 4.989841 vs 5.001814 (-0.011973m); market 5.680371 vs 5.683312 (-0.002941m). Max 1.20 cm, three spots only, NOT Jolt ray result or whole-map error guarantee. Ford checkpoint candidate terrain 3.211431 and river water 4.120000, difference 0.908569m; matches nominal 0.9m depth approximately. Terrain covers [-82,418] x [-302,198]; 25 terrain, 6 lake, 11 river blocks; all bounds within window. No rendered image or visual acceptance.
6. Previous world host log artifact 16372671948 had 8352 ERROR markers despite 31904/0 result, so no clean PASS. Corrected run 48485455431, workflow a0a37e712d928f3aab72e0af4095a8fff656e25f, job 148943077792: actual full artifact 16373140396 downloaded, zip CRC OK, SHA256 103226e8e1007dd33dfe0a593bd956719ed53e85303aa51899f1400d33f1cb6c matches GitHub. All 5 payload SHA256 below match again; actual retained world-host.log 510 bytes, zero ERROR/parse/compile. Native channel 489566/0; static lifecycle 1357/0; NEW actual TfWorld 31904/0. 75/25 legacy terrain references, 4 water references, 428/378 baseline children, 330 colliders and 1 heightfield per mode. Both stage and restore pass; temporary creation-site instrumentation only. WD receipt job 148943077309 also success, expected invalid-scene errors; no hardware claim.

## SHA256 receipts

| file | bytes | SHA256 |
|---|---:|---|
| scene/golden-spatial-scene.gltf | 3656486 | 494b3082a6b0326b9a9ca0220e81cf3fb246add61331a773147f1d353717c9dc |
| expanded.json | 8967620 | 60d655ccffa1e036eeb41ed491fea3d491ed289c7442283293fe6277a9321338 |
| compact/combined-native.bin | 2700820 | 1e8f3667334c323340de5560b05f3ebccfa7114edb08a61784422ea2d2e6dd8b |
| compact/combined-native.json | 26011 | 81888758fa4317e4a355611ab5f0ba6d8a2269608d9cc2b3bd354a6455ac238b |
| compact/manifest.json | 1275 | 4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5 |

Logs: https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48485455431/job/148943077792
Artifact: https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48485455431/artifacts/16373140396
Prior dirty log: https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48485228153/job/148942327274

## Recommendation, remaining gates and rollback (#363)

W2-10 independent provenance verification for exact canonical review package PASS, recommend QA-E accept this receipt for review use. This is NOT independent WORLD/LEAD production authorization; preserve nativeAcceptance=false. Candidate reader 4e9dc1f74dc6e68787bdeb90936147e7da5721bf remains review only until ART #941 adopts. Existing static controller dfff68536506a31d8073fadfb8f21ac6cf604375. No reason to repeat offline or headless tests without new source or defect. W1 software render workflow 425ed55b5e8014b096e29cc7b72ba428c9ba4b4f run48485787149 in progress when inspected. Inspect real shader results and retained PNGs, label llvmpipe software separately; QA-F matched captures and W2-04 real Mac/Metal under #1046 remain distinct. WORLD must explicitly guard correct Golden v2/seed/window (meta.contract.worldV, not legacy meta.bench.contract.worldV which is 1 by design); stage only exact independently pinned source and explicit terrain/water refs. Restore original meshes/materials, preserve collisions; no new source or main edits, no deploy. Local environment Linux x86_64, no godot, git DNS unavailable, no Mac GPU; no new native execution by W2. No secrets. Rollback: this documentation-only review branch may be omitted; W1 runner unchanged. Next exact action: examine W1 software run and actual matching captures, obtain ART and WORLD approval and use existing W2-04 device path, no extra workflow.
