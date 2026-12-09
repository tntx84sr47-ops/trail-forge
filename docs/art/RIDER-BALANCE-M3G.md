# M3g — mounted balance after dynamic hoof correction

Extends M3d/M3f; does not duplicate horse models or touch game authority. M3.3 root-continuity work remains separate. No native runtime hook or claim of physical balance.

## Implementation
- rider-portable.mjs exposes poseOnHorse for externally corrected glTF local node TR. Reconstruct saddle/head attachment frames from accepted horse pose; keep saddle-relative pelvis and solve both legs and arms against corrected stirrups/grips. Preserve existing pose() entry and default behavior. Validate finite normalized pose input and balance parameters.
- Optional stabilization (0..1) slerps the yaw-aligned saddle orientation toward upright before applying original gait pitch; .65 is pilot default in replay adapter, not a measured human response. Acceleration and lateral acceleration apply bounded lean/bank, capped at 4.42 degrees each. Assumes horse-local yaw-aligned frame; never remove actual world heading. Reference acceleration is derived from the same smoothstep speed blend used by M3f, not physics acceleration or terrain-force data.
- rider-portable-tack.mjs now rotates saddle surfaces and normals, stirrup crown/strap offsets, bit-ring geometry with their attachment orientations. Dynamic reins follow current hand/bit endpoints. No actual fixed-length rein physics, leather deformation or mesh clearance. No runtime rebuilding policy change; use cached static local geometry in native implementation.
- rider-balanced-replay.mjs adapts only fully admitted M3f sequences, rejects null or non-admitted replays, keeps gait phase/time/blend consistent with corrected horse frame. No attempt to bypass steep terrain blocker.

## Numerical evidence
Equivalent assertion bodies executed in JS isolate on exact committed near/mid glTFs and modules. Node CLI, tsc, Godot, visual renders and physical devices not run.
39 admitted M3f sequences, 2145 frames each LOD; 57 of 96 scenarios still blocked (including all 20-degree tests). For accepted samples:
- Keeping the original uncorrected rider pose against corrected attachment targets gives max foot discrepancy 232.30mm and hand discrepancy 317.26mm (includes terrain/root translation and orientation differences; not a measured old runtime bug). Re-solving returns max 1.67e-15m foot and 1.04e-15m hand analytical target error. Rein endpoint error <=1.04e-15m. Near/mid target difference <=9.33e-16m.
- Rigid rider inherits up to 10 degrees change relative to authored core orientation; stabilization alone reduces this to 3.5 degrees (65% by design). Separate acceleration lean up to 4.412 degrees. No center-of-mass/force, physical stability or comfort claims.
- 702 tack mesh configurations checked (39 sequences x 3 frames x 3 canonical sets x 2 LODs), finite geometry/index range, no degenerate triangles, max normal length error 6.67e-16, saddle rigid-transform vertex agreement <=4.48e-16m.
- M3d existing 850 pose / 96 mesh audit and M3e 337 mount / 24 transition audit assertion bodies rerun after modifications, passed unchanged numeric results. No actual Godot render or native rig review.

## Native contract / limits
Apply corrected horse local pose first, then compute saddle/bridle frames and rider bones in the same coordinate frame. Native skeleton rest-relative transforms need explicit conversion. Do not translate rider twice or rotate a world-space rider by a second horse-root transform. Reject invalid or unavailable corrected sequence; current adapter is offline only. Actual acceleration input should come from authoritative movement presentation, filtered and bounded; no changes to commands or gameplay. Need actual pelvis/spine split, authored biomechanics, saddle/leg mesh clearance, rein length, slope/cross-slope/turns, joint limits, physical-device performance and independent native verification. The current tests do not prove safe motion on a 20-degree grade or physical balance.

## Suggestions
1. P0 WORLD/ART native matched replay of rider and tack after trunk correction, inspect hand/boot/horse mesh clearance and ensure no double transform.
2. P0 ART finish predictive touchdown and steep terrain feasibility before expanding gait repertoire; keep blocked sequences out.
3. P1 ART use independent pelvis/spine joints and authored balance, acceleration and turning poses; validate joint swing/twist on actual assets.
4. P1 ART fit adjustable reins and cache static tack local meshes; use bounded updates of dynamic rein vertices only.
5. P1 WORLD profile one/four/twelve mounted actors on actual iPhone and MacBook M2, report render and skeleton CPU cost, frame-time and thermals.
