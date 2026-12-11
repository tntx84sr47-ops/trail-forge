# M3.3 — swing-foot recovery
An opt-in wrapper around the previous integrated pose, not a replacement for the transition planner or dynamic-contact study. Calls baseline first; only attempts recovery after joint-limited pose rejection. Requires a caller-supplied world-space ground point and valid normal per eligible foot; no raycast is implemented here. It never shifts a fully locked sole. It adjusts other targets toward neutral forward reach and reduces available clearance over the supplied tangent plane, capped at 0.20m total correction; it preserves 25mm clearance where present, otherwise does not lower existing clearance. The existing joint angle caps, root limits and skin are unchanged. Actual swept collision and terrain between original and adjusted target require engine raycasts. No claim of biological motion.

## Executed replay
The source functions from the fetched baseline modules and new exact wrapper/audit executed in a JS isolate; checked-in Node entrypoint not separately executed. Same 108 one-second replays, 7668 frames, actual decoded near/mid glTF clips, synthetic slopes 0/±12%, speeds 90/100/110%, 30/60/120Hz. The extra input is a synthetic exact ground point at the raw foot. All authored fallback frames included in slip metric; sums across replays, not single horse journey.
```json
{
  "before": {
    "frames": 7668,
    "exact": 7341,
    "partial": 136,
    "rejected": 191,
    "lockedIntervals": 11016,
    "lockedIntervalsWithFallback": 150,
    "baselineSlipM": 23.989286280971594,
    "outputSlipM": 3.9931761070462177,
    "maxTargetErrorM": 1.2734335527125286e-15,
    "maxLODDifferenceM": 0,
    "maxCommonTimeDifferenceM": 0,
    "maxRootStepM": 0.24218196068066103,
    "invalidRejected": 2,
    "swingRecovered": 0,
    "maxSwingShiftM": 0,
    "minRetainedClearanceM": null,
    "maxLockedTargetChangeM": 0,
    "byGait": {
      "Walk": {
        "frames": 1917,
        "exact": 1917,
        "partial": 0,
        "rejected": 0
      },
      "Trot": {
        "frames": 1917,
        "exact": 1917,
        "partial": 0,
        "rejected": 0
      },
      "Canter": {
        "frames": 1917,
        "exact": 1907,
        "partial": 10,
        "rejected": 0
      },
      "Gallop": {
        "frames": 1917,
        "exact": 1600,
        "partial": 126,
        "rejected": 191
      }
    }
  },
  "after": {
    "frames": 7668,
    "exact": 7341,
    "partial": 304,
    "rejected": 23,
    "lockedIntervals": 11016,
    "lockedIntervalsWithFallback": 16,
    "baselineSlipM": 23.989286280971594,
    "outputSlipM": 0.7183803099211935,
    "maxTargetErrorM": 1.2827761084789717e-15,
    "maxLODDifferenceM": 0,
    "maxCommonTimeDifferenceM": 0,
    "maxRootStepM": 0.24218196068066103,
    "invalidRejected": 2,
    "swingRecovered": 168,
    "maxSwingShiftM": 0.1682964697033505,
    "minRetainedClearanceM": -5.984795992119984e-17,
    "maxLockedTargetChangeM": 0,
    "byGait": {
      "Walk": {
        "frames": 1917,
        "exact": 1917,
        "partial": 0,
        "rejected": 0
      },
      "Trot": {
        "frames": 1917,
        "exact": 1917,
        "partial": 0,
        "rejected": 0
      },
      "Canter": {
        "frames": 1917,
        "exact": 1907,
        "partial": 10,
        "rejected": 0
      },
      "Gallop": {
        "frames": 1917,
        "exact": 1600,
        "partial": 294,
        "rejected": 23
      }
    }
  }
}
``
Root step is not resolved; the maximum adjacent accepted root translation jump remains 24.22cm. Discrete fallback/candidate choices and partial-foot adjustments can create visual discontinuities. No actual native import/render, device timing, dynamic balance, anatomical validation or mesh-clearance measurement. The branch is divergent; LEAD review/rebase required. Do not promote as production animation.

## Suggestions
1. P0 ART: treat root trajectory as a time-continuous optimization problem with explicit velocity/acceleration bounds and preserve stance anchors; audit by frame rate and include fallback transitions.
2. P0 WORLD: verify swept terrain and mesh clearance for proposed swing corrections in native replay, including steps and obstacles; skip correction on missing ground or unsafe sweep.
3. P0 ART: inspect remaining rejected gallop frames and actual movement on imported rig before additional feature expansion.
4. P1 WORLD: benchmark candidate search cost on actual iPhone/M2, restrict to near horses until measured.
