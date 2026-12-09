# M3.3 — event-triggered adaptive correction, offline reference

Extends the isolated transfer experiment, without modifying #826 or main. Replace fixture-specific .275/.675s timestamps with quality changes or >.025m adjacent raw local root step, expanding trigger neighborhood ±9 samples at 120Hz. Transfer bounded corrections relative to nominal local targets; same IK and clearance guards. Baseline and candidate use entire trajectory; this is NOT a causal runtime solver. First test velocity weight 8; when comparison fails, retry 20/40/80; choose passing minimum peak then squared steps. Preserve original full trajectory if all fail. Selection evaluates all phase offsets at 30/60Hz from 120Hz trajectories, peak acceleration and squared step sum; does not prove independent low-rate simulation.

## Executed evidence
Run `node data/art-manifest/horse-gait-adaptive-transfer.mjs`. Exact source functions and matrix assertion bodies evaluated in JS isolate on actual decoded near/mid glTF; CLI not separately run. 4 gaits x 3 speed factors x 3 slopes x 121 frames x 2 LODs = 8,712 accepted selected poses, 0 rejected. 36/36 selected trajectories non-regressive against peak-first baseline, including two baseline fallbacks. 13/36 improve 120Hz peak (Canter 4/9, Gallop 9/9). Maximum locked target residual 1.138e-15m; root LOD delta 0. Four of nine gallop fixtures still exceed proposed 3m/s threshold (baseline seven). No claim of world movement or physical acceleration measurement.

| Matrix metric | Baseline | Selected |
|---|---:|---:|
| 30Hz all offsets max (m) | .172076526 | .154647811 |
| 60Hz all offsets max (m) | .151415013 | .151415013 |
| 120Hz max (m) | .145124682 | .103031632 |
| Peak sampled local acceleration (m/s²) | 2477.575721 | 1546.163465 |
| Sum squared adjacent steps (m²) | .574979128 | .324716891 |
| Gallop squared steps (m²) | .494534112 | .248593191 |

First event-only candidate failed 3/36: Trot x.9/+12% acceleration 83.28->117.08; Canter x1.1/-12% 30Hz .052335->.053549; Gallop x1.1/+12% 30Hz .172077->.187840. Narrowing trigger neighborhood to 3/0 samples did not fix these. Multi-objective retry at weight 80 resolves worst gallop with .154648m 30Hz peak and .103032m 120Hz peak. Trot/Canter fall back to baseline; no claim these candidate regressions were solved. General triggers can activate all 121 frames in gallop; cost not yet measured. Remaining matrix peak ~12.36m/s, far above target.

## Suggestions / next gate
P0 ART: solve remaining uphill feasibility and add multi-horizon constraints to graph instead of relying on post-selection; test unseen slopes/speeds, starts/stops and turns, independent variable-dt simulations. P0 WORLD/LEAD: coordinate predictive terrain/rider owner; verify skin/hoof/attachment clearance and matched native visuals; no merge before native/device gates. P1 optimize candidate budget and causal horizon for iPhone and MacBook M2 8GB; evaluate independent 30/60Hz runtime, frame time and memory. No actual Godot/Metal or Apple hardware/visual verification performed.
