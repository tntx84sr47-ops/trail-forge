# Agent07 ECON-PLAY stage8 narrow P0 integration packet

Review patch commit b676adb941360e235093f7cce4e0beb9f57d9430, patch blob be7a1352a7ca8d9cee366ee91989aa2eb99abc49. Main independently resolved with fetch_commit(main) at 6f9074d3319a8341f390755aada845f54ae3fe51. Previous main 3b567db8 -> main compare +1 commit, 11 unrelated art/coordination paths, no target overlap. Baseline Tests 48475138754 on 3b567db8 success per coordinator report #181, NOT this candidate or current main result.

| path | base blob | candidate blob |
|---|---|---|
| shared/craft-queue.ts | a2150aaeaae7d7517494c963bc8ddecca39d064a | 67c7d2da7c4853655fb7362f8e7ecb7f7a299679 |
| shared/resale.ts | 8cd5a3ec75157f35d4defda1374c4ea24de0bf1a | 60d9abcb1b7c067524ba985327dbe201f8809cc4 |
| shared/orderbook.ts | b6ae9c64f0533c33886a0be43defb74255a14185 | 7dbe9b358a570bee7e8ff300d20d13fdd7bf9ad1 |
| tests/items-craft-queue.test.ts | 400559bf22156a5a83efddedd6309bf70149a13a | 0e28a38a3dcfb877e4226d6055353048554325e8 |
| tests/items-i7.test.ts | 346b64c35e10fb30e26b165baa5a5d1fa8a97ac0 | 4fd8c56a4e6aec9c125e326a919304915fb5a901 |
| tests/items-e05.test.ts | 5b2c3c6e6ab789ebe4391855d0bd92d4b5953af1 | 9c6f140b3f8dcef660b2fb4fa5d46f86f59061b1 |

Actual GitHub blob objects created, exact remote patch fetched, independently applied all 11 unified hunks by line coordinates and matching original context; exact reverse reconstruction 6/6, recreated all six candidate blobs match. No actual git apply CLI, Vitest, tsc, browser/device/room run. Candidate blobs are unreferenced by production tree and can be reconstructed from patch; no runtime commit/ref. +99/-8? authoritative per-file changes from generator: +1/-1, +1/-1, +6/-4, +28/-0, +24/-1, +39/-1 = +99/-8. 11 new test cases: 8 craft cancel (4 progress values x reload flag), one held bow retry, two absent wallet exchange expiry/fill. Tests use existing suites, fixture/imports and actual methods verified. Explicit synthetic missing wallet fixture is not regular disconnect; ledger snapshot after fixture removal excludes deleted personal balance. Existing ledger counts wo box coins. All three orderbook pay call sites checked. New import cycle must be validated by real client/server build. Owner contract for held item still required; no global transfer restriction assumed.

## Authorized private acceptance
LEAD/ITEMS select this packet into existing private intake, coordinate Agent01/06/05; do not create competing production tree. On a clean pinned checkout, copy exact patch outside repo. Check pin (git rev-parse HEAD), git apply --check /absolute/AGENT07-narrow-p0.patch; git apply patch. Run exact existing three suites together, e.g. npx vitest run tests/items-craft-queue.test.ts tests/items-i7.test.ts tests/items-e05.test.ts using repository installed dependencies; actual CLI and config confirm from project. Run baseline with same added tests but original production source (separate clean private checkout, test hunks only), expect focused new red cases, all pre-existing pass; do not assert all eight reload variants fail until actual execution. Record exact hashes and raw outputs. Then full typecheck/build/test and real route, no live owner save. Reverse patch only in clean candidate after receipts; verify base restored. No main merge/deploy, release freeze not enforced per #181. If any fixture fails for unrelated reason, fix fixture rather than weakening assertion. Earlier first-coin review file remains unrun, not included because real origin owner Agent04. SAVE-05 owns actual persistence.

## Deliberately excluded
- Stage3 price guard insufficient. Stage4 additive marginal pricing changes seasonal rounding and requires approval / mixed trader and real UI tests.
- Stage6 hire routing needs persistent owner field, legacy/offline policy, real RoomSim. Do not merge a partial destination-only change.
- Slot overflow/no-loss, plain repair kit price, other held transfer paths and orderbook-lots missing-account behavior are review questions, not included.
- Do not bundle unrelated project or modify main. Prior isolated numerical results not new tests this turn.

Suggestions #363: run the three narrow review candidates in private baseline/candidate pair with exact hashes, prioritize actual acceptance over additional proxy sweeps. No owner approval observed in PR discussion.
