# M3.3 — peak-first root continuity and integration gate
Existing offline planner gains opt-in peakFirst and report options; default selection unchanged. First pass finds the least possible maximum adjacent root-origin translation step within the existing discrete candidate graph; second pass minimizes existing objective under that bottleneck. A graph optimum is not a continuous IK optimum and does not guarantee a velocity/acceleration bound. Candidate poses retain the original joint caps and targets. No post-IK interpolation, no runtime behavior change. The 3m/s threshold in the audit is a proposed diagnostic gate, not a validated biological limit.

## Executed paired replay
Exact fetched functions and changed planner executed in JS isolate, actual decoded near/mid glTF, 36 matched sequences, 4356 frames per LOD at 120Hz. Node entrypoint not separately executed. 30/60Hz are subsamples. Root speed/acceleration are finite differences of local root-origin translation, NOT animal travel speed or force. Pivot metric is computed at [0,1.25,0] under selected transform, not a measured anatomical center of mass.
```json
{
  "before": {
    "sequences": 36,
    "frames": 4356,
    "accepted": 4356,
    "rejected": 0,
    "changed": 718,
    "maxTargetErrorM": 1.2827761084789717e-15,
    "maxLockedChangeM": 1.2827761084789717e-15,
    "maxLODDeltaM": 0,
    "before": {
      "30": 0.24218196068066103,
      "60": 0.1885356598462583,
      "120": 0.14786045401293546
    },
    "after": {
      "30": 0.16672244565676245,
      "60": 0.14615536407879376,
      "120": 0.14512468175673449
    },
    "worstRootSpeedBefore": 17.743254481552256,
    "worstRootSpeedAfter": 17.414961810808137,
    "sumSquaredStepBefore": 1.3449972237454624,
    "sumSquaredStepAfter": 0.8060891820509981,
    "invalidRejected": 3,
    "maxRootAccelMps2": 2477.575720676702,
    "maxPivotStepM": 0.14512468175673454,
    "scenariosAbove3Mps": 7,
    "byGait": {
      "Walk": {
        "scenarios": 9,
        "above3Mps": 0,
        "maxGraphMinimumMps": 0
      },
      "Trot": {
        "scenarios": 9,
        "above3Mps": 0,
        "maxGraphMinimumMps": 0.7206910161622582
      },
      "Canter": {
        "scenarios": 9,
        "above3Mps": 0,
        "maxGraphMinimumMps": 2.0411809472255182
      },
      "Gallop": {
        "scenarios": 9,
        "above3Mps": 7,
        "maxGraphMinimumMps": 17.414961810808137
      }
    },
    "finiteGraphMinimumMaxMps": 17.414961810808137
  },
  "after": {
    "sequences": 36,
    "frames": 4356,
    "accepted": 4356,
    "rejected": 0,
    "changed": 3362,
    "maxTargetErrorM": 1.2827761084789717e-15,
    "maxLockedChangeM": 1.2827761084789717e-15,
    "maxLODDeltaM": 0,
    "before": {
      "30": 0.24218196068066103,
      "60": 0.1885356598462583,
      "120": 0.14786045401293546
    },
    "after": {
      "30": 0.16672244565676245,
      "60": 0.14615536407879376,
      "120": 0.14512468175673449
    },
    "worstRootSpeedBefore": 17.743254481552256,
    "worstRootSpeedAfter": 17.414961810808137,
    "sumSquaredStepBefore": 1.3449972237454624,
    "sumSquaredStepAfter": 0.5749791276995191,
    "invalidRejected": 3,
    "maxRootAccelMps2": 2477.575720676702,
    "maxPivotStepM": 0.14512468175673454,
    "scenariosAbove3Mps": 7,
    "byGait": {
      "Walk": {
        "scenarios": 9,
        "above3Mps": 0,
        "maxGraphMinimumMps": 0
      },
      "Trot": {
        "scenarios": 9,
        "above3Mps": 0,
        "maxGraphMinimumMps": 0.7206910161622582
      },
      "Canter": {
        "scenarios": 9,
        "above3Mps": 0,
        "maxGraphMinimumMps": 2.0411809472255182
      },
      "Gallop": {
        "scenarios": 9,
        "above3Mps": 7,
        "maxGraphMinimumMps": 17.414961810808137
      }
    },
    "finiteGraphMinimumMaxMps": 17.414961810808137
  }
}
```
Peak worst remains unchanged; no production promotion. Further root-only candidate search on fixed targets cannot guarantee a lower peak with this finite graph. A wider experimental graph (55 additional requests) did not lower worst 120Hz peak and worsened 60Hz peak, so it was not committed. Need anticipatory swing target planning, independent mesh-ground and rider checks, native rendered comparison. #826 requires LEAD review/rebase; do not merge or enable on device without integration approval.

## Integration acceptance
1. ART: deliver actual authored meshes and a portable clip with continuous contact trajectories, then verify root/pivot velocity and acceleration with matched replay. No repeated tuning solely against aggregate sum.
2. WORLD/LEAD: import the selected near/mid glTF in Godot and show matched baseline/corrected video with hoof contact, root and rider overlays. Report model/branch/commit, all fallback frames, actual mesh clearance and frame times on iPhone and M2.
3. WORLD: measure 1/4/12 visible horses; no real-time use of offline candidate search without device evidence.
4. ART/WORLD: agree on visual continuity thresholds based on reference footage and observed native motion, not arbitrary numerical targets.
