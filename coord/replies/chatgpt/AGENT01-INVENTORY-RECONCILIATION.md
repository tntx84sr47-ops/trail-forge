# Agent01 — current integration inventory reconciliation

Main inspected 9927a1da7c0746f5c1b320eca370e803ac4c2222, 8 commits after b917448e. New merged owner rule #1046: hardware benchmarks only after substantial batches/release, not each review patch. Honor this; private integration first.

## Confirmed inventory discrepancy (source evidence, not new render proof)

docs/art/INTEGRATION-INVENTORY.md blob 9ce4b2a4dde45ed9333a9b38c30acc0b6d834545 places dungeon-relief/dungeon-finish/ridge-shrine under NEEDS A SEAT. Current main actually has:
- main.ts 61e2a8f → FindsView created and updated.
- finds-mesh.ts 4c01bff4e7de1054cc7e3f885d6217f6d31eba39 imports, constructs, attaches and updates DungeonArtView and LanternArtView.
- dungeon-art-live.ts 29bdfae3dedc8bd2348d295cce9d26b94a8c65a3 imports and calls installDungeonFinish and buildDungeonRelief; default enabled unless dungeonart=0.
- lantern-art-live.ts 30f6ecd1acf1f046bc66b6fd52041656b787e316 calls createRidgeArtLantern for ridge model; default enabled unless lanterns=0.
- ridge-shrine-view.ts 080532ba54c2a3bc7cd9bb8f55d887ebc07162aa attaches actual shell.
Thus move inventory entries, do not implement another seat. Wired is not accepted: pressure gate a5e9f27 and cache findings a2cd849/a833b18 remain pending actual private acceptance.

Proposed owner documentation edit only (exact anchors and reverse verified in V8 against pinned inventory):
Remove:
| dungeon-relief / dungeon-finish / ridge-shrine | no live dungeon/shrine seat (WORLD lane) |
Insert immediately after:
| landmark-art, stone arch | render/world2/landmarks-live.ts | ?landmarks=0 |
the two rows:
| dungeon-finish / DungeonRoom kit / dungeon-relief | FindsView → DungeonArtView (ART-INT-2/6); relief pressure gate still needs real inputs | ?dungeonart=0 |
| regional story lanterns / ridge-shrine | FindsView → LanternArtView (ART-INT-3/6); world-transition cache review pending | ?lanterns=0 |

## Terrain revision review — do not overstate a new defect

Current finds, landmarks and region-props adapters already include terrainDelta.rev in their signatures. Dungeon and lantern caches do not. However W16 earthPlaces protects quest sites and existing footprintProtection includes dungeon entrances, POIs, lanterns, boss arenas; W16 test explicitly covers protected quest sites and restore. docs/world/EARTHWORKS-RULES.md says default OFF and v2-only. No actual legal project intersecting a dungeon art module demonstrated. Do NOT add a global rebuild-on-every-revision or claim floating models in actual gameplay from this inspection. WORLD should verify actual protected footprint versus module placements in existing terrain tests; if a permitted edit affects geometry, invalidate only affected active objects, otherwise leave unchanged. No competing earthworks work.

## Handoff

Prior exact cache-only candidate a833b181baa33d3f9821eb8df0f2212aac59b36b: 219/365 stale module records -> 0/365 on synthetic heights, 4 room and relief disposal calls; not actual terrain/Three/GPU. Keep map-membership policy separate. Loader preimage a91f2078 unchanged. #1039 remains draft; no observed approval/private execution. No new production edits, no CI/deploy/merge, no device testing. Suggestions #363: correct inventory, avoid duplicate art seats, preserve protected terrain policy, batch real private acceptance with LEAD and WORLD. 
