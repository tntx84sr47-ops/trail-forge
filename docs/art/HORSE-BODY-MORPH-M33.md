# M3.3 — localized body morph prototype
Five standard glTF morph targets: one chest/flank breathing deformation plus four localized upper-limb muscle flex targets. Masked analytic displacement in existing mesh, normal delta via local deformation Jacobian. No skeleton/mesh topology/material changes. All four gait clips receive hip-angle-driven flex weights, constant gait-specific breath baseline; separate 4s BreathIdle weights-only clip (not simultaneous breathing during gait until runtime blends independently). Other primitives receive shared zero targets; original node/skin/attachment/hoof attributes unchanged. Combined opt-in export, no overwriting. Existing default assets unchanged. Not muscle physics, respiration physiology, or professionally authored anatomical mesh.

## Executed audit
Exact functions executed in JS isolate with actual near/mid glTF after mounted secondary and mane bake. New variants generated in memory; checked-in Node entrypoints not independently run; no generated assets committed. Tests cover individual maximum target and all-target maximum bind-pose triangle states, normal length, weight loops, zero displacement of protected primitives, LOD weight parity. Does not prove posed mesh intersection, tangent shading, actual visual quality or native performance.
```json
{
  "variants": 2,
  "morphTargets": 5,
  "weightFrames": 618,
  "triangleStates": 48048,
  "minAreaRatio": 0.9883603214550376,
  "maxAreaRatio": 1.1334781941740386,
  "minFaceNormalDot": 0.9926719681633649,
  "maxNormalLengthError": 4.15737083647727e-8,
  "maxMorphM": {
    "breath": 0.015877791053007646,
    "flex.FL": 0.00892327446490527,
    "flex.FR": 0.00892327446490527,
    "flex.HL": 0.01088425051420929,
    "flex.HR": 0.01088425051420929
  },
  "affectedVertices": {
    "near": {
      "breath": 41,
      "flex.FL": 58,
      "flex.FR": 58,
      "flex.HL": 58,
      "flex.HR": 58
    },
    "mid": {
      "breath": 21,
      "flex.FL": 30,
      "flex.FR": 30,
      "flex.HL": 30,
      "flex.HR": 30
    }
  },
  "maxAddedBytes": 215832,
  "maxLODWeightDifference": 0,
  "maxLoopWeightDifference": 0,
  "protectedVertexDisplacementM": 0,
  "invalidRejected": 2
}
```

## Integration gate
P0 LEAD/WORLD import combined optional 25-joint + morph variant, validate existing consumers (19-joint assumptions and four-animation assumptions), inspect actual native skin+morph ordering, silhouette, saddle overlap and independent breathing blend. P1 ART authored anatomy/soft tissue and reference motion; P1 WORLD frame times at 1/4/12 actors. P0 unresolved gallop continuity. #826 diverged, review/rebase before promotion. No native import or Metal test performed.
