# Agent 08 — P0 hero integration checkpoint, 2026-12-09 ET

Base: `9b6bd3d0b3dcfb21303b093c8e6dbc9f3a5ed891`; task [08](https://github.com/tntx84sr47-ops/trail-forge/blob/060c4e0c196925a2ee17c62eb7f8181c69de890f/coord/next-agents-20261209/08.md); claim [REAL-1](https://github.com/tntx84sr47-ops/trail-forge/issues/181#issuecomment-7574275474). Replay commit 3b2cc4d072f8d7341cd5024cb450a397c6f4945c. Independent adapter intake only; ART #935/#937/#940, QA-B #877 and LEAD retain ownership. No production edit, main merge, deployment or new model.

## Reproduced: near/mid tack ownership conflict
- `client/src/actors/fauna.ts` 634–647: motion then paintHorse, anatomy, tack, move cue. Legacy array of eight tagged objects at 518.
- `client/src/render/world2/horse-coat.ts`: coat key includes tamed/grow; change re-enables legacy tack for adult tame horse.
- `client/src/render/gfx/horse-tack-art-binding.ts`: near/mid key is based on pieces and detail; unchanged key returns before legacyVisible(false). A tame transition with empty equipment or coat change can reveal legacy objects again.
- Existing `tests/e2e/lead-horse-tack-art.spec.ts` asserts near visibility at a single settled state, not transition. Do not duplicate the harness.

Actual V8 evaluation extracted current paintHorse, sync, tackArtPieces/key/detail function bodies with TypeScript annotations removed; mocked material/identity, gear definitions, scene objects and build. Eight mock legacy pieces correspond to the live tagged array; actual mesh/material classification and rendering not executed. Five scenarios, four frames each, baseline and in-memory candidate. Counts (initial/transition/next/return):
| Case | Actual | Candidate |
|---|---|---|
| wild→tame empty worn | 0/8/8/8 | 0/0/0/0 |
| coat repaint, same worn | 0/8/8/8 | 0/0/0/0 |
| near→far→near | 0/8/8/0 | 0/8/8/0 |
| remove saddle | 0/0/0/0 | 0/0/0/0 |
| steady | 0/0/0/0 | 0/0/0/0 |

The candidate changes only the unchanged-key early-return to `if(key===this.key){this.legacyVisible(false);return;}`. Mock mesh adds unchanged across all five cases (0,1,2,1,1). This is a proposed production change for existing adapter owner, not applied. Preserve far legacy fallback and ?tack=0.

Repeat from this review branch: `node docs/art/agent08/horse-tack-replay.mjs`. After owner implements correction: `node docs/art/agent08/horse-tack-replay.mjs --require-fixed` (mechanical extraction deliberately fails if source shape changes; review if changed). Equivalent function executed in V8; Node CLI not run. Follow with existing e2e tack/anatomy/knees groups, real near→far→near and tame-with-empty-worn on matched private build. Add actual same-horse assertions, don't rely on global last-horse stats; fixed camera captures and frame counters. Need test-only state, never owner save.

## Next intake
- Main `main.ts` creates adult hero via `createHeroAdult`, with separate compact/child and remote paths. Do not replace global hero with the legacy Adventurer GLB. ART surface helper a773510c (normalized uint16, 4B/vertex), local-only hook 485a1205 pending owner review; no actual shader/hero render acceptance in this lane.
- #1023 anatomical horse already merged; `glb-fauna.ts` intentionally omits horse from MODELS, despite fauna.ts old GLB comments. Live horse uses procedural anchors and anatomical replacement; do not blindly enable the GLB.
- Existing ART-11, FACE, M33, QA-B mounted contact remain in progress. Need approved hero/horse/tack pins and matching clips from owners. #1009 narrative optional P1 parked, no new motion system.
- Status: controlled source replay PASS_LIMITED for candidate; baseline defect reproduced with mocks; actual Three/GLTF import, unit/tsc/build, browser, native, device and visual acceptance NOT RUN/BLOCKED in this session. No claim of actual clipping resolution.

## Suggestions (#363)
Better: LEAD/adapter owner restore one visibility authority with unchanged-key hide, test real equip/tame transitions. Simpler: extend existing e2e rather than new instrumentation or rewriting tack. Faster: reuse exact same private build for QA-F matched frames and agent 03 counters. Risk: callback loops eight legacy nodes on near frames, no remesh; actual performance and render needed.
Peer question: LEAD/ART, confirm adapter owner and candidate; QA-B supply latest mounted contact pin, ART supply approved hero rig and clip set, QA-F matched frames. Responses pending. Resume on corrected SHA and exact private preview, then verify existing actor/horse real integration; no takeover of other lanes.
