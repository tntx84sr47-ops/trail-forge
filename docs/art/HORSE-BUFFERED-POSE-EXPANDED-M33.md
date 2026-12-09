# M3.3 — expanded buffered off-grid feasible search (offline reference)

Retain one-tick presentation buffer and previous fixed 120Hz selector. If ordinary bracketed re-solve cannot reproduce desired root within 3mm, search bounded fore/aft and vertical corrections on free legs individually, in pairs or together. Keep original candidates, nominal displacement <=.2m and clearance guard, unchanged joint and trunk bounds, locked targets never moved. Select nearest feasible root. This is a potentially expensive candidate search, not physical dynamics or native integration.

## Executed evidence
Actual near/mid glTF. Two interrupted speed schedules, four slopes (-18/-6/+6/+18%), 30/45/60/90/120Hz and irregular interleaved samples. Executed exact source bodies in JS isolate in slope batches, not Node CLI. 14,464 selected samples in main audit, 4,352 additional at 45/90Hz, 3,856 repeated 120Hz in off-grid audit. All accepted. 48/48 unique fixture-rate comparisons improve peak local-root step, squared step sum and sampled local acceleration versus raw causal cadence/framewise IK. Shared fixed-tick root and anchor differences and root LOD delta zero; locked target residual <=1.178e-15m. No claim of continuity at all untested times or full mesh/rider clearance.

| Rate | Worst baseline local-root step (m) | Expanded buffered (m) |
|---|---:|---:|
|30|.229810762|.176970260|
|45|.224926825|.138272808|
|60|.222988137|.102150919|
|90|.229495618|.072341571|
|120|.233128095|.055649446|
|irregular|.234257568|.042804438|

Irregular worst step .154994801 (previous buffered) -> .042804438; raw baseline .234257568. Downhill -18% schedule 0 .075494109->.015969937, schedule 1 .071673458->.018651131 (raw baseline). Irregular squared steps 1.892706534->0.158778943m²; max sampled local acceleration 52133.497->4205.091m/s². 120Hz worst still .055649446m (~6.68m/s), above pilot 3m/s threshold. Modeled one-tick delay 8.333ms, not measured latency. Reproduce with `node data/art-manifest/horse-buffered-pose-expanded-audit.mjs [slope]` and `node data/art-manifest/horse-buffered-pose-expanded-offgrid-audit.mjs [slope]`. Previous raw and buffered reference remain unchanged. No production promotion.

## Next gates
P0 ART: reduce worst fixed-step residual and bound candidate work; instrument solver invocation counts, profile native execution before choosing search budget. Test unseen terrain/commands, gait changes, stops, turns and full event lifecycle. P0 QA/WORLD: native Godot/Metal input/timing/mesh/saddle/rider tests on Apple, compare visual capture and actual latency. No native render, device cost or physical inertia verification performed. Isolated branch only.
