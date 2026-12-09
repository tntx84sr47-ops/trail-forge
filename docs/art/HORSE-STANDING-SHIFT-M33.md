# M3.3 — standing posture shift and ground reach study
Two 6-second neutral-ended unmounted-only clips, root ±6cm horizontal, up to 5.5cm lowering and ±1.2° pitch around body pivot. Exact sagittal two-link IK at keys maintains rest ankle positions and horizontal hoof orientation, unchanged leg lengths. No forces/center of mass or physical weight distribution solved; presentation only. No topology/skin changes. Optional export only; no overwrite.

## Executed audit
Exact source functions executed in JS isolate against actual near/mid complete glTF after raised reach stage. Variants in memory, Node CLI not independently executed. 30Hz keys with 120Hz interpolated quaternion/translation audit of actual hoof mesh vertices using inverse binds. Ground reach is a coarse sampled feasibility study, not collision/biomechanical proof. Selected lowest muzzle point under pitch transform is an approximation (not exact minimum after pitch). The more extreme .28m lowering is a diagnostic, not approved natural grazing. No ground-graze clip emitted; no jaw animation, inter-part collision, full posed mesh or native Godot/Metal validation.
```json
{
  "variants": 2,
  "clips": 4,
  "frames": 2884,
  "hoofVertexStates": 611408,
  "maxHoofDisplacementM": 0.0000051537689507380434,
  "minHoofYM": -0.00000508736224548445,
  "maxRootDisplacementM": 0.06433385727430593,
  "maxRootStepM": 0.00032077856946098094,
  "maxJointDeg": [
    18.77903933621887,
    44.63616586907052,
    30.451334887799142
  ],
  "maxLODTrackDelta": 0,
  "maxAddedBytes": 81088,
  "invalidRejected": 6,
  "groundReach": {
    "near": {
      "0.1": {
        "lowestSampleM": 0.2816180475518895,
        "best": {
          "x": -0.06,
          "drop": 0.09999999999999999,
          "pitchDeg": -3,
          "neckDeg": -90,
          "headDeg": 20,
          "muzzle": [
            0.9998473473173286,
            0.2816180475518895,
            1.7250176488618396e-18
          ]
        }
      },
      "0.28": {
        "lowestSampleM": 0.11161804755188942,
        "best": {
          "x": -0.06,
          "drop": 0.2700000000000001,
          "pitchDeg": -3,
          "neckDeg": -90,
          "headDeg": 20,
          "muzzle": [
            0.9998473473173286,
            0.11161804755188942,
            1.7250176488618396e-18
          ]
        }
      }
    },
    "mid": {
      "0.1": {
        "lowestSampleM": 0.2816180475518895,
        "best": {
          "x": -0.06,
          "drop": 0.09999999999999999,
          "pitchDeg": -3,
          "neckDeg": -90,
          "headDeg": 20,
          "muzzle": [
            0.9998473473173286,
            0.2816180475518895,
            1.7250176488618396e-18
          ]
        }
      },
      "0.28": {
        "lowestSampleM": 0.11161804755188942,
        "best": {
          "x": -0.06,
          "drop": 0.2700000000000001,
          "pitchDeg": -3,
          "neckDeg": -90,
          "headDeg": 20,
          "muzzle": [
            0.9998473473173286,
            0.11161804755188942,
            1.7250176488618396e-18
          ]
        }
      }
    }
  }
}
```

## Suggestions
P0 LEAD/WORLD rebase #826 and import combined asset; inspect stance silhouette and transitions from idle/gait, reset/blend morphs, check actual ground/mesh collision. P1 ART authored neck/shoulder and jaw anatomy plus natural grazing stance and collision; do not interpret numerical ground reach as natural movement. P1 WORLD actual Apple device memory/frame time; unresolved gallop continuity remains separate.
