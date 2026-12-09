# M3.3 integrated pose reference
Combines existing stance contact and trunk IK modules, without modifying either or the source glTF. Validate common clock, yaw/root and foot inputs; apply exact anchored targets first; if infeasible, progressively relax only acquisition/release targets (fully fixed contacts never move). Return explicit authored-pose fallback if the joint envelope cannot accommodate the frame. This is not a running Godot integration. No new assets or dependencies.

## Executed audit
The new exact functions and copied existing solver functions were executed in a JS isolate with actual near/mid embedded glTF tracks. Checked-in Node imports/entrypoint not separately executed. Four gaits × three speeds (90/100/110% reference) × three synthetic grades (0/±12%) × three sample rates (30/60/120 Hz), one second each. All frames counted, including rejected ones. Output slip includes authored-clip fallback samples, so it is not just target-lock accuracy. Baseline/output sums across overlapping replays, not single-run distance. Root step reports largest adjacent accepted frame translation difference across sample rates, not acceleration or perceived smoothness.
```json
{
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
}
```
Joint caps remain experimental. The synthetic terrain projection and event timing are not engine collision or force measurements. No actual skin deformation, hoof mesh clearance, swing orientation, rider sync, native rendering or Metal timing. Discrete fallback can cause popping: report, do not promote to production. #826 branch diverged and requires LEAD review/rebase. No changes to gameplay or main code.

## Suggestions
1. P0 ART: prioritize rejected gait scenarios and continuity before adding models; introduce actual swing-foot orientation and smooth bounded root selection rather than relaxing locked contacts.
2. P0 WORLD: run this exact replay through Godot on an imported horse, measure actual rendered sole contact and timing, include all fallback frames.
3. P1 ART/COMBAT: synchronize rider/tack with accepted root and joints, keep authoritative motion and visual corrections separate.
