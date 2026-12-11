# M3t — independent upper/lower lip controls

Continuation of M3s in draft #826. Offline hero study; no topology or asset changes, no native rig or runtime integration. The selected landmarks are procedural candidates, not reviewed anatomical rims.

## Implementation
- Seven mirrored welded landmarks per lip, pinned at opposite independent displacement directions (upper +Y, lower −Y). Inverse-edge-length harmonic scalar field with five-ring bounded support, opposite lip pins held at zero. Neck, upper head and existing eye support fixed. Lower lip pins intentionally lie on some prior jaw-fit anchors; lip expressions can move those points independently from pure jaw fit.
- Two additional scalar morph channels (upper and lower lip) mixed with jaw and two original eyelid channels. 177 indexed upper and 148 indexed lower entries have nonzero displacement. Jaw-independent controls are a study of local vertical travel only, not lip sealing, pucker, speech or anatomical retopology.
- Continuous projected-area bound for independent weights in [0,1]: expand the signed area ratio relative to rest as a quadratic polynomial, use tensor Bernstein coefficients over each box; subdivide if needed, report violating sample or unresolved box rather than accept. Numerical tolerance, not formally outward-rounded interval arithmetic; does not certify contacts or physical tissue. Maximum two channels affect any one triangle in this specific mesh.

## Evidence
Exact module bodies and equivalent loops executed in JS isolate on pinned hero geometry. Node CLI itself, all NPCs, native Godot, shaded rendering, Apple hardware and continuous collision not run.

| amplitude per lip | sampled jaw/lip combinations | failed area combinations | minimum sampled ray area | sampled transverse self-contact occurrences |
| --- | ---: | ---: | ---: | ---: |
| .5 mm | 27 | 0 | .11358018 | 0 |
| 1 mm | 27 | 0 | .10487982 | 0 |
| 1.5 mm | 27 | 3 | .08481164 | 0 |
| 2 mm | 27 | 3 | .06474513 | 0 |

At 1 mm the full independent five-channel cube has a conservative numerical Bernstein lower bound .103008082, 3430 boxes evaluated, zero witnessed violating faces, zero unresolved faces, certified against .10 threshold by this method. .5 mm also passes; 1.5 mm fails with seven witnessed violating faces. The 2mm cube was not executed in isolate (CLI includes it).
32 separate deterministic non-grid jaw/upper/lower weight triples at 1mm: zero sampled nonadjacent transverse self-contact pairs; 64 eye comparisons with fixed asymmetric blink weights .37/.63, no added or removed pairs relative to the same jaw weight without lip controls; protected region changes zero. At each of 14 pins own control displacement ±1mm, opposite channel zero. Max relative edge change across held combinations 181.70%; existing full-jaw M3s 183.39%. Provisional 2x length ceiling still fails. Sampled contacts do not prove continuous collision-free motion. No asset export or promotion.
Preview NPC-LIP-M3T-PREVIEW.svg: actual 1088 selected edges at jaw weight zero, neutral/upper/lower poses, matching projection; green upper and amber lower pins. Wireframe only.

## Reproduce
node data/art-manifest/npc-lip-audit-m3t.mjs
Append --strict to enforce remaining global edge-length ceiling. CLI itself not run.

## Registry intake
1. P0 ART: reviewed continuous upper/lower lip rims and true mouth-corner retopology; current pinned controls are not sufficient for lip seal.
2. P0 QA: preserve continuous area bounds, add rigorous interval evaluation and swept/adjacent/coplanar contact plus independent fresh mixed pose validation.
3. P1 ART: oral cavity and separate upper/lower teeth; tongue and jaw bone with native angular interpolation. Add teeth and lips contact validation before visemes.
4. P1 ART: lip pucker/rounding, asymmetry, speech blend shapes, independent expression controls.
5. P0 LEAD: retain current defaults and draft until native Golden Scene, all NPCs and Apple tests. No deploy.
