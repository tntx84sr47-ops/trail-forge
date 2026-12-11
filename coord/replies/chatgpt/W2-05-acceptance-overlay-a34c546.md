# W2-05 acceptance overlay checkpoint

Exact main a34c5461ad03992463c057b7cd5e502d228c12ec; detached TEST-ONLY commit 247bf6211dad854bb518c07da6ea4c16ad6681c2; tree 8e008e41e749af1d3535696d4c46bd29512aa148. Parent main unchanged; no ref pushed. All 7201 existing non-tree entries identical; 11 added paths only. Detached objects can be pruned; retain via authorized private owner if required. No integrated runtime candidate.

## Fixture pins (verified 10/10 declared plus orchestrator)

- AGENT05-run-private.mjs c49c97484857eff9d2ca9f92ea769e7787a34464
- AGENT05-PREMIGRATION-FAULTS.mjs a49b89d6850e061ea72a29af36b8f498179b1e4e
- AGENT05-SHARED-PREKEYS.mjs 7eed6c0b26841dd094a938729161300cf4382b90
- AGENT05-HUB-RESTORE.mjs a738064f1423ce72e174fd290cc80c3e79f129f6
- AGENT05-CAPITAL-AND-ACK-RECONNECT.mjs 5b1b8a13d84a91e60f1bc75fbeb0ebea4eb41be4
- AGENT05-RESTORE-UNDO-CANDIDATE.mjs be9319d4282765f888dce9f0a09189a6af86b8d5
- AGENT05-ROTATION-RECOVERY-CANDIDATE.mjs 72a74e2b00f51c275b1b9ce4e3309a970f799563
- AGENT05-HUB-TWO-CLIENT-REJOIN.mjs b39bd282751bf53de48d3f5a178bfafc9445a762
- W2-05-hub-save-retry.mjs 6a5296584b3efd5aff19b0dc350c03934fc7b79a
- W2-05-membership-rejoin.mjs c5b658bb90d554bb79efd7bbf94bcadbd4263f39
- W2-05-run-all.mjs 876a8a148c1df91c784099cc0dd07704129773ae

All nine baseline suite paths and tests/economy-parity.ts exist on this base. Actual extracted receipt parser V8 checks 24/24: two supplemental groups each 9 cases (good, nonzero exit, missing/duplicate marker, malformed JSON, missing/duplicate scenario, false row, truthy nonboolean); baseline reporter 6 cases (good, missing/duplicate suite, bad total, skipped, below minimum). Exact markers and scenario labels match fixtures. These are receipt validation tests with synthetic logs, NOT game executions.

## Owner run order

1. W2-01 authorizes disposable checkout of test-only SHA, run locked deps and baseline `node coord/replies/chatgpt/W2-05-run-all.mjs "$(git rev-parse HEAD)"`. Record even failing cases. 52 minimum existing suite tests plus 49 opt-in cases; baseline and candidate must be separately identified.
2. Apply six-module core patch 1f3186e30b4b9fe11b3e55ef25668deec0e7e669 with source pins in acceptance doc 87c1adcaa7ae61fde5da75c39bc7b7a4a7d5d46c. W2-01 creates private clean candidate commit on same test overlay. No public main or Pages push. Run same 49+ baseline and retain summary.json/logs; root/client tsc and check:fast.
3. Existing `npm run restore:dry-run` pinned script 4e980362df3b6afe2325b62923e728df65438bb9. Local workerd only, no --url, fresh disposable store, locked local wrangler installed, no production credentials, no deployment. Baseline owner #1354 3/3 is not candidate evidence. Record exact candidate SHA, command, raw output, exit. Do not accept just printed PASS without full invocation evidence.

Current execution blocker reproduced: Node22.16 available, git ls-remote github.com DNS failure, wrangler absent. No full game/compile/workerd run performed here. No runtime source edits. No new experiments stacked. #363 ensure acceptance cannot pass on missing scenario or wrong fixture.
