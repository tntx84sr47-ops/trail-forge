# M3z — separate two-layer eyelid shell prototype

Independent continuation of #910. This is new procedural geometry derived from seven paired rim landmarks per eye (M3n) and the actual 86-triangle eye meshes, not another correction to the original head deltas. Each upper/lower lid has two grid surfaces, joined perimeter walls, fixed outer anchor and moving rim. 24 columns × 6 rows of quads, 350 vertices and 696 triangles per shell (4 shells = 1400 vertices/2784 triangles). Upper travel share .78, lower .22. Z-offset thickness .65mm (not normal thickness), radial envelope with .65mm forward clearance parameter; closure gap .12mm by construction. This is a geometric proxy, not validated anatomical tissue.

## Radius sweep
30 lid-eye cases per scale, positive-X eye, blink 0/.5/1, five gaze angles.

| Scale of maximum measured eye radius | Radius mm | Transverse pair occurrences |
|---:|---:|---:|
| .70 | 15.976 | 2612 |
| .75 | 17.117 | 531 |
| .80 | 18.258 | 0 |
| .84 | 19.171 | 0 |
| .88 | 20.084 | 0 |
| .92 | 20.997 | 0 |
| 1 | 22.822 | 0 |

Selected .80 is smallest tested zero-occurrence radius, not a proven global optimum or clearance guarantee. Default generator remains .84; audit explicitly chooses .80.

## Independent checks
Both actual eyes × two lids × five blink phases (.13,.37,.64,.89,1) × six held-out gaze angles = 120 lid-eye cases, zero detected transverse pairs. Ten upper/lower shell comparisons zero transverse pairs. Twenty shell topology checks: zero open edges, winding conflicts, nonmanifold edges, degenerate faces, or adjacent normal fold flags at threshold -.95. Z thickness .65mm, measured gap .12mm at full closure (not full occlusion). Nearest column outer rim vs 28 rest head landmarks: signed Z discrepancy +.48286 to +2.80956mm. The new shell may protrude or overlap the existing face; it has no sewn seam and face collision has not been evaluated. Do not attach it over existing eyelids or claim a production visual improvement.

Reproduce: node data/art-manifest/npc-lid-shell-audit-m3z.mjs [--strict]. Numerical module bodies executed in JS isolate, Node CLI not run. Sampled transverse tests exclude tangencies, coplanar and continuous-time intersections; no rendered evidence, physical thickness validation, normal offset, aperture occlusion, Godot native import or device tests. Strict release gate deliberately fails.

## Registry intake
1. P0: fit new outer rims to reviewed face geometry, with actual face aperture cut/seam correspondence; test head-shell collisions and avoid double geometry.
2. P0: solve seam and eye clearance together; preserve a plausible tissue thickness measured normal to the surface, not only along Z.
3. P0: author canthi and closure contact; verify complete optical occlusion at several cameras/gaze angles instead of assuming .12mm gap is invisible.
4. P1: derive skin weights and continuous upper/lower lid motion, normals and UVs; evaluate mobile triangle budget and LOD.
5. P0: no asset promotion, merge or deployment until native Godot and Apple device visual acceptance.
