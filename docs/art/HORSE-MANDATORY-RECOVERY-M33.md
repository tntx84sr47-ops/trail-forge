# M33-A — mandatory raw recovery (issue #940, ACTIVE)

Separate mandatory raw frame recovery from optional presentation search. Preserve integrated base and swing candidate enumeration order, rejection reasons, joint/clearance/locked contact rules. Precompute per-leg local contact, ground and free targets once when swing recovery is entered. Combine frame-local exact candidate cache and height memo, reset both at each solve via createOptimizedMandatoryHorseRecovery. No approximate cutoff or budget exhaustion substituted for physical rejection; immutable rig/input/output and pinned solver assumptions remain. The current implementation is not installed in the gameplay pipeline.

## Executed evidence
Existing near/mid portable glTF, 16 fixtures (four schedules, original slopes -18/-6/+6/+18%, holdout slopes -12/-3/+9/+15% as applicable), each 481 interleaved samples over two seconds, 15,392 full serialized output comparisons per audit, all identical and accepted, 1,840 swing-adjusted samples, max locked residual 1.298e-15m. Repeated audit for prepared transform-only path, exact candidate cache path, and final composed wrapper. Do not count repeated runs as new distinct scenarios. Exact JS function bodies executed in isolate; Node CLI not separately run.

| Near LOD mandatory raw path | Original | Optimized |
|---|---:|---:|
| Local coordinate transform calls (including base recovery) | 133518 | 59958 |
| Actual trunk solver calls | 18208 | 17308 |
| Worst actual solver calls per invocation in tested matrix | 47 | 47 |

Transforms reduced 55.09%, actual calls reduced 4.94%. On two +18% scenarios combined transforms 48707->10330. Final wrapper observed max limb attempts 378 per invocation across LODs; total near limb attempts 46136. These counts exclude optional search, internal contact math, allocations/key costs, rendering and native runtime. No FPS claim.

Static conservative upper bound from pinned algorithm: integrated tries <=5 candidates, swing loops <=16+4*25=116, hence <=121 trunk solve requests per valid invocation; <=5 tilt levels *18 candidate heights *4 leg attempts each = <=43560 leg attempts before caching/early failures. These are theoretical ceilings, not measured device cost or new arbitrary runtime caps. Do not truncate mandatory solver to the observed 47/378 maximum; unseen motion can exceed it. A tighter worst-case and elapsed-time acceptance require more evidence.

Reproduce with node data/art-manifest/horse-prepared-swing-recovery-audit.mjs, horse-prepared-swing-cache-audit.mjs and horse-mandatory-recovery-audit.mjs. Original and held-out gallop only; exact raw recovery comparison, not combined optional presentation or 30/45/60/90Hz acceptance. No native Apple timing, visual capture, mesh/rider/terrain validation. No merge/deploy.

Next A: precompute optional candidate generation ground transforms and exact duplicate target construction; check combined mandatory + optional profile against unlimited reference and gate every tested rate. Keep exact mandatory fallback. B-H remain reserved in #940; no overlap with independent QA or WORLD. Native profiling remains a promotion blocker.