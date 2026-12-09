# M3.3 — fixed simulation tick / render-time IK reference (NOT PROMOTED)

Separate 120Hz stateful pose selection from render sampling. Each driver executes all elapsed fixed ticks using current input, never advances past render timestamp, uses a bounded catch-up count and invalidates itself on callback exception (caller must reconstruct). At off-grid timestamps the audit evaluates a separate phase/contact stream and re-solves IK against current targets using the last fixed pose preference. No interpolation of locked feet or future state. Command schedule is delivered at its exact boundaries; native input buffering, dropped-time policy and engine integration are not implemented. This is an experimental reference, not a physical model.

## Executed results
`node data/art-manifest/horse-fixed-pose-audit.mjs`; exact source bodies evaluated in JS isolate with existing near/mid glTF, rerun after boundary hardening. Eight fixtures (two interrupted command schedules, four slopes), four render rates (30/60/120Hz/jitter), 14,464 selected samples across two LODs, all accepted. Each fixture/LOD/rate executes 241 fixed samples including initial t=0, independent of render cadence; jitter also uses 240 render-time IK evaluations. Shared-timestamp root pose and anchor deltas exactly zero (previous variable tick selector root delta up to .152352m), root LOD delta zero. Max tested last-tick age .00608333s; this is NOT measured latency. Locked target residual <=1.178e-15m. Separate synthetic driver check `node data/art-manifest/horse-fixed-pose-driver-check.mjs`: 3608 samples at 30/60/120/240Hz including just-before-boundary and duplicate timestamps; six invalid/fault conditions rejected. CLI not run separately.

| Rate | Raw baseline peak (m) | Fixed selected peak (m) | Baseline squared steps (m²) | Fixed squared steps | Peak-regressive fixtures |
|---|---:|---:|---:|---:|---:|
|30|.229810762|.248159701|2.951542699|1.362594089|1|
|60|.222988137|.240345392|2.686164699|1.084012853|3|
|120|.233128095|.235336185|2.304675610|.833921865|2|
|jitter|.234257568|.230599605|1.892706534|1.412000648|2|

Baseline = current causal cadence with existing framewise IK; new selector = previous experimental causal pose selection at fixed ticks. At 120Hz sampled max local acceleration 6612.224->3438.086m/s² (same as previous selector). At 60Hz 1603.611->1650.556, and eight fixture-rate peak regressions total. Fixed clock resolves tested shared-time determinism, not smoothness; render re-solve also has residual jumps, and 120Hz stateful candidate cost is not measured. No production promotion, native Godot/Metal, actual Apple performance, visual/whole mesh, rider or nonplanar terrain validation.

## Next gates / suggestions
P0 ART: improve feasible root transitions and support/swing target continuity, add actual multihorizon/velocity constraints to candidate selection, investigate +18% uphill schedule 1. Test fixed tick with render re-solve continuity at independent off-grid rates, and stateful stop/turn/gait transitions. P0 QA: gate every fixture/rate, verify locked contact and skin/saddle/rider clearance in native scene. P0 WORLD/LEAD: coordinate input timestamp delivery, catch-up policy, budget and device profile; no merge until native acceptance. P1 assess whether lower simulation rate plus constrained re-solve saves CPU without regression. Isolated branch, no active #826/main modification.
