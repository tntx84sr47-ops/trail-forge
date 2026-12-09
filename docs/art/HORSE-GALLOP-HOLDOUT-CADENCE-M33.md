# M3.3 — held-out gallop and cadence coverage

## Held-out test
Actual near/mid GLTF; unchanged adaptive planner parameters from aa2935a. New speeds .85/.95/1.05/1.15 and slopes -.18/-.06/.06/.18. Executed the 16 gallop fixtures in a JS isolate; initial all-gait 64-fixture execution timed out, no result claimed for other gaits. 12/16 fixtures fully accepted (1452 frames per LOD), all 12 improved 120Hz local-root peak and passed all comparison gates; 7->2 above proposed 3m/s among the 12. Four speed 1.15 fixtures fail baseline coverage, not counted as improvements. Among 12 complete fixtures, worst 120Hz .124625792->.110281155m; worst 30Hz .222834702->.171845943m; worst 60Hz .222588787->.166004100m. New worst uphill remains open. Reproduce `node data/art-manifest/horse-gallop-holdout-audit.mjs` (Node CLI not separately executed).

## Overspeed diagnosis and recovery
At 1.15 reference speed with original clip cadence, 91/484 rejected samples per LOD (86 contact correction limit, 5 joint-limited pose unavailable). Coverage agrees between near/mid. Keep actual world translation speed and contact/IK limits fixed; advance clip phase at cadence multiplier, divide contact cycle duration by same multiplier. Four tested multipliers 1, 1.15/1.1, 1.1, 1.15. Cadence 1.1 restores 484/484 accepted per LOD, compared with 393/484 at cadence 1. Cadence 1.15 also restores coverage; 1.15/1.1 leaves two uphill rejects. 16 cadence fixtures, 121 frames each, two LODs. Exact cadence audit functions executed in JS isolate twice, with coverage assertions on final run. No actual hardware or CLI execution.

| Slope | Rejected original | Rejected cadence 1.1 | New 120Hz max local-root step (m) |
|---|---:|---:|---:|
| -18% | 22 | 0 | .075823260 |
| -6% | 19 | 0 | .025078670 |
| +6% | 21 | 0 | .037488456 |
| +18% | 29 | 0 | .120889723 |

Reproduce `node data/art-manifest/horse-gallop-cadence-audit.mjs`. Max locked target residual at cadence 1.1 <1e-15m and root LOD delta 0. Cadence tests use the existing peak-first planner, not adaptive transfer; no claim of combined acceptance. Baseline peak metrics with rejected frames include fallback discontinuities and must not be treated as comparable physical motion improvements. Cadence is a static test parameter chosen offline; not a runtime transition or a new universal speed rule. No native render, anatomy, actual terrain/skin collision or Apple performance evidence.

## Next gates / suggestions
P0 ART: derive phase-continuous cadence control for acceleration/deceleration, preserve touchdown identities and contact anchors through cadence changes, validate combined adaptive planner and independently sampled dt. P0 ART/QA: finish held-out other gaits and nonplanar terrain, turns, uphill peak; do not widen contact limits merely to pass. P0 WORLD/LEAD coordinate with predictive terrain/rider owner; no merge or production promotion without native visual and device evidence. Isolated branch, no changes to active #826 or main.
