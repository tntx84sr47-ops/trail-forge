# QA-D D19 — road crossing geometry and roadside batching
Pin main 799892628b2b5f8a5139fc52b764dca19e951bed. roads.ts 780a864ad73791dab001057de0e1c59dbf690cc7; geom.ts a669669bff1f62e4dcddea7c41f161d2e64b5115; roadside-mesh.ts 1f5364c9c0c913b6dd8baeb0665383ac33ac5f3b; static-merge.ts 66f48f22aa2eb08d1e20707b15cfe4e7c4b7ee17. Independent analytical review and V8 exact segIntersect extraction; no generated live world or GPU render.

D-47 P1 conditional oblique crossing. roads.ts sets length=river.width+4 irrespective of road/river tangent angle. For ideal locally straight channel, centerline crossing at angle theta needs width/sin(theta) span before any bank allowance. Widths5/8m used in authored Moontrail rivers. 
| Width | Angle | Current length | Bare water span | Shortfall |
|---:|---:|---:|---:|---:|
|5|15|9|19.319|10.319|
|5|30|9|10|1|
|5|45|9|7.071|0|
|5|60|9|5.774|0|
|5|75|9|5.176|0|
|5|90|9|5|0|
|8|15|12|30.910|18.910|
|8|30|12|16|4|
|8|45|12|11.314|0|
|8|60|12|9.238|0|
|8|75|12|8.282|0|
|8|90|12|8|0|
4/12 synthetic examples underspan even without bank margin. Even at 45deg wider river leaves .343m per end. Actual road fill, river curvature, water ribbon vs physics channel, and bank elevations may change required span; no current shipped crossing claimed faulty. WORLD owner should enumerate actual seed/anchor crossings, use local channel/terrain intersections to choose a span and verify deck/road continuity rather than simply extending every bridge.

D-48 P1 conditional duplicate crossing. Exact segIntersect returns inclusive endpoint intersections; buildRoads appends a bridge per segment pair without visible dedup in this loop. 20 synthetic cases (angles15,30,45,60,90 x road split at crossing yes/no x river split yes/no), 14 return >1 hit at same location, maximum4; at45 floating-point boundary yields 1 or3 hits in split cases. No full world builder run; same-point candidate duplicates are reproduced using source helper and nested pair iteration. Need inspect real generated crossings, dedup candidates by road/river and spatial tolerance without merging distinct close crossings; preserve authoritative deck heights, gate and intersection direction. Duplicate render overlap is conditional, not observed. 

D-49 P2 static prop merge strips original color attribute and writes only uniform mat.color, despite batchableMaterial allowing vertexColors. Source-review risk for new painted props, not current roadside uniform materials. Confirm actual caller with vertexColors, preserve per-vertex color times tint and material classification, compare before/after on actual Three. D-50 P2 RoadsideView.update resets sights/spots before no-context return but not stats.calls/verts; stale telemetry after v2->v1 if same view retained. Source-review only, actual transition untested; reset counts with scene removal. Whole-map roadside merge trades culling for fewer calls; profile visible/submitted vertices before changing batching policy. 
Suggestions: WORLD/LEAD audit generated crossing set, QA-F capture angles and edges, QA-D retest source changes. No changes to runtime or ART.
