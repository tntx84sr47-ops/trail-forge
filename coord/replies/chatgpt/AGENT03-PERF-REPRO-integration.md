# Agent 03 — owner-only selective integration checkpoint

PR #1040; patch commit a0bcdaffbc24e479f1ed3d37aa2da227179ae257; patch blob e32b539f7e0552ccde97cca0cc08c2840eaa504f. Base source inspected b917448ec9f5253737b8c1142247550a9e6b65f6; all four exact blobs fetched again from current main and matched at time of receipt. No permission to edit LEAD/PERF files observed. No direct production changes.

| Path | Preimage blob | Hunks |
|---|---|---:|
| scripts/bench-eval.mjs | b120d0b6913c0daccfd6cd355954c4ba3e3c577a | 3 |
| tests/lead-bench-eval.test.ts | 81fc843ab47f6d3b7ef6784efa78e55213cb9c03 | 1 |
| client/src/render/bench.ts | 6ea30ebb5584f13fb22418b55058414f1a7719d4 | 2 |
| scripts/bench-mac.mjs | 0ca6928ed873afdb97377196a72fd21de162fc41 | 2 |

Actual verification: independently parsed committed unified diff in V8, exact context/counts, forward and reverse byte-identical for four full source files, 8 hunks, +60/-9. Not actual git apply. Before storing patch, existing exact evaluator regression 8/24 -> 24/24 and lifecycle callback fixture 8/8 with patched source. Previously isolated Node URL 8/8 and Chromium 10/10 receipts retained; not full client. New Vitest case added to existing suite in patch, NOT run. Actual local `git ls-remote https://github.com/tntx84sr47-ops/trail-forge.git HEAD` failed DNS exit128 on this pass. No full checkout, build, CI dispatch, live QA or device evidence.

## Owner application order
1. LEAD/PERF approves explicit scope and exact clean private checkout SHA. Obtain the patch file from this draft separately; do not merge entire QA branch as if it were the runtime fix. Confirm `git hash-object <path>` matches each preimage above. If any differs, re-review, do not force or use reject.
2. Save absolute patch location in PATCH, e.g. `PATCH=/tmp/agent03.patch`. From approved checkout root:
```sh
git apply --check --include=scripts/bench-eval.mjs --include=tests/lead-bench-eval.test.ts "$PATCH"
git apply --include=scripts/bench-eval.mjs --include=tests/lead-bench-eval.test.ts "$PATCH"
npx vitest run tests/lead-bench-eval.test.ts
```
3. After owner review of lifecycle and CLI separately:
```sh
git apply --check --include=client/src/render/bench.ts "$PATCH"
git apply --include=client/src/render/bench.ts "$PATCH"
git apply --check --include=scripts/bench-mac.mjs "$PATCH"
git apply --include=scripts/bench-mac.mjs "$PATCH"
npx tsc --noEmit -p .
npx tsc --noEmit -p client
npm run build:client
```
Commands not executed locally. No push/main/deploy/dispatch. Rollback uncommitted selected files with matching `git apply -R --check --include=... "$PATCH"` and reverse only applied hunks, on same private checkout before other changes. Never discard unrelated changes. Owner commit and pin review SHA before serving.
4. Serve only approved private build, assert served SHA equals candidate. Use existing browser/client tests; QA endpoint intercepted for manual/auto send, no live studio submissions. Complete real benchmark, verify emitted JSON vs Copy/Share/send; test in-run and post-done saver and visibility; confirm actual resource cleanup separately. No browser automation can stand in for actual iPhone/Mac thermal data.
5. Use existing CLI with explicitly authorized private URL; fixed High A, adaptive High B, fixed High A, fixed Ultra C, fixed High A, paired on same device and scene. Old village regression only; new Golden Scene with #09 and WORLD. Record actual effective ratio min/mean/max, governor state, heat, phase, p95/p99/worst, draws and visible quality.

## Open decisions / limitations
- The patch is intentionally narrow and does not change FPS thresholds, isolated worst-hitch threshold, legacy optional-field acceptance, expected-plan validation, warm/ablation semantics or previous-receipt trend filtering. Worst 3933.3ms can still PASS pending threshold decision; do not call full P0 acceptance complete.
- Lifecycle guards stop report mutation but do not stop interval, listeners, video or release lock. Owner must finish cleanup and handle delayed promises. Existing #1031 timestamp telemetry preserved.
- DynRes recovery remains unmodified. Stable 60Hz does not prove GPU headroom. Require actual GPU timing or approved cautious probe and rollback; avoid global detail downgrade.
- CLI patch only fixes mode/query construction, not historical trend comparability, timeout receipt, or public default. Do not use default URL under freeze.
- No public release. No new benchmark or controller. Request LEAD/PERF review, actual candidate integration and private runner. Park further duplicate proxy checks. Suggestions #363: use selective git apply and existing test suite, retain exact rollback and verify actual private served SHA. Next exact private receipt or owner response.
