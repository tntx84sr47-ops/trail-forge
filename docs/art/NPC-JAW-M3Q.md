# M3q — fitted jaw hinge, neck seam and local strain study

Independent continuation after M3p in draft #826; eyelid channels are unchanged. Additive offline hero study only, not a native rig, not validated anatomy and not a shipping asset.

## Implementation
- Fit a sagittal rigid transform to 158 welded lower-face landmarks selected from the original mouth morph by position and displacement; least-squares angle 29.39070347°, hinge axis X through local (0,-.039140697,.086528304) metres. This is inferred from the existing morph, not a measured anatomical joint.
- Blend rigid endpoint displacement through a bounded graph-distance mask and damp to zero at the 46 welded neck boundary vertices. Restore projected area with locked neck and fitted landmarks, preserving existing two eyelid morph channels. Strengths 0/.25/.5/.75/1 tested with locked/unlocked landmarks; raw full candidate fails area; repaired full candidate passes the combined linear morph area certificate.
- Four sampled mouth weights (.25/.5/.75/1), 12683 welded edges, of which 401 connect two fitted anchors. Relative absolute edge-length change is measured, not physical strain force. Linear interpolation of rigid endpoints still compresses edge lengths at intermediate weights; a real bone-driven rotation is a separate runtime gate.

## Evidence
Exact module bodies executed in JS isolate on existing hero glTF. Node CLI itself, all NPC variants, native Godot, full shading, self-intersections and Apple hardware not run.

| metric | M3k | M3q repaired full |
| --- | ---: | ---: |
| maximum neck boundary displacement (mm) | 2.85044 | 0 |
| anchor distance from fitted endpoint, RMS (mm) | 4.73957 | .000001105 |
| anchor edge p95 absolute length change, full weight | 78.3817% | .00007695% |
| anchor edge p95 absolute length change, half weight | 36.4238% | 3.27099% |
| all edges p95 absolute length change, full weight | 45.0627% | 41.0510% |
| all edges >50% length change, full weight | 579 | 543 |
| all edges maximum absolute length change, full weight | 1002.16% | 1196.82% |
| projected-area minimum | .12061859 | .12015371 |
| projected-area failures | 0 | 0 |

Fitted-anchor numbers are in-sample evidence of constraint satisfaction, not independent anatomy accuracy. The maximum global edge distortion worsened; strict release gate rejects. All checked eye contact pair sets identical to M3k (72 eye-pose cases at neutral gaze); eyelid deltas exactly unchanged; no mouth-target correction in vertices above local Y=-.02m. Neither area nor edge statistics rule out self-intersections or validate visible lips, teeth, tongue or mouth cavity. Existing eye regressions relative to original remain unresolved.

Actual sagittal edge preview NPC-JAW-M3Q-PREVIEW.svg shows 693 selected edges within 12mm of the sagittal plane, including 107 fitted anchor edges; full morph weight, same projection, red means >50% relative length change. Wireframe study, not native rendering.

## Reproduce
node data/art-manifest/npc-jaw-audit-m3q.mjs
Append --strict to reject global max edge-length regression. No asset export or runtime changes.

## Registry intake / recommendations
1. P0 ART: locate worst stretching edges, replace unconstrained area projection with length-aware local solve; verify nonadjacent mouth/neck self-contact.
2. P0 ART: author reviewed upper/lower lip rims, jaw weights and oral cavity; fit separate teeth/tongue and ensure independent motion without clipping.
3. P1 WORLD/ART: use actual jaw bone angular interpolation rather than linearly interpolated endpoints, validate native skin, normals and head/neck attachment.
4. P1 QA: evaluate unseen poses and NPC variants, multi-angle face renders and Apple memory/frame budgets before integration.
5. P0 LEAD: keep draft and current asset defaults; independent M3p gaze correction remains open. No deploy or hooks.
