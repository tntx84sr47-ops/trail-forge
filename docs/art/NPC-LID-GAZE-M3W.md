# M3w — adaptive envelope and static multi-gaze witness protection

Independent continuation of #910. Existing hero glTF, no asset/runtime modifications. Two alternatives tested:
1. Smooth quintic gaze gain applied to M3v correction; 17 yaw/pitch combinations, three blink weights, two eyes. Intermediate gains are not safe: e.g. yaw -7 pitch 0, gain .16308, adds one eye pair and four self pair occurrences; yaw -5 pitch -5, gain .5, adds six eye and four self pairs. All sampled area certificates pass but this is insufficient. Reject adaptive envelope.
2. Static multi-gaze face locks. Fit on seven directions (including neutral), three blink weights, both eyes. Union the two neutral faces from M3v and 21 rotating-gaze witnesses. Restore baseline deltas on their welded vertices. Raw 21-face lock failed area certificate (min .018189, two bad); restore area while keeping 23 faces, opposite side and jaw protected. Final min .1206185885, no failures or overlap. Jaw unchanged.

## Evidence
Fit: zero new or removed eye pair occurrences on 42 eye-pose cases. Self-contact on four original fit phases 89 -> 41, one new pair occurrence. Not promoted.
Held-out rotating gaze: eight new directions x three independent blink weights x two eyes = 48 cases; 12,827 baseline eye-pair occurrences and identical candidate pair sets, zero added/removed.

| yaw / pitch (degrees, code convention) | baseline | candidate | added |
| --- | ---: | ---: | ---: |
| -8 / -4 | 1550 | 1550 | 0 |
| 8 / 4 | 1594 | 1594 | 0 |
| -13 / -3 | 1536 | 1536 | 0 |
| 13 / 3 | 1579 | 1579 | 0 |
| 0 / 5 | 1738 | 1738 | 0 |
| 0 / -6 | 1486 | 1486 | 0 |
| -4 / 11 | 1904 | 1904 | 0 |
| 4 / -11 | 1440 | 1440 | 0 |

Held-out self-contact .81/.935/.985: 10/22/44 -> 8/14/14, 76 -> 36 (52.63% reduction), one new pair at .935. 18 full closure orthographic depth checks at 96², including oblique camera, zero visible eye cells before and after. Not rendered imagery. Pitch sign follows the existing rotation implementation; do not infer anatomical up/down from sign alone (positive pitch rotates +Z toward -Y).

Reproduce: node data/art-manifest/npc-lid-gaze-audit-m3w.mjs [--strict]. Exact numerical module bodies exercised in JS isolate; Node CLI itself not run. Strict gate rejects residual/new self-contact. Baseline eye intersections still substantial; identical pair sets are a non-regression finding, not clearance. No continuous proof, native Godot, physical anatomy, device, or deployment validation.

## Registry intake
- P0: locate residual and new self-pair witnesses after multi-gaze constraints; add independent adjacent-foldover diagnostics.
- P0: maintain protected eye faces and exact pair identity on fresh gaze/blink combinations.
- P0: reviewed eyelid topology and semantic eye-contact separation; baseline contacts are not accepted by default.
- P1: investigate constrained phase-dependent trajectories rather than scalar morph blending; retain continuity gates.
- P0: keep draft; native Apple and reviewed visual acceptance required before integration.
