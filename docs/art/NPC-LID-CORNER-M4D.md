# M4d — outer corner clearance and late blink closure

Independent #910 continuation. Reconstruct the fixed-connectivity M4c exterior. Localize the 42 prior patch/eye transverse pair occurrences to lower temporal (outer) corner zipper triangles; witnesses include patch-relative faces 576/688 and 1265–1267/1377. New correction affects only newly generated exterior grid positions: quadratic Z lift over last five columns of each lower lid, and optional symmetric Y rim extension with eighth-power blink envelope and squared row falloff. Original head vertex records and indices remain unchanged. No inner lining.

## Fit trials
Seven prior poses × six eye/gaze cases = 42 comparisons per lift. With closure correction disabled, lift 0/1/2/3/4/6mm yields 42/25/11/0/0/0 transverse patch/eye pair occurrences. Choose 3mm, smallest tested zero-occurrence lift. This relatively large displacement is not an artist-approved shape.

At full blink, 3mm lift and six cameras (two eyes, three camera angles, neutral gaze), per-rim extension 0/40/55/59/80/120 micrometers yields total visible cells 170/67/19/11/4/3 at 96². The 80 and 120 micrometer variants introduce two transverse self-pair occurrences each. Choose 59 micrometers; no detected self pairs in that full-blink fit pose. This is a projection proxy, not physical tissue contact or a rendered appearance.

## Held-out validation
Eight poses × two eyes × six new gaze directions = 96 comparisons. Results against M4c:
| Blink positive/negative X / jaw | Patch-eye before | After | Self before / after |
| --- | ---: | ---: | ---: |
| .04/.07/0 | 29 | 4 | 0/0 |
| .31/.19/0 | 29 | 4 | 0/0 |
| .62/.42/0 | 18 | 0 | 0/0 |
| .77/.87/0 | 11 | 0 | 0/0 |
| .98/.94/0 | 11 | 0 | 0/0 |
| .995/.995/0 | 11 | 0 | 0/0 |
| 1/1/0 | 11 | 0 | 0/0 |
| .58/.84/.83 | 23 | 0 | 20/20 |
| Total | 143 | 8 | 20/20 |

No newly introduced self pair IDs across eight poses. Fold-risk counts unchanged (two occurrences in combined jaw case), zero degenerate, nonmanifold or orientation failures, 146 intentional boundary edges remain. Full closure: two eyes x three gaze x three camera directions = 18 checks; 371 -> 23 visible eye cells, nine of 18 zero. Residual eye intersections in early blink and closure leaks block release. Counts represent sampled pair occurrences, not distinct continuous collisions. No claim of anatomical shape improvement or integrated thickness.

Reproduce: node data/art-manifest/npc-lid-corner-audit-m4d.mjs [--strict]. Exact numerical bodies evaluated in JS isolate; Node CLI not run. Strict gate deliberately fails. No continuous-time proof, native render, asset export, runtime/device tests, or deployment.

## Registry intake
1. P0: identify eight held-out eye contact occurrences, constrain corner bridge curvature and verify broad gaze envelope without larger visible protrusion.
2. P0: solve residual optical leak with actual inner rim/lining and reviewed canthi; do not force overlapping exterior rims.
3. P0: preserve fixed connectivity and original head/UV boundaries; reduce M4c overlarge cut.
4. P0: integrate separately developed jaw candidate and validate continuous mixed expression.
5. P1: validate normal thickness, UVs, skinning, native Godot/Apple close-ups and performance before promotion.
