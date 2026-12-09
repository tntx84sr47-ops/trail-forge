# M3.3 — bounded optional IK search (experimental, NOT PROMOTED)

Layer on prepared geometry and exact candidate cache. Each optional fixed-selector or off-grid render invocation has 128 actual solver calls and 1536 leg-attempt limit. Deny additional optional candidates without changing contact/joint limits; selector starts with a valid raw base pose and retains best valid tested candidates. Mandatory raw framewise recovery is separate and NOT bounded by this adapter. Candidate generation, cache-key lookup and rejected requests also still cost work; no guarantee of total frame budget. Counters reset per invocation, cumulative statistics retained. Never substitute budget exhaustion for a physical IK failure in mandatory recovery.

## Executed evidence
Actual near/mid glTF, two interrupted speed schedules x four slopes, 120Hz and irregular presentation samples. Exact code bodies executed in JS isolate in uphill and remaining-slope batches; Node CLI not independently run. 11552 selected samples across both LODs, all accepted; shared-tick root/anchor and LOD root differences zero. All 16 fixture-rate peak local-step comparisons equal to unlimited prepared selector, max sampled acceleration unchanged or reduced in all 16. Worst fixed peak .055649446m, irregular .042804438m unchanged. This is NOT exact pose equivalence: five fixture-rate squared-step sums increase, maximum relative increase 3.23613% (schedule 0 +6% slope at 120Hz). Candidate is exploratory rather than a strict nonregression pass. 40 synthetic cap/reset/invalid-config checks passed.

| Near LOD optional workload (one fixed sequence and off-grid set per fixture) | Unlimited | Bounded |
|---|---:|---:|
| Fixed solver calls | 63259 | 54074 |
| Off-grid solver calls | 29646 | 28263 |
| Total solver calls | 92905 | 82337 |
| Fixed limb attempts | 421167 | 330649 |
| Off-grid limb attempts | 162730 | 152270 |
| Total limb attempts | 583897 | 482919 |

Total optional solver calls reduced 11.38%, limb attempts 17.29%. Worst actual solver calls per fixed invocation 256->128, off-grid 234->128; bounded max leg attempts 1536 in both. Budget reached on 160/1928 fixed invocations and 31/1920 off-grid invocations in the counted near LOD workload. Earlier raw recovery and shadow audit not included. No actual device timing, allocations, latency, native render, physical dynamics or visual acceptance. Only 120Hz and irregular were rerun, not all previous six rates. 3m/s absolute fixed-step target remains unmet.

Reproduce `node data/art-manifest/horse-budget-trunk-audit.mjs [slope]` and `node data/art-manifest/horse-budget-trunk-limits-audit.mjs`. Next P0: improve candidate priority to eliminate energy regressions, limit candidate generation/key work and instrument mandatory raw recovery; compare multiple budget profiles on held-out inputs and native device timing before choosing Apple settings. P0 movement: stops, turns, gait transitions and nonplanar terrain with WORLD owner. P0 QA/WORLD: native Apple visual/mesh/saddle/rider and input-latency acceptance. No merge or production promotion; isolated branch only.
