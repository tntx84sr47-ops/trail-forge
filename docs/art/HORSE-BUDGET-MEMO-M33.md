# M33-A — bounded optional height memo (issue #940)

A remains ACTIVE; B–H reserved, no overlap with M3h/WORLD or independent QA. Combine the exact height memo with optional solver-call and limb-attempt caps. A partially evaluated height is never memoized. Mandatory raw recovery remains separate, and candidate generation, cache key creation and lookup work are not capped. No joint/contact limit relaxation. Preserve unlimited exact reference and do not enable a budget profile by default in gameplay.

## Executed evidence
Exact JS function bodies executed in isolate on existing near/mid glTF. Training matrix: two prior interrupted speed schedules x slopes -18/-6/+6/+18%, 120Hz and jitter. Held-out matrix: two new seven-command schedules x slopes -12/-3/+9/+15%, same rates. 128/1536, 192/1536, 256/1536 tested on original matrix; 192/1536 and 256/1536 on holdout. Additional 256/2048 diagnostics at +9/+15% holdout. Independent 45/90Hz tests with repeated 120Hz on original +/-18% and held-out +9/+15%, two schedules each. All tested selected poses accepted; shared-tick root/anchor and LOD root delta zero within audit tolerances. Reference is unlimited prepared solver (not raw IK). Metrics are sampled local root displacement, squared step sums and sampled acceleration, not physical forces or render quality.

| Optional caps calls / limb attempts | Original 120Hz+jitter comparisons passing all 3 metrics | Held-out 120Hz+jitter | Extra 45/90Hz |
|---|---:|---:|---:|
|128 / 1536|12/16|not run|not run|
|192 / 1536|16/16|12/16|not run|
|256 / 1536|16/16|16/16|16/16|

192 has four held-out energy regressions, worst about +0.53%; 128 has four original energy regressions, worst +3.24%. 256/1536 passes all 48 unique comparisons in tested coverage, not exact pose equivalence. Gate module `horse-motion-budget-gate.mjs` was separately executed on reruns of all four selected matrix batches (16+8+16+8, all pass); verifies completeness, no rejected poses, lock residual <1e-8m, shared-tick/LOD root and anchor deltas, per-fixture metrics and reported caps. 18 synthetic gate checks passed, including missing fixture, duplicates, bad metric, work limit and contact regression. This is a numerical candidate profile, not native approval. 27,456 unique selected sample evaluations across two LODs for this profile (includes 4,352 extra 45/90Hz samples; excludes repeated 120Hz runs). No separate Node CLI execution. 30/60Hz not re-run for this budget, nor full off-grid rates on all slopes.

| Near LOD optional workload, original matrix (one fixed sequence and off-grid set per fixture) | Unlimited prepared | 256/1536 memo |
|---|---:|---:|
| Fixed actual solver calls | 63259 | 62924 |
| Off-grid actual solver calls | 29646 | 29342 |
| Total solver calls | 92905 | 92266 |
| Fixed limb attempts | 421167 | 227206 |
| Off-grid limb attempts | 162730 | 153194 |
| Total limb attempts | 583897 | 380400 |

Limb attempts -34.85% vs unlimited prepared, -2.36% vs unlimited height memo (389589), -21.23% vs prior approximate 128/1536 budget (482919; different candidate policy). Capped 256 calls and 1536 limb attempts per optional invocation, not per whole horse/frame. On holdout selected profile 96231 calls and 354854 limb attempts (no matched aggregate original baseline here). No device timing, FPS, memory or latency inference. Worst holdout 120Hz local step .070173500m (~8.42m/s), jitter .055437065m; absolute 3m/s pilot threshold remains open, even though reference comparison passes.

## Reproduction
Run `node data/art-manifest/horse-budget-memo-trunk-audit.mjs .18 256 1536` with each original slope; `node data/art-manifest/horse-budget-memo-holdout-audit.mjs .15 256 1536` with each held-out slope; off-grid variants `horse-budget-memo-offgrid-audit.mjs` and `horse-budget-memo-holdout-offgrid-audit.mjs` on tested slopes. Use evaluateMotionBudget with the matching slopes/rates and profile caps on complete JSON output. Gate synthetic check `node data/art-manifest/horse-motion-budget-gate-check.mjs`. CLI entrypoints not independently executed.

## Next gates / suggestions
A P0: bound mandatory raw recovery and generation/key overhead, candidate prioritization without metric regression, verify additional rates and unrelated held-out motion, native allocation/time profile before choosing a device preset. B P0 gait/stop and C P0 local turns remain reserved; coordinate existing predictive terrain/rider owner, do not touch movement authority. P0 WORLD/QA actual native Apple scene, timing, mesh/saddle/rider clearance and input latency; no render or actual hardware evidence here. Isolated branch only; no merge/deploy.