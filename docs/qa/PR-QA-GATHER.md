# QA: gather target selector + terrain cue (review/chatgpt-gather-cue-63fb6d1 @ 468149c), co-op

Candidate checked out alone (its own base is 5b61a31; merging into current main conflicts in `client/src/main.ts`, a lead-owned file, so I tested the candidate as it stands). Server rebuilt from the same tree plus the QA-only `/tf-test/res` hook (now also on main).
Script: `node docs/qa/gather-coop.cjs` (host A + joiner B on a real RoomSim server, `TF_TEST=1`, 956x440, real CDP touches on Action, the stick and the bag button; a tree with no other tree within 6.7 m of the test spots is chosen from the replicated state). Screenshots: `docs/shots/qa-gather-{host,joiner}-{far,near,panel,carcass}-956x440.png`.

Result: 10/10 checks pass, 5 on each client.

| check | host | joiner |
|---|---|---|
| 6.9 m from a tree: cue hidden, 2.5 s hold does not change the tree's server hp | pass (12 -> 12) | pass (12 -> 12) |
| 6.2 m: cue visible, ring 0.75 m from the tree, 4 s hold lowers the server hp | pass (12 -> 8) | pass (12 -> 7) |
| walking on the stick (speed 1.47): cue hidden | pass | pass |
| bag panel open: cue hidden; closed: back | pass | pass |
| tree 3 m, carcass 6 m (axe): cue goes to the carcass (0.42 m from it), the hold hits the carcass, the tree is untouched; the host's `nearResourceId` is the carcass | pass (carcass 6 -> 1, tree 7 -> 7) | pass (carcass 6 -> 1, tree 7 -> 7) |

Unit tests of the candidate (`gather-target.test.ts`, `reticle-owner.test.ts`) are in the vitest run of the author; I did not repeat them.

## Findings

1. **Bug, fixed on main:** the gather card shows the raw key `gather.carcass` when the target is a carcass (see `qa-gather-host-carcass-956x440.png`). `gather.carcass` was missing in en.json and ru.json (`hud.ts` builds `t('gather.' + n.kind)`). Added both strings and `tests/gather-i18n.test.ts` (every gatherable kind has an RU and an EN label).
2. **Cue is very faint at 956x440.** The ring (alpha 0.38, 0.19-0.27 m radius) is measurably visible (mesh visible, correct position) but I could barely see it in the screenshots (in the carcass shot only as a small ring in the middle of the frame, at the dim light of that scene). This is the author's "subtle" choice, but the owner should judge it on a real phone in daylight; I do not claim targeting polish.
3. The check is the numeric reach (6.9 vs 6.2 m); the exact 6.5 m edge is covered by the author's unit test only.
4. Not tested: lasso/net/dart (no gather cue by design), kids' profile, pick vs stone/scrap priority in the client (unit test only), mounted/aiming/sprinting hides (code read only).

SwiftShader only, 2-3 fps; no real iPhone, no GPU timing.
