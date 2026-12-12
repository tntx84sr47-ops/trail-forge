# I1–I4 integration candidate tree receipt — Agent01

Status **STAGED_UNREFERENCED_TREE / NOT APPROVED / NOT GAME-TESTED**.

Base commit b903efc6881042032a19db774103d8d63c796348, root tree 5c15da4d03283b369a7b4333866e852c6b97e169 (6682 leaf entries). Same base as V1–V4. Exact owner patch heads independently rechecked: #1032 b8eaaa93c05b9603c44d24863e507a88af5f8043, #1034 b4c793217241a7598286a908cfd668f071e8b4fb, #1036 b20cd0813940b26429627e72f5e70202fe95665e, #1040 b8849e3c36028c3d9611cc2a53add11705188f09. All four open draft, mergeable reported, no approval inferred.

## Actual Git database staging

Fetched exact patch and full source, applied unique preimages in memory, reversed exactly before writing Git blobs. I1 combined 37 hunks, I2 2, I3 3, I4 8 = 50. No duplicate application of old input patches. Copied seven owner regression files in I1 and one opt-in pickup test in I2 from exact owner trees. I3 candidate cc9c6148aba8bee159152027892ac60db430d420 exactly matches agent05's already locally exercised storage-module blob. Four separate trees and one combined tree created through GitHub Git database. Fetched every resulting recursive tree, nontruncated; verified all leaf entries by path, blob, mode and type. Each independently reversed to exact base tree SHA, including deletion of only newly added paths.

| Group | Tree | Modified | Added | Total paths | Leaves |
|---|---|---:|---:|---:|---:|
| I1 | f5e3f70a777807bc16304651c7ee1613ccf45d79 | 6 | 7 | 13 | 6689 |
| I2 | 28315db067e9f34dc85ea1a341934328b988c75c | 2 | 1 | 3 | 6683 |
| I3 | 14b1c2951ee44138f0def41709a517e4c6a22d72 | 1 | 0 | 1 | 6682 |
| I4 | 6911cc883e1cd78f83135ef95216e510f869d4ca | 4 | 0 | 4 | 6682 |
| I1–I4 | 5956264510f7b000fcaad2c7e838cff614d9bac0 | 13 | 8 | 21 | 6690 |

All five reverse root trees equal 5c15da4d03283b369a7b4333866e852c6b97e169. No target overlap among the four groups. No overlap in changed file paths with V1–V4; semantic independence not established. No candidate commit or ref created. Objects can be garbage collected; use pinned manifest to recreate.

Exact changed source blob map (candidate):
- I1 client/src/input/dispatch.ts c5bd7f7bcd1701fc28e307bd90495dca908372ad; controls.ts ea792f940045946c59602b9cd0057663d4c842b5; client/src/ui/hud.ts dc75300cfd7f6ebac3af2a10a7faf0a8056c6d05; client/src/main.ts b115c1e22aafdf60fc60ec1c4de9aff3f4ffbb7c; client/src/ui/qa-tester.ts e674768e236d5ef075b8526e7493f1e17f52f664; client/src/combat/sling-charge.ts 849b44487430a1d73d82ea3a3678cc03157cc228.
- I2 shared/drop-pickup.ts 221b08e8032bebc0f517f856da6ba7ae8f6d161e; shared/create-game.ts a02dfee2734f387289987cd5d387d102d2e62a32.
- I3 server/world/room-premigrate.ts cc9c6148aba8bee159152027892ac60db430d420.
- I4 scripts/bench-eval.mjs 7e5329012456cb1dd62e67245982f57dd4b8ba6a; tests/lead-bench-eval.test.ts 04d56bfcf9ca96e71ec90bfd260477cbbfe87f81; client/src/render/bench.ts 1f78dcd82988a23142cd470948ecd889daf663c1; scripts/bench-mac.mjs 9a83582ca4583a99843565b5d635b6ffa6af00f5.
All original and added test pins in updated AGENT01-BATCH-QUEUE.json, which now includes absent-only test blob additions and expected root tree hashes.

## Actual preflight helper acceptance (not game)
Updated preflight blob d467458f4c5d5f8d912ec2d3a41b23e2e4ca5e8a, copied exact full script locally; git hash-object matched. Node v22.16.0, Git 2.47.3, actual node --check passed. Ran on disposable synthetic real Git repository with ordinary text patch, selective diff, binary substitution and new test addition. Expected candidate tree generated independently from fixture commit. Nine of nine cases correct: successful exact tree + reverse; wrong expected tree, wrong base blob, wrong patch blob, absent-only collision, wrong candidate blob refused with exit 3; unknown group, duplicate group, no selection refused with exit 2. In all nine cases actual HEAD, Git index bytes, dirty worktree files/untracked file, status and original object file list unchanged. This verifies the helper's Git operations on a synthetic repository only. It does not prove all game patches apply via Git CLI or any game build. No actual full project checkout or installed game dependencies.

## Owner private acceptance order
1. Select exact group(s). With local objects fetched by owner, run `node coord/replies/chatgpt/AGENT01-BATCH-PREFLIGHT.mjs I1-input I2-pickup I3-save I4-bench`; exact expected combined root. For individual groups use one ID; no automatic fetch, no refs/worktree change.
2. I1: use agent06 existing combined-patch private runner and seven exact tests. Its instructions require a clean locally committed candidate SHA. Run root/client tsc, existing input/combat unit and e2e, QA modal, touch cancel, HUD/T29. Do not add old four patches. GROK/COMBAT/LEAD approve mixed ownership/charge semantics; actual device batch later.
3. I2: `TF_AGENT04_PICKUP=1 npx vitest run tests/agent04-pickup-capacity.test.ts`; require all five cases, not a skip. Existing pickup/log/ledger/inventory tests, actual game route separate from synthetic fixture. ITEMS/WORLD choose.
4. I3: use agent05 existing 37-scenario private runner on synthetic rooms/fixtures; actual Hub/CF, rejoin, concurrency, dirty restore, preservation of previous and live bytes. Do not apply capital patch or another migration solution here; no family saves.
5. I4: PERF run existing benchmark evaluator tests and actual private receipt. No claim FPS improved by evaluator. Hardware only after approved substantial batch/release under #1046.
6. After independent approvals, build combined private candidate, collect actual errors and exact source/tree/build IDs, then owner selection. Do not publish to obtain evidence. V1–V4 separate; shadow and #1035 policy/release changes held. No source/branch main/CI/deployment changes or game/tsc/Vitest/Playwright/hardware tests of these trees. No owner approval assumed.

Suggestions #363: one pinned group queue, actual integration receipts, fail closed on tree mismatch, no red-test-only merges and no duplicated patches.
