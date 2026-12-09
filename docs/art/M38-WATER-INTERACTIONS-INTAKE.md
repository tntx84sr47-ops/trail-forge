# M3.8 tranche 19 — shoreline / marine / rain bridge
Parent #908 at 5b9749182520d72762ed49aae4d91e8ac6f5fca4. No runtime edits. Do not duplicate MARINE-06 or M3.7 rain providers. Exact revisions and blob hashes in water-interaction-pins.json.

## Implemented
A spatially indexed barycentric point sampler over the pinned review water triangles. It removes the existing +.03m review bias; returns surface, depth, flow and implied ground, null outside footprint. Lake-first/source-order tie break. This is not the live physics water query. The pre-smoothing and visual candidates remain distinct; effects were tested on pre-smoothing water to avoid silently applying the experimental visual lift to gameplay.
A two-band animated world-space foam eligibility/coverage mask, depth fade .05–.35m, footprint attenuation, bounded rain input. No physical current speed or rendered foam claimed.
Existing MARINE-06 MarineFxPool and M3.7 rainRipple executed unchanged, not reimplemented.

## Exact pinned source results
- 18,696 pre-smoothing triangle centroids: all found in both samplers, interpolation errors <=3.47e-14m, largest sampled visual lift .102943m (vertex maximum previously .10805m).
- 56,088 foam samples at three times; 16,767 nonzero, zero beyond .35m. 56,088 rain normal samples, max tilt 5.101 degrees. Rain is the existing band-limited approximation, not individual raindrop collisions.
- One scripted rowboat route (160,-140) to (180,-140), 2m/s, 101 frames at .1s; peak 60 wake triangles, 4 splash triangles; output vertices all wet by the offline sampler. Max offset error 2.05e-16m relative to MARINE's +.018m offset; docked state clears effects. Not an in-engine boat run.
- 273,133 canonical assertions + 1,518 synthetic assertions passed in V8. Node fixture authored: node data/art-qa/m38/water-interaction-sampler.test.mjs. No full canonical Node runner, browser/native render, compiled shader, actual device or FPS measurement.
- No caustics or character contact event implementation in this tranche. No new geometry in the water surface itself. Existing MARINE effect triangles are separate.

## HANDOFF intake
- P0 WORLD/MARINE: approve live water query and reconcile visual lift with boat/wading contact. Never substitute this offline sampler for authoritative physics; wake +.018m relative to source can be hidden by the diagnostic +.03m surface or experimental lift, so bind presentation heights separately after approval.
- P0 ART/PERF: integrate foam mask with approved water shader and existing rain provider, validate temporal aliasing and blending at Apple tier budgets.
- P1 WORLD/QA: reuse canonical wading/footstep contact events for character water effects and test shore/dry transitions; no second event simulation.
- P1 ART: prepare caustic shading gated by true bottom receiver and water depth after the approved light adapter.
LEAD append once to HANDOFF and regenerate registry. No deployment or merge requested.
