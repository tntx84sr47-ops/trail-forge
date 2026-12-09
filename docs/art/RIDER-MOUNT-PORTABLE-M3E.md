# APPLE-FIRST M3e — stationary mounting and phase-aware gait study

Extends draft #826 M3d; no production hooks, no new game state, no changes to inventory/economy or authoritative mount approval. Pilot adult hero and adult bay only, level ground.

## Implemented
- Stationary mounted Idle uses the actual horse glTF rest transforms and constant rider targets, not a frozen walking frame. No new exported Idle horse clip.
- rider-mount-portable.mjs: 2.8-second left-side mounting contact sequence (negative horse Z), eight staged keys with smoothstep interpolation, pelvis path, left boot to stirrup, right-foot ground support then rise, right-hand saddle support then release, elevated right leg swing, final rein grip and exact stationary mounted join. Dismount is the reverse pilot, not a separately authored dismount. Core and limb rotations are reconstructed from current hero skeleton dimensions. Outputs local glTF node transforms; no claim of physical balance, surface collision, full mesh clearance, authored animation or native motion quality.
- horse-transition-portable.mjs: offline analysis of neighboring gait pairs. Samples actual source clips through M3d blend, integrates blended reference speeds and reconstructs world-travel ankle/sole proxy. Tests 24 candidate destination phases on 60Hz, 0.45s transitions. Uses existing HORSE-2 offsets and duty fractions; compares nominal shared-contact intervals and penalizes disagreement, penetration and loss of contact samples. Rejects any candidate increasing measured slip or sole proxy penetration against same-phase baseline, or retaining less than 85% of baseline contact sample count. Not a physical foot lock, no authoritative movement timing, no runtime search on phone.

## Evidence
Node audit: node data/art-manifest/rider-mount-portable-audit.mjs
Equivalent assertion body executed in JS sandbox against exact committed code and glTF data; Node CLI, native Godot, tsc and devices not run.
- 337 normalized samples for mounting and reversed dismount and matching Mid LOD; 120Hz over 2.8s. Max analytical boot target error 1.18e-15m, hand error 1.03e-15m; ground and stirrup declared-support drift <=1.17e-15m. Reverse pose component error 7.64e-15; final mounted join and sampled LOD pose difference exactly zero. These are solver point checks, not full boot/hand meshes or collisions.
- 24 adjacent-transition cases (six directions x four starting phases). 20 improved composite objective, four retained baseline. Total sampled horizontal displacement on nominal stance intervals 6.3326m to 4.6383m (-26.76%); composite objective 10.4216 to 7.1055 (-31.82%). Minimum selected contact coverage ratio 89.47%. Worst sole proxy penetration 55.78mm to 54.07mm; this remains unacceptable for production. Sample sets can differ, so aggregate displacement is not a strictly identical-contact comparison. Selection guards prevent regression under the chosen metric, not under arbitrary gameplay speed/terrain.
- Stationary mounting has no modeled momentum, gravity, saddle/coat collisions, lateral horse motion, authored balance, emergency dismount or alternative side/age fit. Rest horse is a static procedural pose, not a validated standing animation. Smoothstep knots stop velocity at staged targets, requiring visual review for natural pacing.

## Native acceptance
WORLD/LEAD: preserve authoritative mounted/unmounted event and failure/interrupt semantics; only play after approved eligibility, stable horse and clear mount side. Animation state never changes ownership or grants equipment. Do not replay mounted animation after reconnect from a stale presentation state. Port to native rest-relative pose convention and single phase clock; verify actual arm, boot, horse and clothing contact in side/front/rear camera views. Use an authored separate dismount, right-side variant and independent age/build fit after contact review.
Next gate: fix transition foot planting with actual terrain/support constraints, continuous root correction and step release, validate actual hoof sole meshes at 30/60/120Hz. Precompute phase candidate tables only after validating against movement-speed contract; no brute-force planner in runtime. Require actual matched Godot render and device profiling before any visual quality claim.

## Suggestions
- Author distinct mount/dismount sequences with realistic balance and interruptions, valid sides and body-size-specific reach.
- Add obstacle and horse/rider capsule plus skinned mesh clearance gate before mounting.
- Use explicit stance-foot locking and terrain IK; require sole penetration <5mm as provisional flat-ground target before promoting transitions.
- Measure normalized drift per comparable stance interval as well as aggregate slip; precompute accepted phase table rather than searching in render loop.
- Capture matched side/quarter clips and actual iPhone/M2 frame-time before promotion; preserve game authority and existing web build.
