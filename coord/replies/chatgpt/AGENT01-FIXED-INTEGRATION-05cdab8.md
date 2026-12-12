# Agent01 — P0 fixed integrated candidate 2026-12-10

Status: STAGED_UNREFERENCED_COMMIT / NOT GAME-TESTED / NOT APPROVED FOR MERGE OR RELEASE.

- Inspected main: 6937ba9e853044da770150515bbf985536e2e8ef; tree ce7312c82b931c2c17d8f4bd4cd8bf86fc70dbb4 (6700 leaves).
- Prior combined candidate: cd9448cab1ce726c8f8a9d1ab94419b7ed242ce6; parent 60996ba8dde7e38a43aded51b7fb6a4cc8ae1749.
- New fixed candidate: 05cdab81fc55be57930346c97e6fd0f2459c244c; root tree 50df5665037377c98f707756262edfddd6414b35 (6711 leaves). Exactly one parent, inspected main, verified via Git data API. No branch/tag/ref attached.
- Main advanced 13 commits/42 changed paths vs old base; candidate scope 34 paths, 4 overlap, 30 disjoint. Exact overlap main blobs match prior reviewed main 25b63a6. Applied stored reconciliation patch blob 0e7c22a9a5da8f22dbde834ce5ab8564bcdaa1c9 to old candidate files in V8, 9/9 exact hunks, 4/4 source reversals. All other main entries retained, all other candidate entries carried exactly. Actual Git API created 4 blobs, tree, reverse tree, and commit. All 6711 candidate leaves compared by path/blob/mode/type to expected (zero differences); reverse tree exactly equals ce7312c82b931c2c17d8f4bd4cd8bf86fc70dbb4. Independent GitHub compare shows one commit / 34 paths. No workflow change.
- This does not establish semantic compatibility, compilation, build, E2E, GPU or device acceptance. Actual current environment git ls-remote exit 128 (Could not resolve host github.com); no checkout in /mnt/data. Node22.16 and git available but cannot fetch complete project. No workflow dispatch, no merge/deploy. Repo public: unreferenced commit is NOT guaranteed private or fetchable; may be accessible by SHA or garbage collected. Reconstruct from main + exact old candidate and reviewed patch if unavailable.

## Fixed scope (all 34 paths)
- client/public/assets/rocks/rock_a.glb (modified)
- client/public/assets/rocks/rock_b.glb (modified)
- client/public/assets/rocks/rock_c.glb (modified)
- client/src/combat/sling-charge.ts (modified)
- client/src/input/controls.ts (modified)
- client/src/input/dispatch.ts (modified)
- client/src/main.ts (modified)
- client/src/mobs/npc-view.ts (modified)
- client/src/mobs/story-npc-visibility.ts (added)
- client/src/render/bench.ts (modified)
- client/src/render/models.ts (modified)
- client/src/render/sky.ts (modified)
- client/src/story/bake.ts (modified)
- client/src/ui/hold-make.ts (modified)
- client/src/ui/hud.ts (modified)
- client/src/ui/qa-tester.ts (modified)
- client/src/ui/touch-rescue.ts (modified)
- scripts/bench-eval.mjs (modified)
- scripts/bench-mac.mjs (modified)
- server/world/room-premigrate.ts (modified)
- shared/create-game.ts (modified)
- shared/drop-pickup.ts (modified)
- tests/agent04-pickup-capacity.test.ts (added)
- tests/e2e/input06-qa-geometry.spec.ts (added)
- tests/e2e/input06-qa-modal-keyboard.spec.ts (added)
- tests/e2e/input06-qa-report-contract.spec.ts (added)
- tests/e2e/input06-stick-interruption.spec.ts (added)
- tests/e2e/input06-touch-cancel.spec.ts (added)
- tests/e2e/lead-hold-make.spec.ts (modified)
- tests/input06-aim-cancellation.test.ts (added)
- tests/input06-device-ownership.test.ts (added)
- tests/lead-bench-eval.test.ts (modified)
- tests/real1-baked-story-npc.test.ts (added)
- tests/real1-story-npc-visibility.test.ts (added)

## Four merged blobs
- client/src/main.ts e09f2215fe9390b93254b33e24dc3cd447738c84
- client/src/ui/hud.ts e078453d624d5d90cd77a538f0366d0813d269e8
- client/src/ui/hold-make.ts 8181fdedcbcc837314f5608f463f775bd8fa3794
- tests/e2e/lead-hold-make.spec.ts ee742632c07bdadb06ef792510eaf2ec37994b25

## Next: actual execution, no redundant proxy or repeated short hardware test
LEAD/Agent06/CRAFT: choose fixed SHA for approved isolated execution on available host. Use existing input suite and hold-Make E2E, require real pointer/hint behavior and exact resource spend; optional stage30/31 rescue remains separate and unapproved. QA05 eight additional review fixture/runner paths are not included in these 34; use existing exact QA05 runner separately, 37 scenarios. ITEMS/WORLD: existing pickup opt-in, actual route, model load retry, story/NPC and visual assets. PERF: bench eval tests, use owner short Mac f5028c0 as baseline (not candidate); meaningful next hardware gate only after substantial validated batch, sustained matched moving route, iPhone separate. Run full locked dependency install/typechecks/build and existing suites on actual disposable checkout; no production secrets/saves. Verify exact commit/tree/build IDs, report skipped/failures and raw logs. No new competitor runner or public test ref. Do not automatically rebase onto changing main before obtaining real evidence; review drift before any promotion. No approval or completed gameplay test inferred.
