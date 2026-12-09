# M3.3 — slope contact, portable horse pilot
Reference math only; existing horse near/mid glTF and rider files unchanged. Uses their 19-joint rest skeleton and sole offset from the original generator. Coordinates +X forward, +Y up, metres; caller converts world hits into a yaw-aligned horse frame. Four supplied sole centers and normals -> common vertical trunk correction and local hip/knee/ankle quaternions, or explicit rejection with reason. No runtime, gameplay, terrain physics or server authority changes.

## Executed analytical audit
Executed the exact source functions in a JS isolate using the actual near/mid glTF JSON from the existing portable branch. The checked-in Node entry point is provided but was not separately executed in Node here.
```json
{
  "valid": 190,
  "rejectedTerrain": 35,
  "rejectedInvalid": 6,
  "maxPositionErrorM": 8.886119947416683e-16,
  "maxNormalError": 1.929178172711046e-15,
  "maxQuaternionError": 4.440892098500626e-16,
  "maxPlaneErrorM": 5.095750210681871e-17,
  "maxRootCorrectionM": 0.2761927186322925,
  "maxLodDifferenceM": 0,
  "uncorrectedMaxPlaneErrorM": 0.0367613551913978
}
```
225 synthetic combinations (longitudinal slopes ±25°, lateral ±12°, one hoof height offset ±35 mm, stride offset ±240 mm); 190 feasible, 35 rejected by the bounded root/limb constraints; both LODs agree on feasibility. Six malformed/extreme cases also rejected. Plane error uses analytical sole ellipse from generator, not decoded geometry or real terrain collisions. Numerical alignment is not evidence of animation quality. The uncorrected comparator assumes an untilted sole at the same contact center, not a prior in-engine recording.

## Integration boundaries
Do not apply to all gait frames blindly. No stance state machine, root pitch/roll, joint twist limits, collision checks, toe roll or suspension yet. WORLD supplies measured normals and persistent stance anchors, converts coordinate conventions, and applies correction only during appropriate contact; on rejection retain prior animation and log the failure. Existing procedural horse remains a pilot; no Godot import, screenshot, native frame timing or Metal validation was performed. Existing #826 branch diverged from main and needs LEAD review/rebase. No new external assets or dependencies.

## Suggestions
1. P0 WORLD/ART: native contact replay on flat, 10°, 20° slopes and shallow steps; verify actual mesh sole clearance and hoof slip with matched video before promotion.
2. P0 ART: bounded trunk pitch/roll and anatomical joint limits, phase-aware contact blending and hoof roll; never hide infeasible targets by snapping.
3. P1 ART: authored continuous equine mesh and licensed gait reference; verify rider and tack after correcting trunk pose.
4. P1 WORLD: measure visible horses at 1/4/12 actors on iPhone and M2 before enabling runtime IK widely.
