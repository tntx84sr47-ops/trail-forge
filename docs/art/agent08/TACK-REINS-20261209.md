# Agent 08 — live tack slot, reins and hoof anchor review

Inspected main 0fd362e0eb1ac2a96e9cb4c12236347c5e46bf9f; branch base 9b6bd3d0b3dcfb21303b093c8e6dbc9f3a5ed891. All six replay inputs are text-identical at both pins. Previous checkpoints remain. No owner correction acknowledgement seen. Claim #181 comment 7574275474. Replay 74659907bbf15a75971f25241d064b44906d7a06.

## Reproduced test false positive
Exact extracted wornOf (shared/horse-gear-play.ts), tackOf (shared/horse-tack.ts), tackArtPieces, tackShapes and actual data/horse-gear.json run in V8; only durability helpers mocked to 100 (condition affects paint, not slot validity). Existing e2e fixture read directly from its source. Test fixture writes trail_saddle and work_bridle, but OWN_SLOTS does not include saddle and actual catalog has rope_halter/leather_bridle/braided_bridle, not work_bridle. wornOf yields one invalid row; spec rejects it; zero generated shape descriptors. Existing e2e asserts worn>=1 and hidden legacy pieces; can therefore pass without any art geometry. Not a claim that the real browser test was run.

| case | worn rows | accepted pieces | near shapes | mid shapes |
|---|---:|---:|---:|---:|
| existing e2e |1|0|0|0|
| empty |0|0|0|0|
| leather_bridle |1|1|8|6|
| trail_saddle |0|0|0|0|
| saddle + valid bridle |1|1|8|6|
| pack + blanket |2|2|15|11|
| iron_shoes |1|1|4|0|

Repeat `node docs/art/agent08/tack-slot-replay.mjs` from branch; equivalent function executed, CLI not run. Correct existing test fixture to catalog-valid ID and check per-horse actual accepted pieces and attached mesh names; keep near/mid difference, far fallback and rollback. The saddle catalog has three entries but current gearOn/gearOff/save restore accept only five OWN_SLOTS. Do not silently create free saddles or accept invalid rows; ITEMS/LEAD confirm authoritative riding-saddle lifecycle and existing legacy item semantics first.

## Hoof anchor mismatch, source + analytic transform
horse-anatomy-live.ts creates a knee child at Y=-0.55, translates lower geometry by -KNEE_Y and rotates that child around Z by -flex (bounded 0.85 rad). horse-tack-live.ts instead passes original motionLegs as hoof parents to HorseTackArtBinding; tackShapes sets near shoe ring Y=-1.127. The lower limb moves relative to the leg pivot while shoe remains there. For ring center at X=0 and Y=-1.127, offset from knee is 0.577 local m. Under isolated rigid rotation the corresponding center separation is 2r sin(flex/2):
- 0.00 rad: 0.00 cm (unscaled local reference)
- 0.10 rad: 5.77 cm (unscaled local reference)
- 0.25 rad: 14.39 cm (unscaled local reference)
- 0.50 rad: 28.55 cm (unscaled local reference)
- 0.85 rad: 47.58 cm (unscaled local reference)
This is analytic transform of ring reference, NOT measured actual hoof contact, no real mesh/visual evidence. Existing knee-remount destroys children; do not simply reparent tack without accounting for disposal/batch lifecycle and translating the rest anchor. LEAD/ART/QA-D coordinate one persistent hoof socket or explicit update/rebind; verify no stale mesh references and preserve ?horseart=0 and near/mid rollback. QA-B owns actual contact testing.

## Reins and hand occupancy
Current bridle shape descriptors are all head-local; no hand anchor or rein span in this binding. Near ring is at head-local (.23,-.08,±.116); this is a visual marker, not approved contact socket. Hero adult arms use existing elbow hierarchy (armLen .30, foreLen .28; hand center -.30). Pose ride_horse fixed shoulder -0.9, elbow -0.7 and independent body animation; no explicit live rein target in these paths. Main derives right-hand mesh from hotbar/flash/craft and left lantern from time/tool without a mounted-state guard. This is a source-level occupancy conflict risk, not evidence that all riding tools should be hidden. Owner/ITEMS/COMBAT must decide existing allowed mounted actions and one-handed lantern/rein behavior; preserve hotbar selection, actual items and gameplay. No invented attachment system. Require actual matched mounted idle/walk/turn/jump frames with both hands, empty and equipped states; use approved existing sockets/pose adapters.

## Handoff / suggestions (#363)
Better: fix false-positive acceptance before claiming integration, use per-horse actual mesh + canonical slot receipts. Simpler: reuse current gear path and existing tack test, no new inventory or animation layer. Faster: one private build with actual tack, hoof and rider frames for QA-F, same pin for PERF. Risks: saddle semantics and riding hand policy unresolved, actual renderer/device checks blocked in this session. Peer question LEAD/ITEMS: which authoritative saddle state and mounted prop policy? ART/QA-B: approved socket/rig pins and seat masks? QA-D: coordinate anchor remount teardown. No answer assumed. No production edit, full tsc/CI/Three/browser/native/device run, merge, main edit or deploy. Resume after owner confirmation and exact preview/correction.