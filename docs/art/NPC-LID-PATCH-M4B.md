# M4b — non-destructive face aperture and ordered seam extraction

Independent continuation of #910, original and repaired head glTF (4435 vertices, 8440 faces, 4244 exact rest weld groups). Use M4a fitted shells and six unilateral blink phases (0/.17/.43/.71/.94/1) to collect head-side transverse contact face IDs. Grow by welded vertex adjacency to find an ordered seam. This is an offline cut of index lists, not a sewn or rendered model.

| Growth rings | Removed faces per eye | Face components | Boundary branches | Ordered loop lengths |
| ---: | ---: | ---: | ---: | --- |
| 0 | 131 | 3 | 1 | unavailable |
| 1 | 253 | 2 | 0 | 31,34 |
| 2 | 394 | 2 | 0 | 38,38 |
| 3 | 557 | 1 | 0 | 83 |

Both sides yield the same counts. Choose three rings for one simple directed cycle per eye, no cut through existing exterior edges, no cross-midline face removal. This is a conservative large aperture (X span ~52mm and Y span ~38mm per side), not a minimal or artist-approved replacement region. Removed bilateral faces 1114 (13.20% of 8440), 7326 retained. No removed face references a vertex with nonzero jaw delta. Vertex positions and three delta arrays unchanged; face indices filtered only. Original UV/normal attributes not exported or rebuilt.

## Independent shell overlap verification
Both eyes, two shells and five previously untested unilateral blink phases = 20 shell/head comparisons. Full head tested (no local-face remapping). Counts are transverse pair occurrences.

| Phase | Negative-X full head | Positive-X full head | Both after cut |
| ---: | ---: | ---: | ---: |
| .06 | 446 | 446 | 0 |
| .28 | 409 | 407 | 0 |
| .55 | 364 | 364 | 0 |
| .82 | 474 | 472 | 0 |
| .97 | 482 | 484 | 0 |
| Total | 2175 | 2173 | 0 |

Combined remaining mesh rest audit: 212 boundary edges (46 original + 166 intentional seam edges); no nonmanifold edges, inconsistent winding or degenerate faces. Both 83-edge loops ordered by retained face winding. The cut leaves two substantial holes and disconnected new shells. No complete optical closure, seam fit, bridge collision or visual improvement claimed. The zero-contact result cannot be treated as success of a finished eyelid replacement.

Reproduce: node data/art-manifest/npc-lid-patch-audit-m4b.mjs [--strict]. Exact numerical module bodies exercised in JS isolate; CLI not run. Strict release gate deliberately fails until sewn geometry, UV/normal/morph continuity, continuous contact and native validation. No asset export, runtime changes or deployment.

## Registry intake
1. P0: build a smaller artist-reviewed aperture, or justify the 557-face patch, preserve canthi and brow silhouette.
2. P0: create correspondence between the ordered face loops and one unified per-eye replacement patch (not two disconnected shell perimeters); preserve winding and original seam vertex identities.
3. P0: validate bridge topology, head/eye clearance, peripheral optical occlusion, and asymmetric blink with the current jaw candidate.
4. P1: transfer UVs and normals with explicit seam discontinuity handling, and validate texture/material/LOD budgets.
5. P0: keep draft; native Godot close-up and iPhone/MacBook validation before integration.
