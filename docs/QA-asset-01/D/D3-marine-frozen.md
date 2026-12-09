# QA-D D3 — MARINE frozen geometry extension
Frozen #858 dfa8ba4ab6abb2e10e1e5082dcceaa7e399d1d5e. Separate from later PR-head delta. Independent execution in V8, exact fetched pure functions (export declarations removed only). Source blobs: marine02-rivercraft 8600edb3ba321bd966628b5fd0936229a3b5da5c; marine03-fishing e48f37e25e152d27482fcdcb1087848cfcd01323; marine04-sailing 4b7ddfb646a56378f5851efcffbf1d411331888c; marine05-wreck c1f973352e1b1d42b13c7b2097f64846e68f4f26. No CLI or render.

46 static variants, 35082 near + 12084 mid stored triangles (not simultaneous scene). PASS all finite POSITION/NORMAL, area >=1e-10 m², cross product vs supplied flat normal positive, max normal length error 4.441e-16, min area 5.34645e-7 m². All 23 near/mid socket dictionaries equal. Not proof of exterior winding or manifold geometry. Raw float32 bytes include position/normal/color/UV = 132 bytes per nonindexed triangle.

| Asset | Near | Mid | Raw near bytes | Raw mid bytes | Support delta cm |
|---|---:|---:|---:|---:|---:|
| dugout | 2288 | 584 | 302016 | 77088 | 2.997 |
| ribbed-canoe | 2608 | 648 | 344256 | 85536 | 3.125 |
| log-raft | 3444 | 1452 | 454608 | 191664 | 1.341 |
| paddle | 192 | 96 | 25344 | 12672 | 0.436 |
| pole | 96 | 48 | 12672 | 6336 | 0.308 |
| lake-skiff | 1800 | 696 | 237600 | 91872 | 5.109 |
| coastal-skiff | 1800 | 696 | 237600 | 91872 | 5.072 |
| creel | 1300 | 304 | 171600 | 40128 | 1.164 |
| fish-crate | 240 | 240 | 31680 | 31680 | 0.000 |
| net-bundle | 792 | 288 | 104544 | 38016 | 3.680 |
| rope-coil | 650 | 232 | 85800 | 30624 | 0.980 |
| lantern | 144 | 124 | 19008 | 16368 | 0.197 |
| float-line | 120 | 100 | 15840 | 13200 | 0.124 |
| sloop hull | 3424 | 1136 | 451968 | 149952 | 4.407 |
| schooner hull | 3600 | 1232 | 475200 | 162624 | 6.119 |
| brig hull | 3664 | 1272 | 483648 | 167904 | 9.567 |
| galleon-bow | 3628 | 1192 | 478896 | 157344 | 16.319 |
| galleon-stern | 3628 | 1192 | 478896 | 157344 | 27.259 |
| hull_rib | 444 | 180 | 58608 | 23760 | 6.500 |
| mast_fragment | 192 | 116 | 25344 | 15312 | 5.960 |
| rope_net | 720 | 96 | 95040 | 12672 | 7.437 |
| cargo_barrel | 224 | 112 | 29568 | 14784 | 2.113 |
| broken-planks | 84 | 48 | 11088 | 6336 | 20.050 |

Support test: 1368 fixed polar/azimuth directions per family. Max absolute difference in extremal vertex projection. 10 families exceed proposed 5 cm review trigger (not official rejection rule). D-08 P1: galleon stern 27.26 cm, bow 16.32 cm, broken planks 20.05 cm; evaluate near/mid on fixed camera and scale, including intentional missing debris. D-09 P1: brig 9.57 cm, schooner 6.12 cm, both skiffs ~5.1 cm, wreck rib 6.5 cm, mast 5.96 cm, net 7.44 cm. Threshold must be projected screen error, not blindly equal across vessel sizes. No direct source repair.

## Sails
300 generated cloth variants, across 2/3/5 sail specs x 2 LOD x 5 winds (-1,-.65,0,.65,1) x 3 reef fractions (0,.25,.5). 90,720 triangles examined across combinations; zero nonfinite or degenerate. Minimum area 1.58989e-4 m². Assembled hull+cloth: sloop 4432/1328; schooner 5112/1520; brig 6184/1752. Matches frozen art documentation. No cloth physics, rig attachment collision, wind forces, dynamic performance or actual draw-call claim.

## Fishing gear bounds
8 combinations (lake/coastal x near/mid x net/line). Transform every actual prop vertex using loadout yaw and translation. Compare AABBs of all 6 pairs of 4 cargo objects: 48 comparisons, zero positive-volume AABB overlap; all props within global hull X/Z bounds. This does NOT prove contact with actual hull interior: rail, narrow bow, deck support and seat occupancy require local mesh testing. AABB positive gap crate/creel along X >=.10654 m. Physical clearance remains BLOCKED. Do not infer capacity or collision.

Suggestions:
- ART P1 D-08/D-09 preserve visually important wreck silhouette and quantify screen-space difference; re-evaluate at actual LOD transition distance.
- WORLD P1 use shared gear batching, preserve anchors and independently test local hull contact/collision and passenger clearance.
- QA-F use fixed-camera comparisons; do not count 300 parameter samples as 300 independently authored assets.
- LEAD record findings in existing tree, no duplicate QA lane.
