# M3.3 — stance anchors and frame-rate independent contact targets
New reference module, independent of the other gait-transition work. Caller supplies exact touchdown/liftoff times on a common clock, a unique per-contact ID, epoch (increment on teleport/reconnect), and a terrain-projected world-space sole center and normal. Evaluate each leg with a quintic acquisition (50 ms default, limited to half stance) and release (75 ms default). Full lock follows the saved anchor, not the animated foot or the moving horse root. Reject stale epoch, invalid target, or applied correction beyond 0.24 m; caller decides safe fallback. The four-foot frame adapter outputs yaw-aligned root-relative targets for the existing trunk solver. It does not alter gameplay, root movement, collision, or the stored glTF.

## Executed audit
Exact source functions were executed in a JS isolate; checked-in Node entrypoint not separately run. The audit decodes actual embedded float32 glTF animation accessors for both existing LODs, reconstructs joint transforms and samples sole centers from all four clips. Fixture uses synthetic plane (flat or 12% grade), authoritative-motion proxy at 90%/110% of animation reference speed, and exact synthetic contact events from original gait phase/duty. It replays 2 seconds per combination at 30/60/120 Hz. Metrics sum across overlapping replays, not distance in a single run.
```json
{
  "replays": 48,
  "frames": 6768,
  "fullLockIntervals": 9936,
  "baselineSlipM": 32.415430338336314,
  "lockedSlipM": 1.951563910473908e-17,
  "maxCorrectionM": 0.22348493853941678,
  "maxRateDifferenceM": 0,
  "maxLODDifferenceM": 0,
  "maxBoundaryJumpM": 0.00002162729578048926,
  "invalidRejected": 5,
  "byGait": {
    "Walk": {
      "intervals": 3892,
      "baselineM": 3.99942750523269,
      "lockedM": 1.5178830414797062e-17
    },
    "Trot": {
      "intervals": 2456,
      "baselineM": 7.1960208160254195,
      "lockedM": 0
    },
    "Canter": {
      "intervals": 2188,
      "baselineM": 9.93317868799369,
      "lockedM": 4.336808689942018e-18
    },
    "Gallop": {
      "intervals": 1400,
      "baselineM": 11.286803329084568,
      "lockedM": 0
    }
  }
}
```
The zero-slip metric concerns only full-lock target intervals of the same contact ID, not acquisition/release or a rendered hoof. Frame-rate consistency means equal absolute time inputs yield equal outputs, not measured FPS. Boundary difference samples ±1 microsecond from each transition. No native runtime, actual mesh collision, force/weight simulation, or real terrain raycast was executed. Target feasibility in the existing joint-limited trunk solver is not measured in this batch; rejection handling and dynamic pose integration remain blockers. No assets or dependencies added. Existing #826 still needs LEAD review/rebase.

## Suggestions
1. P0 WORLD/ART: feed exact contact events and terrain raycast anchors to trunk IK in a real native replay; report accepted/rejected frames, actual slip and penetration including blends, no silently dropped samples.
2. P0 ART: integrate phase-aware swing clearance, rate-limited trunk pitch/roll and anatomically reviewed joint constraints; quantify root jitter and rider attachment displacement.
3. P1 WORLD: measure near-actor runtime cost and use event-driven scheduling/LOD only after device evidence.
