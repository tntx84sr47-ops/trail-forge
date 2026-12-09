# M3.3 — worst gallop temporal-window experiment (NOT PROMOTED)
Pinned #826 head 4c33e5ad. Single worst fixture: Gallop, reference speed x1.1, +12% slope, 1s/121 samples per LOD. Actual decoded near/mid source GLTF. Offline triangular time windows radius 2/4/6 samples, strength .5/1, weighted by unlocked fraction. Existing candidates retained; new candidates solved by existing bounded IK; cap .2m relative to nominal contact and no new clearance below min(previous clearance, .025m). Finite graph minimizes adjacent root peak first and squared-step cost second. Locked targets unchanged. Not a runtime solver; requires future frames; experimental replay mutates only copied result targets.

Exact source function bodies executed in JS isolate; Node CLI not separately run. Reproduce: `node data/art-manifest/horse-gallop-window-experiment.mjs`. 121/121 accepted each LOD; 106 selected changed foot-frame targets per LOD, max shift from previous accepted target .0439442m, locked target IK residual <1e-15m, root LOD delta 0. Sum squared root steps .142304435 -> .117718786 m² (-17.28%).

| Sampling | Baseline max (m) | Experiment max (m) |
|---|---:|---:|
| 30Hz all offsets | .172076526 | .169312596 |
| 60Hz all offsets | .151415013 | .151415013 |
| 120Hz | .145124682 | .145124682 |

Aligned-only 30Hz .166722446 -> .148182064 (-11.12%); all-phase metric improves only 1.61%, demonstrating why aligned-only acceptance is insufficient. These are subsamples of 120Hz solved trajectories, not independent 30/60Hz solves. Worst peak remains 17.41496m/s at .675s (swing-adjusted to partial-release), far above proposed 3m/s. Promotion false. No native performance/visual/mesh collision/real hardware evidence, no full 36-scenario regression.

## Suggestions / handoff
P0 ART: separate the .675s discontinuity from aggregate tuning; construct feasibility intersection across the switch and regenerate swing trajectory before the knee reaches cap, while retaining locked world contacts. P0 QA: require every subsampling phase and independent native dt tests, acceleration and all contact gates. P0 WORLD/LEAD: do not promote the experimental planner; coordinate with existing predictive terrain/rider owner, run matched native captures after actual improvement. P1 measure device cost. No change to active #826 or main.
