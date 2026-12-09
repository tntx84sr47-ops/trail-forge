# M3.3 — expanded causal free-leg search (NOT PROMOTED)

When existing candidates cannot achieve 3m/s local root step target, test bounded fore/aft shifts of unlocked legs individually, in pairs or together, plus limited lowering. Preserve locked targets, existing IK joint/root limits, nominal correction cap .2m, clearance floor min(previous clearance,.025m). Prefer smallest root step if either candidate exceeds target; otherwise existing weighted score. Render re-solve transfers previous tick correction only within matching contact event, then validates candidate against current terrain and limits. No future frames, no physical dynamics claim.

## Executed evidence
Actual near/mid glTF, existing causal cadence and fixed 120Hz driver, two interrupted command schedules and four slopes. Initial full invocation timed out; all eight fixtures then completed in three slope batches (18% uphill, +/-6%, 18% downhill), 14,464 selected render samples across LODs and rates accepted; common fixed-tick root/anchor and root LOD discrepancies zero. Locked residual <=1.178e-15m. Exact experimental selector/re-solve bodies executed in JS isolate; optional CLI slope parameter added afterward for reproducing batches; Node CLI not run.

| Rate | Baseline worst local step (m) | Expanded worst (m) | Peak-regressive fixtures |
|---|---:|---:|---:|
|30|.229810762|.176970260|0|
|60|.222988137|.102150919|0|
|120|.233128095|.055649446|0|
|jitter|.234257568|.254481835|4|

All 24 fixed-rate fixture/rate peak comparisons improve; all eight fixed-rate 120Hz max sampled acceleration comparisons improve. Worst 120Hz sampled local acceleration 6612.224->1028.033m/s²; sum squared steps 2.304676->.271189m². At +18% uphill 120Hz peaks .233128->.055649 and .232166->.055586. Both still exceed the proposed 3m/s target. Off-grid render transfer reduces aggregate squared steps versus uncorrected render re-solve but does not eliminate jumps; four peak regressions remain (both +/-18% schedules), and jitter acceleration can regress even on mild slopes. Full worst jitter acceleration 52133.498->77376.124m/s². Not a smoothness acceptance. No claim of physical acceleration, actual device cost, native scene/mesh/rider safety or render quality. Candidate search is potentially expensive; timeout is harness limitation, not a device benchmark.

## Next gates
P0: render-time feasible correction across contact transitions with explicit multi-horizon bound, independent off-grid 45/90Hz and irregular samples; investigate remaining 3m/s exceedances without relaxing contact limits. P0 QA/WORLD: native Godot/Metal matched visual, whole mesh/saddle/rider clearance, Apple CPU and memory budget, turns/nonplanar ground. Preserve current baseline until verified. Isolated branch, no merge or main edits.
