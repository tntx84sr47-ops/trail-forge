# MARINE-03 — fishing craft / removable gear
Dedicated ART lane, continues draft #858. Start head 590a00d, main observed 9ef0ba9. Canon: fisher_jetty, Moontrail lake, (288,-88), radius 8, existing optional discovery "Рыбачий настил"; WORLD T-36 N5 already assigns a fisher to dry shore spots, with fishing animation. No verified boat fishing command in reviewed shared/create-game.ts or item definitions. These are art-only candidate skiffs and props; do not introduce vehicle ID, fish yields, recipes, inventory or profession automation. No renderer, main, game physics or economy change.

| Asset | Near triangles | Mid triangles |
|---|---:|---:|
| Lake skiff, 4.45 x 1.48 m | 1800 | 696 |
| Coastal skiff, 5.4 x 1.72 m | 1800 | 696 |
| Creel | 1300 | 304 |
| Fish crate | 240 | 240 |
| Net bundle | 792 | 288 |
| Rope coil | 650 | 232 |
| Lantern | 144 | 124 |
| Float line | 120 | 100 |

Separate silhouettes, curved cross-section, open inner walls, longitudinal floor boards, two thwarts, stern transom, cleats, higher coastal bow and teal painted edge. Surface-aware face projection and continuous hull band UVs replace collapsed planar UVs for this tranche; this is not a production texture unwrap or measured material. Net bundle is a folded core with visible strands, not a simulated transparent deployed net. Lantern amber panels are opaque, no emissive or real-time light. Basket is approximate wicker, not fully woven. No genuine wet surface, licensed texture, light bake, hull watertightness or seaworthiness claim.

Two optional deck loadouts (net / float line) share socket contract, empty hull too. Four removable props per outfitted boat; net and float line are mutually exclusive, line is rotated across the boat. Separate rope coil is available as dock decor, not piled on net. Net-equipped hull total near 4276 triangles, mid 1652 (hull+crate+creel+lantern+net). Line-equipped hull near 3604, mid 1464. Oars are separately reusable from MARINE-01; these counts exclude them. Runtime implementation must bake stationary gear into a shared opaque mesh where possible to preserve WORLD n+2 architecture, otherwise review measured draw-call budget. No claim of footprint clearance: cargo overhang, rail intersection, actual human posture, net/paddle handling all need rendered inspection and full bounds tests.

## Reproduce
```sh
node data/art-manifest/marine03-check.mjs
node data/art-manifest/marine03-export.mjs /tmp/tf-marine03
```
16 generated-on-demand self-contained glTFs, 1,257,432 decoded bytes total before base64 and JSON, named sockets and manifest loadout placements. No generated binary files checked into git. Tests: exact fetched source and audit run in V8 with import/Node assertion and console adapters, 363014 numeric assertions PASS; many individual binary float comparisons. Includes noncollapsed UV on every triangle, inner/outer orientation, budgets, stable LOD sockets, exclusive gear modes, determinism. Node CLI, Khronos validator, Godot import, WebGL lab execution, actual screenshots and physical iPhone/M2 tests NOT run. Client Vite lab /src/labs/marine03.html compares near/mid or bare/outfitted with identical camera, lighting and selectable water. No screenshots claimed.

## Registry intake
2026-12-08 | ART ChatGPT | MARINE-03 continued #858: lake and coastal skiffs, six modular props, 16 exportable glTFs, two alternative gear loadouts and empty hull, noncollapsed per-face UV, matched lab. 363014 V8 numeric checks PASS; Node/Godot/browser/device pending. HOOKS none. Suggestions: P0 ART/WORLD inspect actual loaded footprints and existing fisher_jetty before integration; P0 merge stationary kit into opaque body using shared M3.4 atlas, preserve WORLD n+2; P1 actual fisherman hand/gear contacts, wet wood, lantern emissive without light per boat; P1 next MARINE-04 sailing vessels as art studies only, no new gameplay commands. LEAD append once centrally; do not overwrite concurrent HANDOFF.
