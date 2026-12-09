# M3x — residual face lock and adjacent fold diagnostic

Additive #910 continuation. Existing hero glTF only. M3w has new nonadjacent pair 1517:4180 in two known blink samples. Evaluate four extra lock sets; select face 4180 only, retain prior 23 protected faces and area repair. Known seven phases: M3w 77 -> M3x 71 pair occurrences, zero new pair IDs vs M3k (M3w had two). No new eye pairs on 42 fit cases. The candidate is not a shipping morph.

Adjacent audit uses exact rest weld IDs, counts all face degeneracy (cross-product norm <= 1e-12 m²), edge incidence and orientation; for consistently oriented shared edges, flags sampled normal dot <= -.95 (~161.8 degrees). This is a fold-risk proxy, not exact adjacent collision proof; strong folds may be intentional. Flat and folded synthetic two-triangle fixtures evaluated. All actual poses have 12,637 manifold interior edges, 46 boundary edges, no nonmanifold or winding conflicts and zero degenerate faces.

| Independent blink L/R | M3k | M3w | M3x | New self vs M3k | New fold vs M3k |
| --- | ---: | ---: | ---: | ---: | ---: |
| .765/.765 | 8 | 7 | 7 | 0 | 0 |
| .815/.815 | 10 | 8 | 7 | 0 | 0 |
| .865/.865 | 14 | 10 | 9 | 0 | 0 |
| .915/.915 | 18 | 14 | 11 | 1 | 0 |
| .965/.965 | 38 | 14 | 14 | 1 | 1 |
| .995/.995 | 46 | 14 | 14 | 0 | 0 |
| .82/.97 | 26 | 11 | 11 | 0 | 1 |
| .97/.82 | 28 | 11 | 10 | 0 | 0 |
| total | 188 | 89 | 83 | 2 | 2 |

Fold occurrences M3k 25, M3w 27, M3x 27 (new fold occurrences relative to M3k, not evidence introduced by M3x). 55.85% self-contact reduction vs M3k; 6.74% vs M3w on fresh phases. Two new self occurrences remain on holdout; strict gate rejects. Area cert .1206185885, unchanged jaw. 36 new eye/gaze cases, 9702 eye-pair occurrences before and after, zero added/removed. 18 full closure depth checks, no visible cells. Existing baseline eye contacts remain.

Reproduce: node data/art-manifest/npc-lid-adjacent-audit-m3x.mjs [--strict]. Actual module bodies executed in JS isolate, not Node CLI. No continuous-time collision, reviewed anatomy, native Godot, Apple, rendered visuals, asset export or runtime changes.

## Registry intake
- P0: localize the two held-out new self and fold occurrences; solve simultaneously with gaze constraints, not aggregate minimization.
- P0: use reviewed eyelid rim topology with physically plausible thickness, and exact adjacent overlap tests.
- P0: fresh holdout across blink weights, gaze and combined jaw motion; no claim of safety between samples.
- P1: extend audit to NPC variants, skin normals and engine morph interpolation.
- P0: keep draft; native and visual acceptance before integration or deploy.
