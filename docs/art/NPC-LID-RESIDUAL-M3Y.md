# M3y — targeted residual eyelid contact and fold correction

Continuation of independent #910 on existing hero glTF. Localize M3x held-out regressions to pairs 5722:8373 and 4178:4181, and welded edge 54:60 (adjacent faces 63,1532). Ten additional face-lock sets evaluated on the former eight-pose holdout, now explicitly fit data. All retain area certificate. Best contact count among candidates with zero new fold occurrences: extra [8373,4181,63], 83 -> 79 self-pair occurrences vs M3x, one new vs baseline, zero new folds vs baseline. More conservative [8373,63,4178] has 123 occurrences, zero new self/fold on fit. This is targeted delta protection, not eyelid retopology or thickness authoring.

## New verification poses
| L/R/mouth | M3k | M3x | M3y selected |
| --- | ---: | ---: | ---: |
| .755/.755/0 | 6 | 6 | 6 |
| .805/.805/0 | 10 | 7 | 7 |
| .855/.855/0 | 14 | 9 | 8 |
| .905/.905/0 | 14 | 11 | 9 |
| .955/.955/0 | 28 | 12 | 12 |
| .992/.992/0 | 46 | 14 | 14 |
| .805/.945/0 | 16 | 9 | 9 |
| .945/.805/0 | 16 | 10 | 10 |
| .88/.99/.92 | 70 | 54 | 53 |
| .99/.88/.92 | 72 | 53 | 53 |
| total | 292 | 185 | 181 |

Selected candidate reduces 38.01% vs M3k and 2.16% vs M3x on mixed-expression verification; one new pair 8371:8372 at .945/.805/0, no new fold-risk edges vs baseline, zero degenerate faces. Alternative has 232 occurrences and same new pair; reject as less effective. Both tested against 36 new rotating-gaze cases: 9683 eye-pair occurrences unchanged, zero added/removed; 18 orthographic closure cases at 96², no visible eye cells. Area min .1206185885, no failures/overlap. Jaw deltas unchanged. Mixed-expression rows use the existing repaired baseline jaw, not the separate M3r/M3s jaw candidate. These counts are sampled occurrences, not distinct lifetime collisions.

Exact numerical module bodies evaluated in JS isolate on pinned assets. Node CLI not run. Reproduce: node data/art-manifest/npc-lid-residual-audit-m3y.mjs [--strict]. Strict gate fails; no native renderer, anatomy/thickness validation, device tests, runtime, export, or deployment.

## Registry intake
- P0: stop repeated whole-face locking as a primary strategy; remaining regressions migrate across phases. Review actual eyelid rim topology and author a separated inner/outer surface with anatomically appropriate thickness.
- P0: preserve exact eye-contact pair non-regression in fresh gaze/phase cases, including asymmetric blink and combined jaw candidate.
- P0: inspect adjacent fold and 8371:8372 witnesses in native shaded close-ups; distinguish acceptable tissue contact from penetration.
- P1: implement constrained local vertex solve with explicit clearance and continuous motion verification.
- P0: keep draft and require Godot native import, visual acceptance and Apple tests before shipping.
