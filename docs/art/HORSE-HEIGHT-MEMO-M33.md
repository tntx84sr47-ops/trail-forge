# M33-A — exact height candidate memo (issue #940, active)

New isolated solver reuses fully evaluated successful/rejected height candidates within a prepared geometry and tilt context. Height key includes height, hip and ankle limits; geometry/tilt context includes targets, slope limit, pivot, knee limit, angle. Preserve ordered candidate selection and construct tiltFraction from current call, not cached factor. Cache only full height outcomes, not interrupted candidates. Immutable rig/input/output contract; begin() clears all contexts each search invocation. No quantized geometry. This is the first implementation of reserved A, not a completion of A–H.

## Executed evidence
Actual near/mid portable glTF, two interrupted input schedules x four slopes, 120Hz and irregular presentation. Exact function bodies executed in JS isolate in two batches; full serialized pose comparisons against original uncached selector: 11,552/11,552 equal including repeated fixed ticks, all selected poses accepted, shared fixed tick/LOD root delta zero and locked residual within previous tolerance. 930 additional synthetic differential limit/invalid input cases equal (691 accepted, 209 rejected, 30 expected throws). Node CLI not separately run. 30/45/60/90Hz and held-out cases not rerun in this tranche.

| Near LOD optional workload (one fixed sequence + off-grid set per fixture) | Prepared reference | Height memo |
|---|---:|---:|
| Fixed height builds | 186478 | 92580 |
| Off-grid height builds | 62694 | 60510 |
| Total height builds | 249172 | 153090 |
| Fixed limb attempts | 421167 | 230823 |
| Off-grid limb attempts | 162730 | 158766 |
| Total limb attempts | 583897 | 389589 |

Total height builds -38.56%; total limb attempts -33.28%; fixed limb attempts -45.19%. Solver calls and candidate request count unchanged versus unlimited prepared reference. Comparison is against unlimited prepared search, not the earlier 128/1536 budgeted approximate mode. No speed/FPS/physical quality claim; caching has extra memory/key work. Worst fixed and jitter peaks .055649446m/.042804438m unchanged, absolute 3m/s pilot gate still open.

Reproduce `node data/art-manifest/horse-height-memo-trunk-audit.mjs [slope]` and `node data/art-manifest/horse-height-memo-trunk-limits-audit.mjs`. Next A: combine memo with budget counters, never cache an interrupted height, compare multiple candidate policies against exact reference on held-out cases, measure native allocation/CPU before selecting device profiles. B–H remain reserved sequentially in #940. No native integration, mesh/rider clearance, hardware timing or visual proof; no main/deploy/merge. LEAD/WORLD and independent QA retain existing scopes.