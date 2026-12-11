# FIRST-TRANCHE — actual scene evidence and immediate production intake (2026-12-10)

Follow-up to owner-approved NG #1247, #181 and #375. This is a dated prioritization brief, not another backlog/claim registry. Existing source owners retain their work; record status in #181/#375 and Suggestions #363. Checked main b138a2c98e92843b44c204a3ea1627e14a136618; #1247 was open/draft/mergeable, no NG claims/Claude ACK visible in #375 after directive at time of check. Main has moved since original NG baseline; LEAD must choose a fresh execution baseline, not force all producers onto old one.

## Evidence now changes the first tranche
W1 Agent10 actual report #181/7604996735: [63 actual PNGs / 9 spot-time combinations / 873 checks](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48678467563/artifacts/16472125262), [job](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48678467563/job/149622662083), workflow 3a21aaf4c7471e77122ea9a19408eb625b1c8a05. Software llvmpipe OpenGL only, no Metal/device evidence. Agent10 manual review HOLD: cone trees, box houses, barren terrain, foreground tree occluding camp camera, night readability, market water not visibly different at that camera. M37/M38 restoration and malformed data gates are separate successes. Do NOT spend another round chasing more numerical checks instead of replacing visible placeholder classes. This coordinator did not independently inspect PNG pixels; the visual findings are the named agent's actual review. W1 and W2-10 own their existing harnesses; QA-F #881 owns independent acceptance.

