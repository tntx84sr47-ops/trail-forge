# M4a — outer rim depth fit and head-shell integration audit

Independent #910 continuation. Fit the procedural M3z shell to seven original rim landmark pairs per eye. Use per-column interpolated landmark Z targets, squared falloff from moving rim toward anchor, linear decay with blink and a minimum forward projected eye depth across five fit gaze directions. Preserve .65mm axial layer separation. Eight trials: margins .15/.30/.50/.75mm and strengths .5/1. All yield zero transverse shell-eye hits in 30 fit cases per trial (240 occurrences of pose tests), zero shell-pair hits and adjacent fold flags in the tested shells. Select full strength, .50mm projected margin, .80 radius scale. This is not normal clearance or seam construction.

## Evidence
Nearest-column rest rim landmark Z error (28 landmarks, symmetric):
- Maximum absolute: 2.809562 -> .388182mm (-86.18%).
- RMS: 1.712158 -> .138084mm (-91.94%).
- This compares Z at nearest X column, not full 3D seam distance.

Fresh validation: both eyes x two lids x six blink phases (0/.17/.43/.71/.94/1) x six gaze directions = 144 lid-eye comparisons, zero detected transverse pairs before and after. 24 shell topology checks: zero open/winding/nonmanifold/degenerate failures, zero fold-risk occurrences. Twelve upper/lower shell checks: zero detected transverse pairs.

## Head overlap: do not overlay new shells
Compare shells against actual repaired head at matched unilateral blink, broad local face subset (vertices within .035m of eye center X/Y and Z>.11m). Both eyes, two shells, six phases: 24 cases. Pair occurrences 4404 -> 5234 (+18.85%). IDs of local subset not stable across phase; counts are sampled occurrences. More intersections are a real blocker for overlay. No old face geometry removed.

| Blink | Sum before | Sum fitted |
| ---: | ---: | ---: |
| 0 | 536 | 926 |
| .17 | 574 | 862 |
| .43 | 568 | 778 |
| .71 | 750 | 682 |
| .94 | 1000 | 1010 |
| 1 | 976 | 976 |
| Total | 4404 | 5234 |

Standalone combined upper/lower shells at full blink: 18 orthographic depth checks (both eyes, three gaze and three camera directions) at 96². Visible eye cells range 3932–5069, none fully occluded. This includes uncovered peripheral eyeball, not only the .12mm central gap; shell is not a complete eyelid/face mask. No inference about integrated rendered appearance.

Reproduce: node data/art-manifest/npc-lid-rim-audit-m4a.mjs [--strict]. Exact module bodies evaluated in JS isolate; CLI itself not run. Strict rejects head overlap and closure. No actual seam, anatomical review, normal thickness, continuous collision, native Godot, Apple device, asset export, or runtime deployment.

## Registry intake
1. P0: identify replaceable face patch and ordered welded seam loops; retain UV/material and original non-eye channels outside the patch.
2. P0: bridge shell outer perimeter to face aperture with matching correspondence and validate edge incidence, winding, folds and collisions; never overlay.
3. P0: cover peripheral aperture and canthi; validate full closure with complete integrated face.
4. P1: optimize normal thickness and triangle budget, with near/mid LOD and skinning.
5. P0: keep draft; native visual/device acceptance before any promotion.
