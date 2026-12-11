# M3r — length-aware jaw correction and sampled self-contact gate

Continuation of M3q, draft #826. Additive offline modules only; original and repaired glTF, runtime, main, other agent files and deployment untouched.

## Implementation
- Identify worst edge-length ratios on actual welded mesh. M3q worst edge: rest .450882 mm, full-open 5.847109 mm, ratio 12.96816. Located at lateral mouth corner; opposite-side counterpart comparable.
- Alternating endpoint edge projection and existing projected-area repair. Keep fitted jaw anchors, neck boundary, eye channels and upper head protected. Test several cap/floor/cycle combinations. Cap is a projection target, not a guaranteed final bound after area restoration.
- Spatial-grid broad phase over full welded head, unique nonadjacent triangle pairs, AABB filtering and existing transverse edge/triangle test. Excludes faces sharing a welded vertex, coplanar/tangent contacts, endpoint-only contact and swept motion. Sample mouth channel only, neutral eyelids.
- Select cap 6, floor .3, three cycles of 30 edge passes + area restoration. Lower caps can improve maximum strain but worsen widespread strain or introduce self-contact; cap 5/floor .1/3 cycles introduces 16 new sampled pair occurrences on five poses.

## Evidence
Exact module bodies executed in JS isolate on pinned hero assets. Node CLI, native Godot, all NPCs, Apple devices and shaded rendering not run.

| full-open metric | M3k | M3q | M3r selected |
| --- | ---: | ---: | ---: |
| maximum absolute relative edge-length change | 1002.16% | 1196.82% | 601.66% |
| p95 absolute edge-length change | 45.06% | 41.05% | 43.71% |
| edges with >50% absolute change | 579 | 543 | 559 |
| projected area min | .12061859 | .12015371 | .12174456 |
| neck boundary maximum motion | 2.85044 mm | 0 | 0 |
| fitted anchor endpoint RMS | 4.73957 mm | .000001105 mm | .000001105 mm |

M3r max distortion is 49.73% lower than M3q and 39.96% lower than M3k; p95 and >50% edge count worsen relative to M3q but improve relative to M3k. Worst remaining edge rest .625649mm, full 4.389939mm (7.01662x length). No area failures or channel overlap. Eye channels and upper region unchanged, 72 neutral-gaze eye-pose pair sets identical to M3k. In-sample hinge fit only.

Self-contact: five initial mouth weights 0/.25/.5/.75/1 show M3k 100 pair occurrences at full open, M3q and selected M3r zero. Separate 16 midpoint weights (i+.5)/16 show M3k 24+41+82=147 pair occurrences at .84375/.90625/.96875 and selected M3r zero throughout. Total 247 baseline sampled occurrences versus zero candidate in 21 poses; these are repeated pair occurrences, not unique intersections. This does not prove contact-free motion between samples, physical tissue integrity or correct mouth anatomy. Strict provisional 2x maximum rest-length ceiling fails. No export or promotion.

Matched actual mesh preview NPC-JAW-M3R-PREVIEW.svg: 397 selected right mouth-corner edges, common front projection, full opening, M3q vs M3r. Wireframe, not game render.

## Reproduce
node data/art-manifest/npc-jaw-constraint-audit-m3r.mjs
Append --strict to reject residual extreme stretching. CLI itself not executed here.

## Registry intake
1. P0 ART: actual mouth-corner retopology and reviewed lip rims; avoid forcing large jaw movement through submillimetre transitions.
2. P0 ART: replace alternating constraints with coupled length/area solve and anatomically authored weights; maintain independent fresh pose holdout.
3. P0 QA: add continuous swept contact, adjacent/coplanar diagnostics and oral cavity separation; no zero-contact guarantee from sampled test.
4. P1 ART: independent upper/lower teeth, tongue, lip controls and native jaw bone with angular interpolation.
5. P0 LEAD/WORLD: retain draft and existing defaults until native Golden Scene/Apple and NPC batch validation; no deploy or hooks.
