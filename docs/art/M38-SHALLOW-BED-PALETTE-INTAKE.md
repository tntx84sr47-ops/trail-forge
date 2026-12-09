# M38-NATIVE-03E — substrate-aware shallow-water colour review
Claim #941, parent #982 c1c6b64889560cbdfe1be570d068bc556feff969. WORLD M1d immutable 939c391d9763337245ef592cca4b5871f2644520. No hydrology, collision, runtime or main changes.

## Implementation and actual iteration
local-shallow-palette.mjs samples full-resolution terrain triangles (protected water footprint) at exact Float32 water vertex XZ, interpolates the #982 local bank colour at the source bed and derives visual depth (subtract existing .03m bias). Reuses existing WATER_OPTICS absorption/scatter constants in a vertical-path colour approximation, fixed turbidity .12. No real transparency, screen refraction, shadow, dynamic lighting, or physical sediment simulation. Shared XYZ receives identical colour across all water surfaces. Original depth/flow/foam/roughness/normals/UV/indices unchanged.

First trial applied attenuation body colour at all depths. Actual software raster showed overly muddy narrow rivers and flatter lake colour. Rejected it; preserved rejected overview for review. Revised variant blends body colour with original water colour only in shallow water, max weight .65, smooth fade .12–1.2m depth. Deep colour unchanged. Separate candidate, not integrated into existing packed/combined exporter; all canonical receipts remain unchanged. Native material owner must approve before a separate appearance export.

## Actual evidence
Pinned WORLD meta d28b8cad21229e87efb2e105cddf26d620e64cb3, height 3cb0be5ad53dcec208b1960348be7dab486a920e, map 566090decf33fca3904b9d5405588c851125fda9. 63,792 terrain / 18,802 water triangles unchanged.
- 56,406 expanded water vertex records, 11,182 distinct Float32 XYZ, 7,155 source bed lattice vertices sampled.
- Revised 36,030 colour records changed >1e-6; 15,949 shallow records (<.35m); 15,900 deep records (>=2m), zero changed deep. Max source depth discrepancy 0.00001134245m. Max colour delta .149642 linear RGB norm. All shared-position colours matched exactly and source geometry/attribute references unchanged.
- Actual V8 checks: initial 101,658; revised 122,015. Executed both canonical calculations and RGB raster under same orthographic camera, depth test and diffuse light. Same #982 terrain palette in both panels. All dry pixel colours and depth/coverage unchanged; no uncovered terrain pixels.

| View | Water pixels | Changed water pixels | Changed dry pixels | Depth changes |
|---|---:|---:|---:|---:|
| Overview 500m, 200x200 each | 3541 | 1331 | 0 | 0 |
| Ford 80m, 200x200 each | 6738 | 4407 | 0 | 0 |

Images left baseline/right candidate, 404x200:
- shallow-bed-overview.png 655143639c204a5b2209b9584da2c9912cd4e75f
- shallow-bed-ford.png 8dbcf541eb40d220310622d669496fd8b2380794
- shallow-bed-rejected-overview.png 6732810480243e38dd4c52596c1a28c89ae09594 (first, not accepted).
Actual inspected software images, not native screenshots. No PBR textures or real optical transmission; soft visual colour adjustment only. Source river breaks remain.

## Handoff
WORLD/QA E/F first run existing #959 minimal review. Then compare explicit local bank + shallow palette appearance versions under identical native camera/light/backend. Evaluate near-bank visibility, deep gradient, water/land distinction, actual material colour transfer, derivative behaviour. Do not silently change accepted geometry or receipt. M3.7 remains lighting authority, M3.5 owns PBR textures. No native Godot/Metal, FPS, WD-4 or deployment. LEAD append intake once. 03E remains open for real native refinement.
