# QA-D D16 — river ribbon geometry
Pin main 799892628b2b5f8a5139fc52b764dca19e951bed. rivers-mesh.ts 7f1dc68da29ea2afa983a368e32ddd7f3de128be, geom.ts a669669bff1f62e4dcddea7c41f161d2e64b5115, world-map.json 566090decf33fca3904b9d5405588c851125fda9. Actual V8 extraction of smoothPolyline and ribbon position/index construction, TS annotations removed. Use authored XZ control points, original 6m resample, flat surface=0 and riverRibbonHalf formula max(width/2+1.2,6). This is static plan-view census, NOT full built rivers with dynamic story anchor, height sampling, shoreline contact or rendering.
| River | Vertices | Triangles | Negative Y projected cross | Positive | Zero | min projected area m2 |
|---|---:|---:|---:|---:|---:|---:|
| ridge_run | 364 | 362 | 362 | 0 | 0 | 18.620766 |
| quiet | 222 | 220 | 220 | 0 | 0 | 18.839185 |
| lake_outflow | 294 | 292 | 292 | 0 | 0 | 15.885479 |
880 vertices, 874 triangles, finite coordinates, consistent downward projected orientation. River shader uses DoubleSide; this is not a proven current visual bug. D-38 P2: winding convention should be explicitly documented before native single-sided or normal-based water import. Actual attribute bytes per vertex = 28 (pos12 UV8 edge4 half4), uint16 index 6 bytes/triangle; total 29,884 bytes for this reference geometry. Actual render passes, transparent overdraw and material buffers not measured.

## D-39 P1 conditional sharp-bend failure
Three points spaced 6m, width8 (ribbon half6), angles 0,30,60,90,120,150,170,180 degrees. Same actual ribbon construction. 
| turn | negative faces | positive faces | zero projected faces |
|---|---:|---:|---:|
| 0 | 4 | 0 | 0 |
| 30 | 4 | 0 | 0 |
| 60 | 4 | 0 | 0 |
| 90 | 3 | 0 | 1 |
| 120 | 3 | 1 | 0 |
| 150 | 3 | 1 | 0 |
| 170 | 3 | 1 | 0 |
| 180 | 2 | 1 | 1 |
Projected area threshold 1e-9 for cross. Fold/degenerate witness in deliberately adversarial unsmoothed input, not detected in three authored reference paths. Need actual story-anchor and generated-map sweep, join policy that handles reversals, curvature vs ribbon width, duplicate samples, and continuity of UV/edge attributes. Avoid changing river physics or widening terrain cut blindly. WORLD owns actual geometry, QA-F matched visual capture, QA-D retest.
D-40 P2 resource review: transparent DoubleSide merged ribbon with depthWrite=false and shared renderOrder3; overlap at tributary joins may cause overdraw or blend order artifacts, not measured. Profile actual shader/transparent passes and join geometry on Golden river day/night/rain, avoid claiming one mesh equals one actual draw. No device run or production edit.
