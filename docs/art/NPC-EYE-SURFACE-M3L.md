# M3l — eye mesh surface regression diagnostic

Continuation of M3k in draft #826. Additive offline ART work only; no change to default face, source or repaired glTF, Godot, runtime, gameplay, or another agent's horse work.

## Evidence and limits
Pinned original/repaired head and textured eye assets from 4c33e5ad1299b0a0431eb48f2fc0fedc9a24531e. The independent eye meshes each have 48 vertices, 86 triangles and 8 open welded edges; no edge with >2 incident faces. A convex-plane diagnostic found a 0.592 mm violation, so a convex solid or ellipsoid cannot be treated as the actual surface. The audit applies node translations at rest. It counts transverse triangle intersections using AABB culling and edge/triangle tests in both directions; coplanar and endpoint-only touches excluded. Counts are pair occurrences summed across sampled poses, not distinct physical injuries or penetration depths. Neutral intersections include internal head geometry and may be expected. No assertion of physical blink closure, watertight volume, continuous-time clearance, rotating eyes or rendered quality.

36 sampled weight triples: 21 synchronized blinks and 15 asymmetric blink/mouth combinations. 72 eye-pose cases. Exact diagnostic source executed in JS isolate on committed glTF; Node CLI, all 13 NPC variants, Khronos, Godot and Apple hardware not run.

| metric | original | M3k | experimental lock |
| --- | ---: | ---: | ---: |
| summed transverse pair occurrences | 19708 | 19688 | 19708 |
| newly intersecting pair occurrences vs original | 0 | 92 | 0 |
| removed pair occurrences vs original | 0 | 112 | 0 |
| eye-pose cases with increased count | 0 | 14 | 0 |
| neutral pairs per eye | 275 | 275 | 275 |
| full synchronized blink pairs per eye | 272 | 274 | unchanged vs original |

The M3k correction improves projected area, but regresses actual surface contact in some cases. The 92 new pair occurrences came from 12 distinct head faces (24 indexed vertices). Locking those vertices plus M3k's existing proxy locks eliminated all newly sampled pairs, but failed projected-area certification: min ratio -1.57584221, 10 failures (5 per eyelid), no channel overlap; retained displacement sums 96.8768%, 96.8735%, 99.3596%. **Neither candidate is approved for shipping.** This was an in-memory experiment, not exported.

## Reproduction
- node data/art-manifest/npc-eye-surface-audit-m3l.mjs
- append --all for generated NPC variants; --strict rejects any new sampled transverse pair.
- node data/art-manifest/npc-eye-lock-experiment-m3l.mjs (expected nonzero on this pinned study).
- Diagnostic module contains no runtime hooks. Three synthetic segment checks executed in isolate; CLI adds endpoint and triangle pair checks.

## Registry intake / recommendations
1. P0 ART: use anatomically authored eyelid rim and a joint area/contact solver, rather than freezing all sensitive vertices. Require both projected-area certificate and no new unintended sampled contacts. Tag interior vs exposed surfaces before interpreting pair counts.
2. P0 ART/WORLD: separately audit actual rotating eyes, closure/occlusion, seam/lash attachment, mouth interior and native rendering; no claim from proxy or static geometry.
3. P1 QA: run --all, increase adaptive sampling near contact changes, add continuous swept collision and coplanar/tangent tests before a release gate.
4. P1 ART: add separate jaw/teeth/tongue, lashes and brows only after stable articulation; no cosmetic addition to hide a contact defect.
5. P0 LEAD: retain default assets and draft status; intake this note into HANDOFF, then native Golden Scene on target iPhone and M2. No deploy.
