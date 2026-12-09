# M3.3 — trunk tilt and joint envelope
Extends the existing four-sole terrain reference; no duplicate glTF models or gameplay rules. Pass the existing terrain solver's legs to createHorseTrunkSolver. Tilt about a body-centred pivot (0,1.25,0)m toward the average supplied normal, capped at 20° by default. Solve world-vertical root offset (±0.28m default) and local joint rotations together; test bounded root candidates, then progressively reduce tilt if necessary. Reject impossible poses, never clamp a finished IK chain and lose contact. The returned rootTranslation includes pivot compensation and must be applied with rootRotation. Local limb rotations must be applied under that root, not under a separately tilted parent. The 72°/115°/100° hip/knee/ankle quaternion-angle caps are conservative pilot parameters, not validated veterinary joint ranges or axial twist limits.

## Analytical execution
Same exact source functions executed in JS isolate with leg vectors from actual near/mid glTF. Node entry point committed, not separately run. Both compared solvers use identical new joint limits and root candidate selection, differing only by maxTiltDeg=0 versus 20; not the earlier solver's 190/225 number.
```json
{
  "scenarios": 225,
  "verticalOnlyAccepted": 101,
  "tiltedAccepted": 218,
  "recovered": 117,
  "lost": 0,
  "rejectedBoth": 7,
  "fullTilt": 203,
  "partialTilt": 0,
  "maxTiltDeg": 20,
  "maxContactErrorM": 1.0488523176472411e-15,
  "maxNormalError": 1.790180836524724e-15,
  "maxRootCorrectionM": 0.26512533108110975,
  "maxLODContactErrorM": 0,
  "maxJointAnglesDeg": [
    62.064264077019224,
    92.14151721751432,
    98.88499770555347
  ],
  "invalidRejected": 6
}
```
225 synthetic four-contact fixtures, six invalid inputs, no native import or animation/video. This solves a static four-target pose; dynamic gait needs planted contact tracking, swing targets, smoothing, toe roll, terrain raycasts, actual mesh clearance and safe fallback. Root inclination is not suspension, muscle deformation or a physically simulated gait. Do not enable runtime until visual and performance review.

## Suggestions
1. P0 WORLD/ART: replay real native contact frames and test root/attachment transform convention; verify rider, saddle and reins inherit tilt correctly.
2. P0 ART: add time-continuous stance anchors and filtered trunk orientation, verify no popping at feasibility boundaries; measure contact vs visual smoothness.
3. P1 ART: replace pilot limits with validated per-joint swing/twist ranges from licensed equine motion references and continuous authored anatomy.
4. P1 WORLD: measure CPU cost of four-limb IK with actor-count ladder before enabling beyond near horses.
