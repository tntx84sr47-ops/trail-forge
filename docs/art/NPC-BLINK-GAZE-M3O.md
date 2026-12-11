# M3o — gaze/camera closure and smooth blink replay

Continuation of M3n in draft #826. Additive offline files only; existing glTF, runtime, main, other agents and deploy untouched.

## Implementation
- Rigid eye rotation around actual glTF eye-node pivots, head-local +Z forward. Positive pitch raises gaze, positive yaw turns toward +X. Orthographic camera inverse rotates both neutral position and morph vectors. No eye skin or head attachment changes.
- Seven gaze configurations (neutral, ±20° horizontal, ±12° vertical, two mixed directions), five camera angles (front, ±30° yaw, ±15° pitch), three blink weights (0/.5/1), two eyes. Actual depth raster at 64² per eye, 1um tolerance; no shading, perspective, actual collision or continuous visibility guarantee.
- Proposed deterministic quintic blink: 85ms closure, 25ms hold, 145ms reopening, 8ms offset for the second eye. Clamped to [0,1], no scheduling, physiology claim, or native animation. Separate bounded gaze transition from [0,0] to [20,-12] over 100ms starting at 25ms. These are study parameters, not validated natural timing.

## Numerical evidence
Exact module bodies executed in JS isolate on existing hero glTF, M3k and regenerated M3n candidate. Node CLI, native Godot, NPC batch and Apple hardware not run. Max radius change under tested rigid rotation 1.5613e-17m.

| candidate | static eye-pose cases | full-blink cases with exposure /70 | max exposed eye footprint |
| --- | ---: | ---: | ---: |
| original | 210 | 5 | .05993% |
| M3k | 210 | 5 | .05993% |
| M3n | 210 | 53 | 1.47768% |

Worst case M3n: 49/3316 visible cells (20° inward gaze, camera pitch -15°). Previous zero front-view closure was insufficient. Exposure is a sampled projected footprint, not iris-only visibility or physical penetration.

| finite-difference metric at 1kHz, 321 samples | linear | quintic |
| --- | ---: | ---: |
| peak morph-weight velocity (1/s) | 11.7647 | 22.0568 |
| peak acceleration (1/s²) | 11764.71 | 798.77 |
| peak jerk (1/s³) | 11764705.88 | 87558.11 |
| first interval velocity (1/s) | 11.7647 | .015997 |
| closed samples | 26 | 26 |

Sampled acceleration reduction 93.21%, jerk reduction 99.26%, peak velocity increases ~87.48%. Linear slope discontinuities make finite-difference maxima dependent on sampling frequency; not physical tissue force or measured player quality. Both profiles use the same duration. The second eye delay produces maximum sampled weight difference .17538. The smooth profile has zero analytic velocity/acceleration at boundaries but is not jerk-continuous there.

Moving replay at 8ms intervals: 41 timestamps x two eyes x two profiles x two candidates = 328 eye-time cases. At simultaneous full closure, M3k had 0/4 exposed cases per profile, M3n 4/4 per profile (max 1.1875%). Timing cannot fix defective geometry. Total static and moving eye-pose observations 958, not independent hardware frames.

## Reproduce
node data/art-manifest/npc-blink-gaze-audit-m3o.mjs
Append --strict to reject sampled full-blink exposure. Strict fails on pinned models; no promotion. The CLI has not itself been run in this environment.

## Registry intake and recommendations
1. P0 ART: prioritize continuous reviewed eyelid rims, closure depth and gaze-dependent corrections; reject M3n for now.
2. P0 QA: keep this multi-angle visibility gate, add perspective/oblique views, adaptive resolution and swept mesh checks; do not interpret sampled zero as proof.
3. P1 ART: retain the quintic temporal profile as optional study; tune peak lid speed and asymmetry against reference animation before native use.
4. P1 ART: add gaze-dependent upper/lower lid tracking and bind lashes to actual rim after geometry closure; audit jaw/lips independently.
5. P0 LEAD/WORLD: no default switch until native Golden Scene, all NPC variants and Apple measurements. No hooks or deploy.
