# REAL-1 P0 / M38 static prop admission — QA-A16 repair
Claim #941 comment 7571667163. Source parent checkpoint e96d6ac65d457dfdb1a81435c971de487db9fce3 (#1011 parked), prior parser 4079abf6206b2a0faa488dfcc22da19bf3e9a748. No live asset edits, new geometry, new runtime loader, new QA gate or merge. Existing native minimal review 1e449e8cfa3331e3c3b6a49879b027c9d19e00d8 remains separate, awaiting host. This repair is a narrow ART delta against the existing M38 prop composition source, not permission to integrate the parked stack.

## Actual repair and evidence
- 966c4a00d01d4628f3a7a59c8a78d8b4b2d25a9e: golden-props.mjs, parser blob a77a8cd0b2796ba11cf4fa0254633dd2ef2f71b0. Require ordered GLB chunks, strict UTF-8 JSON, bounded embedded BIN and bufferViews, valid accessor extents/alignment, finite components, declared bounds, exact supported static triangle attribute layout/count, index ranges, material references/factors, hierarchy/scene references, no unsupported skinned/animated/texture/extension features. Existing composeStaticProps and buildPropRoster unchanged. Deliberately narrow static source profile, NOT complete glTF specification validator. Current frozen source templates may contain pre-existing official-validator issues (e.g. normal semantics); this is not Khronos certification. Suggestion: guard source before composing all instances; use existing QA-A/T-45 validator and approved exact inputs, no second gate.
- 0a03c740fea5fc55fd53135f2bb2acd8256d9bce: static-prop-admission-p0.test.mjs. Actual old vs new V8 execution on exact PineTree_1 source ad802951468ccc02465a2a0ee1b4a7395acc28fb: 19 assertions on corrected code (clean input, Unicode name, 17 malformed cases). Old rejected 4, accepted 13; new rejects all 17, including all nine previously accepted A16 cases plus cycle, count mismatch, NaN position and index range. Wrong magic/version/length and malformed JSON UTF8 already rejected by old. Valid non-ASCII node name "Сосна 🌲" corrupted by old, preserved by new. Tests use actual parser code with imports/assert/base64/UTF8 adapters in V8, not Node CLI. Suggestion: run same regression on real runner and independently retest all 13 source templates, retain raw Khronos reports.

## Clean source parity
All 13 template files fetched from exact QA-A15 compatible WORLD commit 1919bda3b03e3c3383040c71ff5a33fb02c2452a, exact Git blob IDs and source byte sizes checked. Old/new parsed JSON serialization identical in every case, including embedded binary URI. Total raw bytes 1965004, accessors 96. This proves unchanged output of parser on frozen inputs, not actual prop composition CLI or rendering.
| Template | Git blob | Raw bytes | Accessors |
|---|---|---:|---:|
| PineTree_1.glb | ad802951468ccc02465a2a0ee1b4a7395acc28fb | 103316 | 6 |
| CommonTree_2.glb | e2555c67e165b79deaa6af905ed59eaaa705ad4e | 159348 | 6 |
| BirchTree_1.glb | f471d85eacf2d55daaf5eb2adc384f0fa6fc9401 | 93360 | 12 |
| PineTree_3.glb | 99b4a0d0c2b588482fc75b6ed11bef14c3c5fbf3 | 128804 | 6 |
| rock_a.glb | 7c65790c051f469d70df2857251572e36ee1a6ee | 42240 | 4 |
| rock_b.glb | 09282508be76228485c62f428ae1bbaa4616ae6e | 42240 | 4 |
| rock_c.glb | 486f5c937e21df6f136478da04312aaa556ea7ca | 42240 | 4 |
| house_a.glb | 24fb6dafd7e807c61b947201a46e131255ab4b66 | 202824 | 9 |
| house_b.glb | 33b14d1eb090724e5fc0d99dcab58d5f14f4e1c8 | 256392 | 9 |
| barn.glb | 09c169b51ab9997de0e18c43d3d65bd121494301 | 176904 | 9 |
| house_c.glb | f3327ac5ca84c28aaf95a13687493e6021cf45d1 | 204120 | 9 |
| hall.glb | 62bc4879b97a62985b95d08328292ad9b877b767 | 297864 | 9 |
| workshop.glb | 05fd760b73405aff5ae554fa77462f9490c26cbb | 215352 | 9 |

## Handoff / blockers
Reproduce on a complete source checkout and separate compatible WORLD checkout:
```sh
node data/art-qa/m38/static-prop-admission-p0.test.mjs <WORLD checkout>
node data/art-qa/m38/export-golden-props.mjs <WORLD checkout> <fresh output directory>
```
QA-A independently retest exact corrected parser and use existing official T-45 validation on actual generated scene. QA-E/F use existing native and matched capture workflow if LEAD/WORLD accepts this prop candidate. No full filesystem export, native import, Godot, browser/game frame, device performance, official validator or full CI run here. No source hydrology modification. Better: one integrated private route trial; simpler: keep exact current templates, reject malformed inputs before composition; faster: first reproduce actual A16 and existing frozen roster on real runner, then fix actual scene defects. Peer question QA-A: independently retest corrected pin and report raw validator failures? Response pending. LEAD reconcile existing registry; no production merge/deploy. Optional M38 appearance stays PARKED.