## Concrete source seats and reuse candidates
Pinned source (not a new runtime edit):
- [Godot world.gd](https://github.com/tntx84sr47-ops/trail-forge/blob/b138a2c98e92843b44c204a3ea1627e14a136618/godot/scripts/world.gd#L273-L362): _build_trees uses CylinderMesh trunk/crown; _build_buildings uses BoxMesh. _mm at L245 batches, _static_cylinder at L261 is collision; preserve transforms and colliders. WORLD/native owner is writer, M38 #941 keeps terrain/water.
- [Web GLB forest](https://github.com/tntx84sr47-ops/trail-forge/blob/b138a2c98e92843b44c204a3ea1627e14a136618/client/src/render/glb-forest.ts#L78-L99): existing Moontrail pine/birch/rock/plant/bush and Florida palm/common tree palettes, existing scale and weights. Tree/rock files in client/public/assets/nature, house_a/b/c.glb in client/public/assets/village, Horse.glb in client/public/assets/fauna. File existence verified via complete 7297-entry main tree; provenance, suitability, import and appearance NOT verified here. Existing web art adapters may be better than these old GLBs; compare before selecting.
- [Workshop seat](https://github.com/tntx84sr47-ops/trail-forge/blob/b138a2c98e92843b44c204a3ea1627e14a136618/client/src/world/workshop-art-live.ts#L33-L50): currently binds player craftQueue and nearest station. Do not reuse as false NPC work signal. WORLD/ITEMS choose real crew/jobView.crew and validated work location; NG06 supplies clips/assets. Existing npc-life and persona/gait keep ownership.
- [Integration inventory](https://github.com/tntx84sr47-ops/trail-forge/blob/b138a2c98e92843b44c204a3ea1627e14a136618/docs/art/INTEGRATION-INVENTORY.md): live Web trees, hero, horse, NPC faces, workshops already wired; interiors and several new assets lack seats. Reuse not duplicate; regional houses must read actual material and state, not bypass NPC/player building parity.
- [OSS registry](https://github.com/tntx84sr47-ops/trail-forge/blob/b138a2c98e92843b44c204a3ea1627e14a136618/docs/oss/REGISTRY.md#L6-L14) lists candidate Quaternius CC0 stylized nature and EZ-Tree MIT, not proof of the license of every current GLB and not the final visual bar. NG08 checks exact asset provenance and license, no unauthorized purchases/downloads.

## First deliverable by NG agent (all can start independent work now)
| NG | Immediate usable output | Receiver / do not duplicate |
|---|---|---|
| 01 | Use existing 9-camera native evidence, choose readable camp reveal/approach and village views, exact baseline/replay, visual veto criteria: no cone/box placeholders as final, no blank ground, no broken hero neck or rider, readable night. Obtain matched web baseline. | W2-09 / QA-F owns captures, LEAD coordinates |
| 02 | Exposure/atmosphere/contact-shadow and coherent material pass against actual dark night scene; compare both existing M37/M38 and Web. Do not implement another light clock. | M37/M38, W2-10/04 |
| 03 | One actual terrain/vegetation composition kit: reuse valid GLBs for a reversible visual-only comparison on native camp route, then replace with approved realistic assets as NG08 produces them. Preserve placement/collision. Web composition audit separately. | WORLD + NG08, not new map |
| 04 | One authored realistic house/ruin module at existing material-aware building seat; evaluate existing house GLBs only as interim comparison, reuse M34 joinery, explicit interior pilot with L4 decision. | WORLD/ITEMS/M34, no whole-village reskin bypass |
| 05 | ART-11-confirmed gap in high-quality head/body/garment source pack, creator-compatible; test neck/shoulder first, not new parallel hero. | ART-11 #935 / ART-FACE #937, W2-08 |
| 06 | A real worker cycle for one active job: identify actual event/job authority and anchor; authored animation, tool contact, carry/return. | WORLD / ITEMS, existing npc-life |
| 07 | One environmental contact pack (wet tracks / foliage / grounded response) with existing events and bounded resource lifecycle; no competing horse IK/character physics. | WORLD / COMBAT, #940 stays with owner |
| 08 | Verify source/asset provenance; publish one usable high-quality pack with units, UV, PBR, LOD, import manifests and existing glTF checks. Prioritize trees/rock and structural wall/roof before small props. | NG03/04, ASSET-QA #874, WORLD owns runtime |

## Integration slots (requests, not pre-claimed)
A: scene foundation — NG01/08/03/02 + WORLD/M37/M38. First actual A/B: same camera/seed/day-night, existing placeholder vs permitted resource kit, preserve original collision rays and transform identity; actual visual QA and memory. A pilot using stylized GLB is an intermediate step only, not NG acceptance.
B: character and inhabited architecture — NG05/04/06 via ART-11/WORLD/ITEMS; review asset pack separately before approved existing runtime hooks. NG07 independent visual physics joins after these anchors stable.
Keep initial cap 2 integration slots and 3 ready, one common candidate. If host blocked, prepare reversible source tranche and use permitted existing runners, never duplicate proxy metrics. For each batch, verify W2 baseline + current red status, relevant actual tests and visual review, no hidden lower quality, no public deploy. #337 release guard remains an owner/LEAD blocker until verified merged. The [PR triage](https://github.com/tntx84sr47-ops/trail-forge/blob/b138a2c98e92843b44c204a3ea1627e14a136618/coord/PR-TRIAGE.md) recorded 92 open PRs at its own snapshot; avoid widening queue by indiscriminately merging research branches.

## Suggestions crosswalk — checked open rows in pinned map.tsv (examples, not assignments)
These ID groups are explicit intake seeds from the actual map, not done/claimed status changes. Existing owner listed in map retains authority. Some ideas may already be partly integrated; verify before implementation, link accepted subparts rather than redoing.
- NG01: S-54a036b fixed replay; S-07c7e30 small-screen acceptance; S-fc8df1c matched angles; S-31883e4 existing Golden Web mode; S-3b674d0 p95.
- NG02: S-e8fbf17 exposure; S-2f7e4ce shader warmup (LEAD); S-bae4f92 microrelief and wetness; S-f7aa9d8 per-material terrain; S-175df1d compile variants.
- NG03: S-052700a tree silhouettes; S-a0f12d3 distance fade; S-14624e1 regional palettes; S-74f0378 GPU budget (WORLD); S-57e0122 verify remaining seats.
- NG04: S-f1dc7c9 material age; S-27479f0 house anchors; S-037ea5b porch placement; S-2310bf3 doorway visibility; S-2c992bf rooflines; S-6aecc5d frame roof defect.
- NG05: S-32cdcba HeroLook (ART-11); S-a643ba3 garment fit; S-a9a2ffc expression contact (existing native owner); S-b07dd9a facial corrective shapes; S-139f727 skin PBR/LOD.
- NG06: S-c1f9df1 actual sawmill crew; S-ad714d2 gestures; S-6423f94 speaker behavior (verify already delivered L2 before doing); S-138553c density check.
- NG07: S-3a6800c wet footprints; S-378550e contact/grip events; S-c40564d prevent foliage in footprints; S-d9d2819 decoration anchors (WORLD).
- NG08: S-b196bfe reuse Web GLBs in Godot; S-6f9bd73 historical glTF failures (verify current #874); S-c5166c0 and S-f371642 existing validator; S-29703f4 shared atlas; S-eb116a7 texture memory; S-0e4091a mip levels.

No source/game changes or test run in this coordination update. Next: NG agents post actual claim, deliver initial pack, LEAD ACK seats/capacity and select one candidate; then compare real rendered scene, not just new plans.


## 2026-12-10 follow-up: actual binary origin verified, Nightly green, LITE correction
This supersedes the uncertainty about provenance above; it does not constitute artistic approval or Khronos validation.

Pinned current main 44cfb4ac549f6c2f91cb54d97e9a792dbe2f9d71, initial H6 asset commit [6f22b27](https://github.com/tntx84sr47-ops/trail-forge/commit/6f22b27d802cb692fef74bcf9d9174e3b10173ba). Complete recursive tree comparisons (both nontruncated) establish identical blobs for 7 village GLBs, 3 rock GLBs and scripts/gen-models.mjs (517ae834f1c08c563d715cbf4c5191520f53ffcc). The original commit adds the self-contained procedural generator with all ten outputs; generator imports only Node fs/path/url and writes GLB with asset.generator "trail-frontier gen-models". Source [generator](https://github.com/tntx84sr47-ops/trail-forge/blob/6f22b27d802cb692fef74bcf9d9174e3b10173ba/scripts/gen-models.mjs#L1-L8) and [GLB writer](https://github.com/tntx84sr47-ops/trail-forge/blob/6f22b27d802cb692fef74bcf9d9174e3b10173ba/scripts/gen-models.mjs#L365-L385). Fetched actual base64 GLB bytes for all ten on current main, decoded header/JSON: 10/10 valid GLB v2 header with exact byte length, generator marker present, 0 image entries, 0 external buffer/image URIs. No source generation rerun, no mesh conformance/GPU/visual or legal ownership audit. Prior credits omission is a documentation gap, not evidence of third-party unlicensed content. Existing ART/NG08/LEAD should record these as project-generated in canonical credits with license confirmation, not duplicate geometry tests. Runtime may separately bind texture sources; retain ground/material credits.

| Path relative to client/public/assets | Exact origin/current Git blob | Bytes | Materials |
|---|---|---:|---:|
| village/barn.glb | 09c169b51ab9997de0e18c43d3d65bd121494301 | 179332 | 3 |
| village/hall.glb | 62bc4879b97a62985b95d08328292ad9b877b767 | 300324 | 3 |
| village/house_a.glb | 24fb6dafd7e807c61b947201a46e131255ab4b66 | 205268 | 3 |
| village/house_b.glb | 33b14d1eb090724e5fc0d99dcab58d5f14f4e1c8 | 258824 | 3 |
| village/house_c.glb | f3327ac5ca84c28aaf95a13687493e6021cf45d1 | 206520 | 3 |
| village/tower.glb | 7ce176c640b529febed0cef1c7982e4b397476df | 44732 | 2 |
| village/workshop.glb | 05fd760b73405aff5ae554fa77462f9490c26cbb | 217808 | 3 |
| rocks/rock_a.glb | 7c65790c051f469d70df2857251572e36ee1a6ee | 43380 | 1 |
| rocks/rock_b.glb | 09282508be76228485c62f428ae1bbaa4616ae6e | 43384 | 1 |
| rocks/rock_c.glb | 486f5c937e21df6f136478da04312aaa556ea7ca | 43380 | 1 |

### Updated integration constraints
- [Nightly 48679706420](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48679706420) completed success at b138a2c9; not a release authorization. Current main Tests48680472691 and Pages48680472887 were running at inspection. #337 still open; preserve release hold.
- [#1248](https://github.com/tntx84sr47-ops/trail-forge/pull/1248) merged LITE art detail flag (software GL/Low/battery saver), hero/horse near→mid and tier rebuild, LITE camp count reported by LEAD 209k→179k (200k budget), draws79/150. NPC duplicate layer removed: actual seat npc-visual-live.ts (?npcvisual=0), not Poser persona for villagers. NG05/06/08 must use current seats, avoid double application. W2-04 verifies quality tier transitions and memory/frame spikes, no new device request here. No proof of High/Metal improvement.
- W2-10 [actual prop intake](https://github.com/tntx84sr47-ops/trail-forge/issues/181#issuecomment-7605165767): 13 templates, 327 roster transforms, first W1 run failed on test aliasing before export; independent exact proposed copy fix 19/19. W1 owns runner; no duplicate importer. Prior 358607 total vs 291021 template/roster triangle values have distinct reported scopes; reconcile with actual exporter receipt before acceptance.
- W2-01 acknowledged NG and prepared integration candidate b95a35b7 on earlier main, not fully runtime-tested. Do not make another candidate; LEAD coordinates current source + actual host. No NG1–8 individual claims visible in #375 at this inspection.
- User wants large production results: next actual visual A/B after existing runner is green, then replace procedural assets with high-quality authored content (not just another credits report). QA-F keep art HOLD until actual scenes meet criteria.

Suggestions: canonical credits add explicit generator-owned paths; verify actual tier switch frame hitches and one NPC pose layer; high-quality replacement assets remain the production goal.
