# QA-D D18 — bridge construction and deck contract
Pin main 799892628b2b5f8a5139fc52b764dca19e951bed. bridge-mesh.ts 5704881d2a65ea4e8868fb599c33fceba09c3752, regional-crossings.ts b7eb514eb4105eb004c1ca2c25562447992279a2, water.ts e92137f25f610efeccacb63318734f9a781ca7cd, roads.ts 780a864ad73791dab001057de0e1c59dbf690cc7. Actual V8 evaluation of bridgeGeometry and deck query after TS annotation removal. Mock Three constructors capture box dimensions/transforms and merge inputs, not real BufferGeometry, renderer, physics or device test. No production change.

## Construction parameter census
2 styles x7 lengths (2,4,6,9,12,20,40m) x4 widths (1.5,2.6,4,8m) x4 end-height rises (0,.3,1,3m) x3 yaw values (0,.7,1.57 rad) =672 cases. Flat mock ground=0, deck begins y5; synthetic dimensions include extreme slopes, not necessarily game-valid roads. 32,208 box calls, nominal 386,496 box triangles (12/box), zero nonfinite or nonpositive box dimensions. All cases generate at least one support taller than1.1m under this deliberately elevated deck; not actual support-ground collision validation.
Horizontal reference, width2.6, yaw0:
| Span m | Wood boxes | Wood tris | Stone boxes | Stone tris |
|---:|---:|---:|---:|---:|
|2|20|240|9|108|
|4|30|360|10|120|
|6|40|480|12|144|
|9|56|672|15|180|
|12|71|852|17|204|
|20|112|1344|24|288|
|40|215|2580|40|480|
Nominal nonindexed 36 verts/box x44 B/vertex (pos12 norm12 uv8 color12) = 1584 B/box, e.g. wood9m 88,704 B; wood40m 340,560 B, excludes driver/allocator/merge temporaries. Actual authored vertex layout and GPU resource measurements pending.

D-44 P1: v2 story visual width is max(2.6,b.width-.8), while bridgeDeckAt uses full b.width. roads.ts halfWidth for bridge_or_ferry=1.7; model width=2*1.7+.6=4m, visible width=3.2m. Exact deck query and walkGroundAt evaluated at five yaw values, two spans (9,12), three along offsets and 15 transverse offsets: 450 samples, all inside physics rectangle, 300 deliberately chosen outside visual deck still get y=2 over flat ground0. Not a random failure rate. 0.4m strip per side. Rails/other collision may prevent traversal, not tested. Reconcile visual and walkable rectangle in coordination with WORLD; retain story gate semantics, test player feet and rails. Existing e2e central deck test does not establish edge fidelity.

D-45 P2: sloping deck boxes are pitched around center with center offset -thickness/2, not slope-normal offset; top plane vertically above desired deck line by thickness/2*(sec(slope)-1). Analytical maximum across synthetic cases: wood .032111m, stone .120416m, at extreme rise3/span2. Ordinary near-level decks much smaller discrepancy; v2 current caller uses level deck. Longitudinal bounding projection gap estimate max(0, step - length*cos(pitch) - thickness*abs(sin(pitch))) reached .104057m wood and .212326m stone, not actual top surface gap measurement. Review slope-aware deck box placement/length only for valid authored grades. No claim physics defect on v1 or actual bridge.

D-46 P2: near/far detail coverage: regional-crossings bridgeArt has independent deck generator and clamps dimensions 2..40m/1.5..8m; it should not silently replace physical deck for out-of-range inputs. Source-review risk, no current integration assertion. Confirm explicit local coordinate and dimension contract at eventual integration. 
Suggestions: preserve WORLD ownership, verify actual Three geometry bounds and contact across span/width, use real fixed-camera evidence from QA-F, no QA runtime changes.
