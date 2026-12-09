# M4e — work-package claim and inner rim experiment

Ownership #937 (M4e–M4k), registered in #874/#877/#910. Isolated branch only. Reconstruct M4c fixed exterior. M4d's eight held-out eye contacts occur only in negative-X eye at yaw/pitch 15/8 degrees in early blink, patch-relative faces 576 and 688. Reuse previous held-out as fit set: six lift options 3/3.25/3.5/3.75/4/4.5mm yield 8/4/4/0/0/0 eye-pair occurrences over 96 comparisons each. No new self-pair IDs; two existing fold-risk occurrences per option. Choose 3.75mm minimum tested zero; shape is not artist-approved.

## Inner rim return strip
Attach one 25-vertex posterior row to each of four exterior rim curves, using actual directed boundary edges to determine winding. Add 100 vertices and 192 triangles, 7684 faces total, fixed connectivity. Return Y .1mm away from aperture, depth sweep 0/.15/.35/.65mm. These are open inner edge strips, not full tissue lining or normal thickness. Posterior and endpoint boundary edges remain.

## New expression/gaze cases
Seven new poses × two eyes × six new gaze directions = 84 comparisons per depth. Includes asymmetric blinking and combined baseline jaw .72. At all depths, four patch/eye pair occurrences remain in exterior geometry; zero pairs on added strips. No new self pairs relative to the corresponding unlined M4e candidate, no folds/degenerate/orientation/nonmanifold flags in tested poses. 154 boundary edges with lining vs 146 without (open posterior and ends).

| Return depth | Visible eye cells, 18 full-blink depth views | Zero-visible views |
| ---: | ---: | ---: |
| 0 | 48 | 8/18 |
| .15mm | 48 | 8/18 |
| .35mm | 48 | 8/18 |
| .65mm | 27 | 13/18 |

Select .65mm as best sampled optical proxy, not complete closure. 43.75% fewer visible cells vs unlined candidate on same cases. Depth visibility is orthographic raster proxy at 96², not native imagery. Lining is not a finished solid or validated anatomical thickness. Existing 27.56% cut remains too large and 3.75mm lift requires visual review. Exact numerical module bodies exercised in JS isolate; Node CLI not run. Reproduce: node data/art-manifest/npc-lid-lining-audit-m4e.mjs [--strict]. Strict release gate fails. No native/device, texture, export, runtime or deployment changes.

## Registry intake
- P0 next M4e: locate four new holdout exterior contacts and five leaking views; use reviewed canthus/lining shape instead of blind lift escalation.
- P0 M4f: shrink cut without losing seam manifoldness or eye clearance.
- P0 M4g: combine pinned external jaw solution read-only, then independent mixed-expression tests.
- P0 M4h: sample transition schedules, prove only what is tested.
- P1 M4i/M4j: UV/normal/LOD and other NPC/viseme compatibility; native handoff M4k stays blocked until real validation.
