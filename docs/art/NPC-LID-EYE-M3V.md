# M3v — coupled eyelid and eye-surface witness constraint

Independent continuation of #910; no asset or runtime change. Evaluated 20 blends of five M3u depth/lateral/ring settings and 12 combinations of witness-lock neighborhood and retained displacement. All comparisons use existing hero glTF. Two faces (1573, 5778) account for newly detected neutral-gaze eye-surface contacts in the M3u fit set. Restore original blink deltas on their welded vertices, zero extra rings, zero retained correction. Keep jaw channel untouched.

## Fit and held-out evidence
Four fit poses (.75/.85/.95/1 symmetric blink): self-contact 89 -> 18, new self pairs 0, new eye-surface pair occurrences 0 (M3u had 5); no removed eye-surface pairs versus M3k. Projected-area certificate min .1162011954, zero failures or overlap.

| Independent blink weights | Before | After | New self pairs |
| --- | ---: | ---: | ---: |
| .735/.735 | 0 | 0 | 0 |
| .785/.785 | 10 | 3 | 0 |
| .835/.835 | 10 | 6 | 0 |
| .885/.885 | 14 | 6 | 0 |
| .935/.935 | 22 | 6 | 0 |
| .985/.985 | 44 | 6 | 0 |
| .81/.96 | 22 | 6 | 0 |
| .96/.81 | 24 | 3 | 0 |
| Total | 146 | 36 | 0 |

75.34% reduction on fresh self-contact samples. Counts are pair occurrences, not globally unique collisions. Neutral-gaze eye result is in-sample; independent neutral-gaze eye contact at all eight held-out poses not separately audited.

## Rotating gaze holdout
36 eye-pose cases: 6 gaze directions x 2 eyes x 3 blink weights (.79/.91/1). 9373 -> 9387 total transverse head/eye pair occurrences; 48 added, 34 removed, 14/36 cases added contacts. Upward pitch +9 degrees accounts for 32 of 48 added occurrences. Other gaze angles in degrees yaw/pitch: (-17,0) 4 added, (17,0) 6, (0,-9) 0, (-12,7) 6, (12,-7) 0.
Full closure orthographic depth proxy: 18 eye/gaze/camera combinations at 96², no visible eye cells before or after. Not a shaded render.

## Reproduce
node data/art-manifest/npc-lid-eye-audit-m3v.mjs [--strict]
Exact module bodies exercised in JS isolate; CLI itself not executed. Strict gate rejects residual self and rotating-gaze eye conflicts. No continuous collision proof, physical contact semantics, native Godot, device measurements or release.

## Registry intake
1. P0: isolate upward-gaze witnesses by face and eyelid phase before selecting additional local constraints.
2. P0: reserve fresh independent gaze and camera holdout; optimize pair identity, not aggregate counts.
3. P0: preserve projected-area certificate, full closure and jaw channel; avoid releasing fixed-gaze-only solution.
4. P1: evaluate gaze-conditioned correctives and smooth transitions rather than switching morphs abruptly.
5. P0: native Apple acceptance and reviewed anatomical eyelid topology remain mandatory; no merge/deploy.
