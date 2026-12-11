# M3.3 — idle temperament and directional attention clips
Opt-in five animation clips appended to the complete 25-joint/morph portable asset. IdleCalm, IdleAlert, IdleSpirited are 12-second loops at 30 keyed samples/s with respectively 3/4/5 breath cycles (presentation values, not veterinary physiology). AttendLeft/Right are 3-second neutral-to-neutral one-shots, +Z left; explicitly not triggered by gameplay yet. Mounted version excludes neck/head rotation, preserving saddle/bridle; unmounted version turns head/neck. Ear/tail/mane movement varies per clip. No leg or trunk channels, no root motion. All clips neutral endpoints; runtime must blend from current gait/pose and preserve the existing breath track when transitioning. No actual sensory AI, idle weight shifting, eyes, feeding or sleeping yet. Existing assets and clips unchanged; optional exporter refuses overwrite.

## Executed audit
Exact functions evaluated in JS isolate on actual near/mid glTF after prior secondary/mane/body stages. Mounted and unmounted variants, all five clips. Node entrypoints not separately executed; variants in memory only. Actual skeleton transforms and raw key values checked. Angular acceleration metric measures difference in scalar angular speed, not full vector acceleration. Native render, cloth collision, actual mesh intersections, performance and physiology not validated.
```json
{
  "variants": 4,
  "clips": 20,
  "frames": 5060,
  "maxQuaternionError": 3.00995848245833e-8,
  "maxEndpointAngleDeg": 0,
  "maxEndpointWeight": 0,
  "maxAnkleShiftM": 0,
  "maxSaddleShiftM": 0,
  "maxMountedBridleShiftM": 0,
  "maxUnMountedBridleShiftM": 0.22963299300162385,
  "maxLODTrackDelta": 0,
  "maxAddedBytes": 273240,
  "maxAngularSpeedDegPerS": 62.18734292215748,
  "maxAngularAccelerationDegPerS2": 299.6416077601184,
  "byClip": {
    "IdleCalm": {
      "frames": 1444,
      "maxEarDeg": 7.214406647536567,
      "maxHeadYawDeg": 6.638604448673322,
      "maxTailDeg": 5.264848142731312,
      "maxBreath": 1,
      "leftPeakZ": 0.11558755976804762,
      "rightPeakZ": -0.09156358814523764
    },
    "IdleAlert": {
      "frames": 1444,
      "maxEarDeg": 13.377328775930293,
      "maxHeadYawDeg": 14.225578329447119,
      "maxTailDeg": 7.1895248351985614,
      "maxBreath": 1,
      "leftPeakZ": 0.2457002925268201,
      "rightPeakZ": -0.195219703150328
    },
    "IdleSpirited": {
      "frames": 1444,
      "maxEarDeg": 16.20046722337138,
      "maxHeadYawDeg": 18.019064400715198,
      "maxTailDeg": 12.110907834524369,
      "maxBreath": 1,
      "leftPeakZ": 0.30928350363399204,
      "rightPeakZ": -0.24631383382145708
    },
    "AttendLeft": {
      "frames": 364,
      "maxEarDeg": 21.928125101451492,
      "maxHeadYawDeg": 22.000000843508335,
      "maxTailDeg": 3.0395716079523005,
      "maxBreath": 0,
      "leftPeakZ": 0.37460660812436136,
      "rightPeakZ": 0
    },
    "AttendRight": {
      "frames": 364,
      "maxEarDeg": 21.928125101451492,
      "maxHeadYawDeg": 22.000000843508335,
      "maxTailDeg": 3.0395716079523005,
      "maxBreath": 0,
      "leftPeakZ": 0,
      "rightPeakZ": -0.37460660812436136
    }
  },
  "invalidRejected": 4
}
```

## Integration gate
P0 LEAD/WORLD rebase #826, import combined optional variant and confirm animation names/25 joints/weights tracks, test neutral-to-gait and attention blend, reins remain fixed in mounted mode. P1 ART idle weight transfer with all hoof contact and actual authored mesh, grazing/drinking only with tested ground reach. P1 gameplay owner: bind to awareness events and temperament metadata with cooldowns, deterministic server state if needed; visual clip does not imply AI. P1 WORLD measure native memory/frame time; added uncompressed tracks may need compression/reduction. Gallop continuity still open; no claim of RDR2 quality.
