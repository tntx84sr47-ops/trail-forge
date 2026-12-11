# Agent02 — pinned combined private review bundle (P0)
Base b903efc6881042032a19db774103d8d63c796348 (#1053), observed latest main at initial inspection. Existing draft #1035. Latest confirmed green previously 443eb3c, 4258 passed / 14 skipped. Tests at b903efc run 48466961414, status check separately. #728 and #337 remain open; no approval of candidate patches found. Do not request phone benchmark per PR.

## Combined compatibility
Fetched actual current sources and existing seven patch documents, sequentially reconstructed exact headers, old lines and counts. All 17 hunks match at pin (not actual git apply to game checkout or TypeScript). For new test file, actual path absence is checked by real git apply in disposable checkout.
| Patch | Git blob | hunks |
|---|---|---:|
| agent02-conformance-guard.patch | bb39d27c838fc2a851e816924d3a9a7e22ba844e | 2 |
| agent02-m5-diagnostics.patch | e9f93b6fe5ab65da45c15686a583bf7f199bb295 | 3 |
| agent02-recorded-clock-policy.patch | 3a86cd2170de3bc064dbc0d4132712af2598ded3 | 7 |
| agent02-v1-tree-rescue.patch | 20451676f2414d3292f8ded4e9e3933db515e898 | 1 |
| agent02-adam-speed-bounds.patch | c362039df8a362df5d50bce4c7efd8386135d8df | 1 |
| agent02-world-clock-regression.patch | 3dfa57f82295bdcc566e2db6405c1ce480208975 | 1 |
| agent02-server-release-gate.patch (SEPARATE LIVEOPS) | d5684a43e2a711ce75d530f3d7e0b4946a0b154a | 2 |

Source base blobs: tests/lead-conformance-pack.test.ts 68332015ddbbaa956d73a7d2c749800c1995519b; tests/m5-online-client.test.ts 7ab262ac19984e64e01067e2c14f96e3954364ac; shared/parental.ts 2fe51d5a292761a11e5c58ef82bd0193659f4597; shared/types.ts 64a29293c7ff7aebdd427381bc69c55c15ac7aa1; shared/create-game.ts cb6322515b3e1e87460d89fe5955268b3de8d762; server/world/room-sim.ts 37df006f17cb50be27152763a7fc1bf043fa022f; shared/companion-follow.ts ae7829d54ba1193efbc6155c767e37fc0e5e03c4; .github/workflows/deploy-server.yml c7babea9ef299e5852c3338f0dc1f45d66b3c004. Checked RoomSim join/advance/stateHash/dispose and shared/index createGame API exist. Not a typecheck.

## Runner
New docs/ci/agent02-apply-review.sh, commit 906487b235131f93e3d0eff40bbc04771a396d06, exact Git blob 0047579ad74512b90edc8fb31fe61d042ddbd8ca matches actual locally tested bytes. In a clean authorized disposable checkout at EXACT base above, locked deps installed, copy candidate patch directory OUTSIDE checkout. First run baseline agent02-private-check.sh. Then:
`TF_AGENT02_OWNER_APPROVED=1 bash /tmp/agent02-patches/agent02-apply-review.sh /tmp/agent02-patches diagnostics`
Only with further LEAD/WORLD consent:
`TF_AGENT02_OWNER_APPROVED=1 bash /tmp/agent02-patches/agent02-apply-review.sh /tmp/agent02-patches simulation`
Diagnostic mode applies two patches (test code only); simulation mode applies six (including proposed runtime policy and new tests). Gate patch intentionally excluded from both modes; LIVEOPS separate #337 review. Script rejects incorrect pin/dirty checkout/missing deps/wrong patch hash; unsets UPDATE_CONFORMANCE; checks and applies each patch, runs original and isolated shuffle M5, 3-zone conformance, tsc root/client; simulation additionally runs new regression and Adam. Captures logs and diff stat (untracked new test not shown in diff stat), reverses applied patches in reverse order on exit and checks HEAD and clean status. If rollback fails, leaves evidence, no destructive reset. Does not install, commit, push, deploy, dispatch, regenerate fixtures or run full Nightly. Full suite on baseline using prior private runner --full; candidate full run needs LEAD separate approval. Shell assumes cooperative disposable checkout, not concurrent writer. No guarantee of rollback if forcibly killed, disk failure, or external changes.

## Actual execution evidence
Local container: /mnt/data empty, node22.16.0, git2.47.3, actual git ls-remote exit128 DNS github.com unresolved. Bash -n actual script passes. Four actual guard cases exit2 (no approval, missing args, bad mode, nonrepo). Separate local synthetic git repo, copied script with only pin and patch hashes substituted to toy patches, actual git apply and reverse for both modes, stub Vitest/tsc: diagnostics green exit0 clean; simulation green exit0 clean including new-file deletion; simulation red exit1 clean; tampered patch rejected exit2 clean. Thus 8 shell cases, including four synthetic cases. Not actual game or actual patch application. Fetched remote script blob matches local. Need real pinned private execution, do not accumulate more isolated sweeps.
Suggestions #363: one reversible bundle, separate diagnostic vs runtime policy, reject stale patch bytes, preserve logs and rollback rather than force reset. No main/runtime/CI/deploy change by Agent02.
