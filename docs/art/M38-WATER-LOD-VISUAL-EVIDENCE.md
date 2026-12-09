# M38-NATIVE-03E — actual software raster and residual source river breaks
Claim #941, parent #959 efb96342a76fb2608f18501eb6f4ce1001239270. WORLD M1d immutable #906 939c391d9763337245ef592cca4b5871f2644520.
Three WORLD pins verified: meta d28b8cad21229e87efb2e105cddf26d620e64cb3, height 3cb0be5ad53dcec208b1960348be7dab486a920e, map 566090decf33fca3904b9d5405588c851125fda9. No world/runtime/physics changes.

## Actual geometry raster
water-lod-software-raster.mjs performs orthographic triangle rasterization with pixel-centre barycentric interpolation, Float32 positions and highest-Y depth test. Same water (18,802 triangles), same top-down view and diagnostic palette in both panels. Left: entire window uniformly coarse step25 (200 terrain triangles), right: static protected stitched candidate (63,792). This is deliberately an all-far LOD stress comparison, not the live camera-dependent selection or the current legacy strip-water mesh. Rendered in V8, PNGs generated with indexed palette, DEFLATE storage and CRC, then inspected. No simulated native UI. Diagnostic palette, no native shader, no optical material acceptance.

- water-lod-overview.png, 504×250, 2m/pixel, 500×500m per panel, blob 6aeb85f482905eb8e32eed0e993f3c9de07107b5.
- water-lod-ford.png, 324×160, .5m/pixel, 80×80m per panel, min X/Z (208.34,-83.78), blob f5de9a434c0c7578ec04222d488667592b84665c.
- No uncovered terrain pixels in either case. Divider four pixels. Pixel counts per panel, not exact surface area.

| View | Left lake | Right lake | Left rivers | Right rivers |
|---|---:|---:|---:|---:|
| Overview | 4151 | 4452 | 33 | 984 |
| Ford | 2122 | 3060 | 0 | 1246 |

Actual images reveal discontinuous river stretches even in protected terrain. Do not claim all rivers visually continuous. Investigated rather than hiding gaps with artificial water lift.

## Source gap investigation
Compared source waterReview() mesh and post-junction/reconciled mesh using createWaterSampler() at centerline segment midpoints spaced <=0.5m within window; computed source water height linearly along authored polyline minus exact source terrain triangle height. 1,914 samples, 1,805 covered in both, 109 missing in both with source depth <.05m (existing wet clipping threshold). Zero covered-before/missing-after; zero missing-with-source-depth >=.05m. Not continuous exact river-bank analysis, no gameplay wading proof. Five gap lengths estimated from sample interval lengths:

| River | Approx gap m | First midpoint X,Z | Last midpoint X,Z | Minimum source depth m | Maximum source depth m |
|---|---:|---|---|---:|---:|
| ridge_run | 12.95 | 86.30,-276.89 | 92.11,-265.87 | -0.969 | -0.018 |
| quiet | 9.03 | 254.67,104.11 | 262.51,107.54 | -1.782 | -0.159 |
| lake_outflow | 9.28 | 257.21,-13.82 | 259.85,-5.44 | -1.981 | -0.156 |
| lake_outflow | 10.29 | 288.19,66.71 | 292.21,75.67 | -1.901 | +0.025 |
| lake_outflow | 10.66 | 320.12,148.56 | 322.06,158.54 | -2.298 | -0.062 |

Source terrain intersects or nearly touches authored water surface. No evidence that source water should be continuous at every location; WORLD determines whether intended dry sections or a hydrology defect. Do not alter source terrain, channel depth, collision or water surface from ART. If continuous rivers are intended, WORLD should correct authoritative channel/terrain profiles and regenerate source pins; then ART rebuilds and rechecks. The old approved receipts remain unchanged. QA F include actual images as software diagnostic only, not native capture.

## Status
03E independent visual diagnostic complete; native visual refinement remains blocked. No workflows for #959 or minimal review branch at last inspection, no new QA E/F native results. Godot/Metal not run. No new shader, no device performance claim, no merge/deploy. LEAD append intake once, WORLD owns source hydrology.
