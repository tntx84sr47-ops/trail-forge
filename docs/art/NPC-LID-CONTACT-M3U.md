# M3u — contact-seeded eyelid candidate

Independent #910 continuation, separate from #826 mouth-corner M3s. On existing repaired hero glTF (8440 triangles), select six moving-face seeds from witnessed self-contact; reuse M3p welded two-ring correction, depth .8mm and inward factor -.5, then project each channel back to area margin .12 with opposite side and jaw support locked. No changes to mouth channel, rest mesh, or indices.

## Results
12 raw depth/lateral combinations at 4 poses: all fail continuous linear projected-area certificate, including some with zero sampled self-contact. Six area-repaired combinations pass area gate; selected .8mm/-.5 yields 89→12 transverse self-contact occurrences (86.52% reduction), 5 new eye-surface pair occurrences and 15 removed across 8 eye-pose tests. At 128² frontal neutral-gaze closure, zero visible eye cells both sides before and after. Selected area min .1206185885, no failures or channel overlap.

| Held-out blink weights L/R | Before | After | New self pair IDs | New eye-surface pairs |
| --- | ---: | ---: | ---: | ---: |
| .725/.725 | 0 | 0 | 0 | 0 |
| .775/.775 | 8 | 0 | 0 | 0 |
| .825/.825 | 10 | 0 | 0 | 1 |
| .875/.875 | 14 | 0 | 0 | 2 |
| .925/.925 | 22 | 6 | 0 | 2 |
| .975/.975 | 44 | 6 | 0 | 2 |
| .76/.93 | 14 | 3 | 0 | 1 |
| .93/.76 | 14 | 3 | 0 | 1 |
| total | 126 | 18 | 0 | 9 |

Holdout 85.71% reduction; 27 eye-surface pair occurrences removed, 9 added. Counts are sampled occurrences, not unique across poses. Strict gate fails; no asset export or promotion. Actual module bodies executed in JS isolate, not Node CLI. Neutral gaze, frontal closure only; no continuous contact, rotating gaze, native Godot, device, or shaded visual evidence. Area certificate covers orientation/projected area under supported linear morphs, not anatomy.

Reproduce: node data/art-manifest/npc-lid-contact-audit-m3u.mjs [--strict].

## Registry intake
- P0 ART: coupled self-contact and eye-surface constraint; preserve area and closure; reject candidates with any new eye pair IDs until reviewed semantic contact policy.
- P0 QA: independent asymmetric weights, rotating gaze, oblique camera and continuous phase validation.
- P0 ART: reviewed upper/lower eyelid rim and eye orbit topology, not unconstrained displacement.
- P1 WORLD: preserve mouth channel and combine only after independent jaw correction passes.
- P0 LEAD: keep draft, resolve integration and require native Godot / Apple device gates. No deploy.
