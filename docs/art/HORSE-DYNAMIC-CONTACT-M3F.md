# M3f — dynamic planted hoof replay (M3.3 integration follow-up)

Extends M3e and reuses existing M3.3 terrain/trunk solvers on #826; no new horse geometry, gameplay rules or native runtime hook. Offline analytic plane replay only, no claim of physical locomotion or visual acceptance.

## Implementation
- Sample existing actual glTF gait blends and integrate reference speed (not authoritative game speed).
- Track world-space hoof-ball/sole-centre anchors per leg, acquire over 75ms, release over 90ms. Separate nominal stance from fully locked intervals; never label acquisition as zero-slip planting. Nominal stance schedule is the existing M3e heuristic, not force/contact detection.
- Reuse joint-limited trunk solver, track preferred root height with bounded per-frame step, solve all four contacts, preserve local limb rotations and corrected trunk transform. Rejected frames return null corrected pose, never silently accepted.
- Audit actual rigid hoof primitive vertices, decoded from POSITION/JOINTS_0/WEIGHTS_0 in both glTFs, against plane equation. Compare slip on identical adjacent valid intervals of raw and corrected replay.
- Offline search 12 destination phases, select a complete admissible sequence or null. Provisional gates: zero rejected frames, penetration <=5mm, sampled root translation step <=4m/s * dt, root rotation step <=120deg/s * dt, touchdown step <=6m/s * dt, any foot step <=10m/s * dt. These are generous pilot bounds, not biological or gameplay acceptance. Selected exact request retained for replay; do not run brute-force search in render loop.

## Actual numerical evidence
Equivalent Node audit body executed in JS sandbox against exact committed sources and near/mid glTF data. Node CLI itself, Godot, TypeScript and physical-device tests not run.
96 same-phase input cases, 55 frames each at 120Hz over .45s, 5,280 frames. 4,933 feasible; 347 rejected. At 0/10/-10/20 degrees respectively:
- Raw same-phase admitted 12/9/7/0 of 24; after offline phase selection 16/11/12/0.
- Same-phase corrected frames accepted 1289/1260/1318/1066 of 1320.
- Flat actual hoof vertex penetration before 57.31mm, after <=5.56e-13mm on feasible frames only (numerically zero). Across all feasible frames max <=7.78e-13mm. Not a proof for rejected frames or actual collisions.
- Flat matched nominal stance drift 6.8864m -> 1.4685m (-78.68%); fully locked subset 3.9975m -> 1.67e-13m, 1198 matched adjacent locked intervals. These are sums across scenarios, not one horse journey. Rejected frame pairs excluded identically on both sides. Acquisition drift retained in nominal metric.
- 39 complete selected sequences, 2145 frames per LOD, near/mid contact delta <=1.15e-15m; selected max penetration <=6.25e-13mm; max sampled root displacement 15.83mm and any hoof displacement 82.00mm per sample at 120Hz. Root delta is horse-local including vertical terrain travel; actual world acceleration/jerk and mesh deformation not measured.
- No complete 20-degree sequence admitted. Do not substitute rejected poses or hide discontinuities by counting accepted individual frames. No production transition enabled.

## Integration and limitations
Native WORLD/LEAD must supply actual game motion, support normal/position and terrain query, and transform from horse space into native rest-relative bones. Trunk corrected transform affects rider/saddle/bridle: M3d rider is NOT yet re-solved on the corrected pose. Apply same rigid root delta or solve contacts after trunk pose, then check full rider/tack clearance. No yaw/turn, steps, uneven/nonplanar surface, physics forces, independent heel/toe roll, real anatomical constraints, velocity/acceleration continuity beyond provisional gates, or actual renderer/device evidence. Current plane model cannot represent mixed contact normals. On steep ground use a future validated slower gait path, not untested fallback. Do not change authoritative horse movement/eligibility.

## Suggestions
1. Replace nominal contact heuristic with phase schedule and predictive touchdown, enforce acceleration/jerk and real support coverage; improve the 20-degree failure before native release.
2. Evaluate heterogeneous terrain samples under actual sole vertices and add toe/heel roll without penetration.
3. Re-solve mounted hero and tack from corrected trunk/head transforms; inspect mesh clearances and reins on native Golden Scene.
4. Use prevalidated phase LUT and bounded native per-frame IK; test actual 1/4/12 horses on iPhone and M2, report cost and thermals.
5. Keep strict whole-sequence rejection, then capture side-by-side Godot replay on flat/10/20 degrees with native pose/terrain logs and actual screenshots.
