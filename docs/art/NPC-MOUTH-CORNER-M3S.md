# M3s — mouth-corner displacement redistribution

Continuation of M3r in draft #826. This is an offline hero geometry experiment. The topology, neutral positions, indices, original/repaired assets, runtime and main remain unchanged. Actual retopology and independent lip controls are not implemented.

## Implementation
- Locate edges exceeding three times rest length in the M3r candidate: 142 edges, symmetric 54 seed vertices per side; 91 vertices in each one-ring, 128 internal edges, 68 crossing edges, 143 incident faces, 18 selected submillimetre edges per side. None of the seeds is a locked jaw anchor.
- Diffuse mouth displacement gradients through welded graph neighborhoods, with inverse-length weighting and bounded support. Protect neck boundary, fitted jaw anchors, upper face and eye channels. Combine with existing projected-area solver and endpoint edge constraints.
- Seven diffusion-only configurations and eleven combined settings explored (some repeated cap values use different neighborhoods). Selected 11 rings, blend 1, power 1, 50 diffusion passes, two edge/area cycles (cap 2.5, floor .15, 30 edge passes each). 952 active welded vertices in diffusion support. Projection cap is not a guaranteed final bound.

## Evidence
Exact module bodies and equivalent tests executed in JS isolate on pinned hero glTF, not Node CLI or native Godot. No NPC batch, Apple devices, actual shaded render, continuous collision or physical anatomy validation.

| full-open metric | M3k | M3r | M3s |
| --- | ---: | ---: | ---: |
| max absolute relative edge-length change | 1002.16% | 601.66% | 183.39% |
| p95 absolute length change | 45.06% | 43.71% | 44.27% |
| edges with >50% change | 579 | 559 | 538 |
| projected area min | .12061859 | .12174456 | .12074643 |
| neck boundary max motion | 2.85044 mm | 0 | 0 |

M3s maximum distortion falls 69.52% vs M3r, 81.70% vs M3k. P95 worsens slightly vs M3r while >50% count improves. Worst remaining edge .625649mm rest → 1.773051mm full opening (2.83394x). Half-open max distortion 87.59%, p95 20.87%, 169 edges above 50%. Area certificate no failures or channel overlap; fitted anchor endpoint RMS 1.1047e-9m (in-sample); protected regions unchanged, eye pair sets identical to M3k in 72 neutral-gaze cases.
Five initial mouth poses: baseline 100 sampled nonadjacent transverse self-contact pair occurrences, candidate 0. Separate 24 midpoint samples: baseline 218, candidate 0. Total 318 repeated baseline pair occurrences vs zero on 29 sampled poses. The 24-grid shares some weights with earlier grids, so not a wholly independent holdout; reserve new sampling for subsequent selection. This does not establish continuous clearance or exclude coplanar, tangent, endpoint or adjacent contacts.
Provisional strict max 2x rest-length ceiling still fails. No export or promotion.

## Reproduce
node data/art-manifest/npc-mouth-corner-audit-m3s.mjs
Append --strict to reject residual excessive stretching. CLI itself not run here.

## Registry intake
1. P0 ART: review lip rims/corner topology and author true retopology, not further global diffusion alone; maintain UVs, normals, morph compatibility and attachment.
2. P0 ART: separate upper/lower lip controls and blend region, independently check jaw fit and mouth seal.
3. P0 QA: reserve new unseen weights and add continuous swept/nontransverse contact tests.
4. P1 ART: independent teeth and tongue, oral cavity geometry, bone-driven jaw, native rendering.
5. P0 LEAD: retain draft/current defaults; verify all NPCs and Apple devices before promotion. No deploy.
