# INPUT-06 private runner verification

Latest main checked: 9b6bd3d0b3dcfb21303b093c8e6dbc9f3a5ed891. All six combined-patch original blob IDs remain identical to 9927a1d:
- dispatch.ts 67fc95be7ca38677aa15329bd8da1efe335a76f3
- controls.ts 737dfa34983207c59d5e7c0e32a062ecd490fb4e
- hud.ts d3c6630620f048b81ee0100069d219e2fb460c9e
- main.ts 61e2a8f2164f7a7ed5f7211e44b23b53b6c21004
- qa-tester.ts f55cdc8a246032bf577ca34b6c31dc2ebe57419a
- sling-charge.ts e2d2e519ccfd96f79922e8e64fe26cd5db65d69d

## Executed evidence

Locally reconstructed exact AGENT06-run-private.sh from fetched content: git hash-object 7b4697e467f33ad7c611878a7a8a4c19205f40f7 matched. bash -n exit 0. Node v22.16.0. Synthetic temporary checkout, mocked git outputs and dependency executables, real Bash process/exit codes, real Node port probe and Python loopback HTTP server.

| Scenario | Expected exit | Observed exit |
|---|---:|---:|
| Missing owner approval | 2 | 2 |
| Missing args | 2 | 2 |
| Short SHA | 2 | 2 |
| Relative patch path | 2 | 2 |
| HEAD mismatch | 2 | 2 |
| Dirty worktree | 2 | 2 |
| Patch hash mismatch | 2 | 2 |
| Reverse check failure | 2 | 2 |
| Missing dependency | 2 | 2 |
| Missing regression | 2 | 2 |
| Regression hash mismatch | 2 | 2 |
| Unit stub fails, later stages not run | 17 | 17 |
| Occupied port | 2 | 2 |
| Stubbed all-success route | 0 | 0 |
| Actual loopback fixture server stopped after runner | closed | closed |

15/15 fixture checks pass. First batch completed 12 cases before command timeout; second batch explicitly reran port and success and checked server cleanup. This is runner control-flow validation, not actual git reverse applicability, project tsc, Vitest, Playwright, actual renderer, network sandbox or device acceptance. Git responses and test commands were mocked. No actual game results.

## Blocker / next step

Actual git ls-remote failed DNS exit 128 (could not resolve github.com); no checkout in local environment. Upstream main Tests run 48466407753 pending and Pages run 48466407788 in progress at inspection, not evidence for INPUT-06. No approval seen in PR discussion. Candidate combined patch remains review-only. LEAD/GROK/COMBAT must approve and integrate once in a private clean checkout, bring seven exact regression files, run actual AGENT06-run-private.sh and collect logs; do not apply both combined and four individual patches. No main/runtime/CI/merge/deploy changes. Prior 69/69 isolated comparisons remain independent, not combined acceptance.
