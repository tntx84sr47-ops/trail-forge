# M3u — independent oral geometry and placement study

Continuation of M3t in draft #826. Additive offline procedural study only. No glTF export, native attachment, runtime changes, existing asset replacement or deploy. A true oral cavity, gum tissue, tooth roots and anatomically sculpted crown surfaces are NOT implemented.

## Implementation
- 28 provisional rounded low-poly tooth crowns (14 upper, 14 lower), one separate deformable tongue. 29 closed components, 1918 indexed vertices, 3720 triangles; metre units in pinned hero head space. Provisional adult permanent-tooth count, no wisdom teeth; age-specific dentition and reviewed dimensions remain future work.
- Upper row fixed to head; lower row and tongue rotate about previously fitted sagittal hinge (29.39 degrees max). Tongue tip lift up to 3mm in jaw-local space before rotation. Separate parts, not production bone or skin.
- Topology check at default kit: zero open/nonmanifold/inconsistent-winding edges in all 29 parts, positive volumes and triangle areas (minimum area 4.1639e-7 m²). Rigid offsets preserve those checks geometrically; no native importer validation.
- Contact test counts transverse triangle pairs only, not containment, coplanar/tangent contacts or swept clearance. Front-depth exposure proxy measures each selected part against the face shell independently; ignores other oral-part occlusion, lighting and perspective.

## Measured fit
Exact module bodies executed in JS isolate on pinned original and regenerated M3s head. The combined larger multi-angle run timed out; reduced frontal checks and separate held-pose contact runs completed. Node CLI, all NPC variants, native Godot and Apple hardware not run.

Eight scale/depth combinations evaluated against M3s at five mouth weights (0/.25/.5/.75/1), tongue lift zero. Internal oral component transverse pairs were zero in all 40 evaluated pose/configuration combinations. Face-contact pair occurrences:

| scale | local Z offset | head pair occurrences across five poses |
| --- | ---: | ---: |
| 1 | -8 mm | 0 |
| 1 | -4 mm | 16 |
| 1 | 0 | 2298 |
| 1 | +4 mm | 2854 |
| .9 | -8 mm | 0 |
| .9 | -4 mm | 0 |
| .9 | 0 | 1981 |
| .9 | +4 mm | 2382 |

Selected full scale/-8 mm preserves provisional component size. Eight midpoint jaw weights at each tongue lift 0 and 1 (16 additional cases): zero head and internal transverse pair occurrences. Together with five fit poses, 21 cases. Does not certify clearance between samples or absence of containment. Earlier original-head checks at four scales and five weights also showed zero internal pairs, but head contacts remained.

## Frontal visibility and blocker
Measured four central incisors and tongue at 32² per component, ignoring mutual occlusion. Selected fit:
- neutral: 64/3844 summed projected cells visible, 2 parts, tongue 0.
- half jaw: 810/3880 visible, 3 parts, tongue 102.
- full jaw: 2246/3900 visible, 3 parts, tongue 662.
The default full-scale zero-offset prototype gave 64/270/1322 visible cells respectively, but had extensive face intersections. Cells across separate parts are summed, not unique screen pixels. The fitted geometry still exposes front teeth in neutral pose, which fails the provisional closed-mouth gate. No claim of anatomically correct lip seal, bite alignment, gum coverage or cavity. Existing M3s stretch and M3p eye blockers also remain.

## Reproduce
node data/art-manifest/npc-oral-audit-m3u.mjs
Append --strict to reject neutral exposure or sampled contact. CLI itself not executed; equivalent selected tests ran. No asset promotion.

## Registry intake
1. P0 ART: explicitly author oral cavity, gum boundary and reviewed lip seal; prevent neutral tooth exposure without concealing open-mouth expression.
2. P0 ART: refine separate tooth shapes, individual crown/arch placement, age-appropriate dentition, occlusion, tongue attachments and actual jaw rig.
3. P0 QA: distinguish inside-shell containment from visible overlap, add mutually occluding oral raster and multi-angle perspective, swept collision and fresh held samples.
4. P1 ART: speech visemes, tongue lift and expression timing only after cavity and teeth fit.
5. P0 LEAD: retain draft/current defaults; native Golden Scene, all NPCs and Apple budgets before export or release. No deploy.
