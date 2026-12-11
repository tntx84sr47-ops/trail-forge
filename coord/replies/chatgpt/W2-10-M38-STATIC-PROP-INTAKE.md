# W2-10 — existing static prop intake, CI blocker and exact fix
Previous W2 head 0a211f9d947e9294ceb8a72abcfcd97f2be8b645. W1 owns native workflow; ART #941/#1019 owns parser and fixture; QA-A #876 owns validator; QA-F #881 owns visuals. No new exporter or runtime changes.

## NEW actual CI failure
Run 48680098068 workflow e11f5aa5e32cded4d8dd6d9cc1562ba8ba26107f, job 149628365990, step 7 "Execute existing parser regression and full prop exporter" exit1. Error invalid GLB, parseStaticGlb line14, testStaticAdmission line37. Artifact 16470933636. Full exporter and native import did not run in this job. Logs https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48680098068/job/149628365990 .
Exact ART #1019 checkout baaf4e496859cb4a2787c1bfd19c74b1c81f5f8e; parser blob a77a8cd0b2796ba11cf4fa0254633dd2ef2f71b0, test blob a72167b1fe5e8ec5bb30524bf339e7e6b51cbef3. CLI reads Node Buffer. Buffer.slice is alias, unlike Uint8Array.slice; byteMut at line19 and invalidUtf at line34 mutate original GLB before positive case line37; line32/33 use DataView of slice.buffer without offset. Pinned GLB source not defective due to this failure.
Minimal one-line fixture fix (review proposal, do not modify parser):
```diff
 export function testStaticAdmission(bytes,encode,encodeUtf8,parse=parseStaticGlb){
+ bytes=Uint8Array.from(bytes);
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),len=d.getUint32(12,true);
```
Source SHA check outside function unchanged, no weakening. Actual V8 execution with exact fetched parser/test body and actual PineTree_1.glb blob ad802951468ccc02465a2a0ee1b4a7395acc28fb, from frozen WORLD 1919bda3b03e3c3383040c71ff5a33fb02c2452a. Plain Uint8Array original passes 19/19. Buffer-like subclass reproducing Node slice alias semantics at offsets0/31: original fails invalid GLB and mutates 13 input bytes each; proposed fix passes 19/19 at both offsets, zero input mutations; plain fixed also19/19. Separate actual local Node v22.16.0 assertion script exit0 demonstrated Buffer.slice alias, Uint8Array.from creates zero-offset owned buffer, mutation of owned slice preserves original. This is not a full Node CLI rerun; W1 must repeat actual existing CI and retain strict failures. Already notified #880/7605142312.

## Actual independent source compatibility
At inspected main b138a2c98e92843b44c204a3ea1627e14a136618, WORLD metadata d28b8cad21229e87efb2e105cddf26d620e64cb3 vs old 0659471ca212b8e6591256c16b3b90a55fca01d4. Compared complete parsed documents: only old keys contract/rivers changed; new half/origin/heightFile/lakeRadius/deco/buildings/spawn/bench fields. Old and new exact existing buildPropRoster(stageGolden(readGolden(...))) outputs byte-identical JSON, all 327 transforms, using same raw 126002-byte height grid. Use old source-pinned exporter exactly for review, discard its terrain, keep current M38 water/terrain. Do not re-pin current metadata blindly.
Downloaded all 13 actual GLBs from inspected main through connector and parsed using existing #851 golden-props.mjs blob 4079abf6206b2a0faa488dfcc22da19bf3e9a748, exact pins and byte lengths matched all. Executed composeStaticProps in two template groups with known instance counts (identity transforms for this separate inventory-only check, not actual native placement). Counts match old audits:
- 4 tree templates, 87 instances, 194473 triangles, 218 primitive instances, 484828 shared raw bytes.
- 3 rock templates, 228 instances, 72960 triangles, 228 primitive instances, 126720 raw bytes.
- 6 building templates, 12 instances, 23588 triangles, 36 primitive instances, 1353456 raw bytes.
- 327 instances, 291021 triangles, 482 primitive instances, 1965004 shared raw bytes. Not measured draw calls or GPU memory.
- Existing procedural stable/hearth/field recipes add 548 triangles/4 primitive instances according to existing audit, not freshly executed by W2. Current source stables-mesh.ts changed old 6795872b27ccbcff42e31c7d4de67a1fa0269a56 -> c897b24c16eb8f9d13221e435907a9387cc26220 (existing new hitching rail/trough outside gate, UV removal for merge). village-meshes.ts 16048f3e46c36e57f93e6f0f16d7f3892aca0902 and stableRules 0c191468b14848a4a98fb2caa31b354ef4ecaf62 unchanged. Existing old prop review lacks new hitching rail, decorative forest, actors, actual market model (barn stand-in), live shader/material parity; do not claim exact current web content or artistic acceptance.

## Independent exact rock candidate bytes, #1021
Read current three original GLBs and three candidate GLBs from fe449f5acb4d49553ccf9f2d6ec7a18d8bb84278. Compared parsed GLB JSON (identical), raw BIN bytes, every COLOR_0 Float32 component. All 8640 values equal clamp(original,0,1); 2907 originally >1, max1.0989941358566284; 8532 changed bytes all within corrected color components, no other BIN changes, file sizes unchanged. 
| asset | original | candidate | corrected components | changed bytes |
|---|---|---|---:|---:|
| rock_a | 7c65790c051f469d70df2857251572e36ee1a6ee | d1db81e829d29c3e724567558acaa67b55d93b38 | 1017 | 2979 |
| rock_b | 09282508be76228485c62f428ae1bbaa4616ae6e | 16ba520b89ab64e5cfbe5cd95c56bed03f5edc37 | 927 | 2718 |
| rock_c | 486f5c937e21df6f136478da04312aaa556ea7ca | bccbdb3959446bf6cd37a169568da19736c37a44 | 963 | 2835 |
Prior QA-A mirror validator 0 errors for corrected assets, existing locked official validator still separate. Recommend owner approve exact candidate bytes through #1021 and use them only in subsequent explicitly pinned prop comparison; no silent replacement or original test pin changes. 

## Suggestions #363 / next
1. W1 fix fixture only, repeat full existing Node CLI + Godot import/captures; preserve raw failed log. ART adopt minimal fixture fix via #1019. 
2. After valid import compare actual 3 fixed camera renders and rollback; QA-F HOLD until images, use old stage as diagnostic only, original 330 colliders retained. W2-09/WORLD/ART own current asset drops, not W2-10. 
3. Corrected rock assets through existing QA-A validator and LEAD, no duplicate validators. Avoid duplicate terrain/water and full per-instance draw overhead (482 primitive instances is source count, not measured draws). Actual native Metal hardware separate. 
No new Godot process in W2, no source/main/foreign branch/workflow/deploy changes. Review branch documentation only; rollback omit this receipt. Exact next action: inspect real corrected W1 result and native import/visual evidence.
