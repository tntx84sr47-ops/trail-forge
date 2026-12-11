# M3m — constrained eyelid morph experiments and held-out pose gate

Continuation of M3l, draft #826. Pinned hero assets, original and M3k repaired face plus actual textured eye meshes. No runtime, assets, other agent files, or main changes.

## What changed
- Search on welded vertex groups (preserves exact coincident-position seams); original rest and mouth target unchanged. Start from M3k, use coordinate descent with bounded displacement alternatives. Prioritize continuous projected-area certificate and minimize new sampled transverse surface pairs. Local cost culls to seed swept AABBs, not conservative for arbitrary future changes: global re-audit mandatory. Wider search includes one-ring neighbors; both remain offline experiments, not physical anatomy.
- Independent held-out grid: 20 midpoints between synchronous blink weights, plus 8 asymmetric/mouth weight triples. 28 poses x two eyes = 56 independent-of-local-search eye-pose cases, in addition to 72 training cases. A candidate that improves the training grid but regresses this grid is rejected. The margin sweep subsequently uses the held grid for comparison, so this grid is no longer an untouched validation set for margin selection.
- Sensitivity sweep varies projected-area target and proxy lock radius, without exporting or promoting a candidate.

## Measured results (hero only)
Exact solver bodies executed in JS isolate on committed glTF. Node CLI, batch NPCs, native Godot, rendered comparison and devices not run. Counts are new transverse triangle-pair occurrences relative to original, not depth or distinct physical collisions.

| variant | new pairs, training (72 cases) | new pairs, held grid (56 cases) | minimum projected area ratio |
| --- | ---: | ---: | ---: |
| M3k | 92 | 85 | .12061859 |
| local | 90 | not measured | .12061859 |
| wider one-ring | 87 | 94 | .11864894 |
| margin .105 | 89 | 76 | .10580199 |
| margin .110 | 89 | 76 | .11052339 |

Local search history 92 -> 90 -> 90 (24 vertex/channel candidates); one-ring 92 -> 87 -> 87 (58 candidates). One-ring maximum actual additional vertex shift .8144 mm; all checked channels certify, zero area failures and no channel overlap. Held-grid increased-count cases M3k 11, wide 13, margin .110 8. Margin .110 retains 97.4057% and 97.6058% of summed squared welded original eyelid displacement. Margin .110 has 165 new pair occurrences across both grids vs 177 for M3k (6.78% fewer), but no zero-contact solution and reduced projected-area safety margin; not approved. Widening proxy lock radius to 1.025, 1.05, 1.10 failed area certificate with 10,14,22 failures respectively; narrowing to .90 produced 328 new pairs on training grid. Do not hide this trade-off.

## Reproduction
- node data/art-manifest/npc-eye-search-audit-m3m.mjs (append --strict to fail nonzero new pairs)
- node data/art-manifest/npc-eye-margin-sweep-m3m.mjs
The CLI scripts additionally evaluate some combinations not run in the isolate; report those separately after execution.

## Registry intake
P0 ART: stop tuning global projected-area margin as a substitute for anatomy. Identify actual exposed lid rim and distinguish existing internal geometry contacts; author separate upper/lower lid paths on eye surface, keep neutral topology/seams. Add a coupled local contact/area constraint or nonlinear corrective shapes with controlled closure.
P0 QA: reserve new untouched weight grids after candidate selection; evaluate swept contact, visible closure and eyeball rotations (the current audit excludes tangencies/coplanar intersections).
P1 ART: add mouth and jaw articulation after rim work, do not bake cosmetic cover-ups.
P0 WORLD/LEAD: keep existing assets and draft status. Native Gold Scene/Apple hardware and all NPC variants remain pending. No deploy; no hooks. 
