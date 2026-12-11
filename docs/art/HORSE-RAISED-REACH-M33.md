# M3.3 — raised feeding/drinking reach prototype
Existing neck/head two-joint chain cannot reach ordinary ground grass in standing rest: triangle inequality lower bound for selected muzzle vertices ~0.197m above flat ground, before angular restrictions. No pretending grazing is complete. Adds bounded planar neck/head solve for elevated surfaces .50–.95m, three 7-second neutral-ended reach clips (55cm feed, 65/85cm drink). Two seconds lower, three dwell, two rise; slight dwell lift. Lowest selected muzzle vertex targets 10mm above plane, no physical contact, no jaw/tongue/swallow animation, no object placement/AI or water simulation. Unmounted only; original clips/assets unchanged; CLI refuses overwrite. Reach solver uses actual muzzle material vertices x>1.37m, rest standing origin, +X forward.

## Executed audit
Exact source functions executed in JS isolate on actual near/mid glTF after secondary/mane/body/idle bake. New variants in memory, no assets committed; Node entrypoints not separately executed. All mesh vertices skinned at existing 30Hz keys using actual inverse bind translations; ground bound and selected muzzle clearance, not full trough collision or interpenetration between horse parts. Morph weights assumed neutral for these clips; native transitions need explicit reset/blend. No between-key sweep, dynamic terrain, visual or hardware validation. 
```json
{
  "variants": 2,
  "clips": 6,
  "frames": 1266,
  "vertexStates": 2767476,
  "maxAnkleShiftM": 0,
  "maxSaddleShiftM": 0,
  "maxLODAngleTrackDelta": 0,
  "maxAddedBytes": 22788,
  "minMeshYM": -2.1100043934296764e-9,
  "minMuzzleTheoreticalYM": 0.19661928530162692,
  "invalidRejected": 14,
  "byClip": {
    "FeedRaised55": {
      "surfaceY": 0.55,
      "frames": 422,
      "minDwellGapM": 0.010000072548993266,
      "maxDwellGapM": 0.012707564726532783,
      "minAllMuzzleGapM": 0.010000072548993266,
      "minDwellX": 1.0311570790231515,
      "maxDwellX": 1.0363500272765023,
      "nominalMuzzle": [
        1.0311570784648174,
        0.5599999999464096,
        0
      ]
    },
    "DrinkRaised65": {
      "surfaceY": 0.65,
      "frames": 422,
      "minDwellGapM": 0.010000118017773674,
      "maxDwellGapM": 0.013007308425864283,
      "minAllMuzzleGapM": 0.010000118017773674,
      "minDwellX": 1.1584357236397929,
      "maxDwellX": 1.1625322229926063,
      "nominalMuzzle": [
        1.1584357361845676,
        0.6599999999937826,
        1.7250176488618396e-18
      ]
    },
    "DrinkRaised85": {
      "surfaceY": 0.85,
      "frames": 422,
      "minDwellGapM": 0.009999998221388973,
      "maxDwellGapM": 0.013116371824272721,
      "minAllMuzzleGapM": 0.009999998221388973,
      "minDwellX": 1.3463222565707387,
      "maxDwellX": 1.3488207254476312,
      "nominalMuzzle": [
        1.3463223351667377,
        0.8599999999605015,
        1.7250176488618396e-18
      ]
    }
  }
}
```

## Suggestions
P0 LEAD/WORLD: integrate/rebase #826 and verify head/neck mesh silhouette, actual trough clearance and interaction alignment in Godot before enable. P1 ART: articulated neck/shoulder reach and jaw rig, standing weight transfer or foreleg spread with hoof constraints for actual grazing/ground water. P1 gameplay: use reach metadata only with validated interaction anchor and no rider, server owns feed/water effects. P1 WORLD: native memory/frame time on Apple devices. Gallop continuity still open.
