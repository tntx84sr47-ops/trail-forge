# M3.3 — offline root trajectory selection
Adds optional rootPreferenceY to existing trunk solver; default unchanged, root correction envelope remains relative to original preferredY. Offline sequence planner uses 120Hz uniform frames, default joint/root caps, enumerates up to 18 additional candidate requests per accepted frame and retains original candidate. Dynamic programming minimizes squared root translation steps plus pose deviation; all target positions retained, no post-IK smoothing. Rejected frames stay explicit authored fallback. Not suitable for live streaming without measured bounded lookahead; does not enforce hard velocity/acceleration limits. No dependencies or model replacements.

## Executed audit
Exact fetched baseline and new functions executed in JS isolate on actual decoded near/mid glTF. 36 one-second sequences, 4356 frames per LOD, fixed 120Hz plan; 30/60Hz metrics are subsamples, not independently planned rates. Includes fallback transitions in root step metric. Same gait/speed/plane combinations as swing-recovery audit. Node entrypoint not separately executed.
```json
{
  "sequences": 36,
  "frames": 4356,
  "accepted": 4344,
  "rejected": 12,
  "changed": 710,
  "maxTargetErrorM": 1.2827761084789717e-15,
  "maxLockedChangeM": 1.2827761084789717e-15,
  "maxLODDeltaM": 0,
  "before": {
    "30": 0.24218196068066103,
    "60": 0.20933793391344155,
    "120": 0.21255136730026644
  },
  "after": {
    "30": 0.18920625618420905,
    "60": 0.20933793391344155,
    "120": 0.21255136730026644
  },
  "worstRootSpeedBefore": 25.506164076031972,
  "worstRootSpeedAfter": 25.506164076031972,
  "sumSquaredStepBefore": 1.5275801570407734,
  "sumSquaredStepAfter": 1.0065170561081642,
  "invalidRejected": 3
}
``
Squared-step sum reduced 34.1%; max 30Hz step reduced 21.9%. Worst 60/120Hz steps unchanged; 12 rejected frames unchanged. Peak estimated root translation speed remains 25.51m/s, a serious discontinuity (not gameplay speed). All accepted poses retain previous targets and pilot joint caps. Not native rendering, collision, motion capture, biomechanics or device evidence. No production promotion; existing #826 diverged and needs LEAD review/rebase.

## Suggestions
1. P0 ART: inspect remaining fallback and hard constraint intervals; introduce explicit feasible velocity/acceleration envelope and replan swing targets before contact events, not after IK.
2. P0 WORLD: inspect same replay in Godot; assess actual root/hoof mesh and rider attachment movement. Do not treat sum-squared metric alone as visual acceptance.
3. P1 ART/WORLD: offline bake stable motion first; measure bounded real-time candidate costs before mobile integration.
