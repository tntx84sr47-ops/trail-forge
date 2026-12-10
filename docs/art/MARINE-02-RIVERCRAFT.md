# MARINE-02 — river craft / decorative and future transport art
Owner request: continue the dedicated marine ART lane. Start of tranche: existing #858 head eec7bb79; main observed 5894d339. No changes to world logic or saved IDs. Existing canon: data/art-manifest/dungeons.json has a five-box decorative canoe in dungeon index 3 and decorative boat/canoe props; data/world-map.json has mangrove_canoe (530,465), Florida, chapter 12, region lighthouse. The existing dynamic boats and ferry are MARINE-01. Do not promote these new visual recipes to playable vehicles without WORLD/LEAD approval. Their life-size envelopes differ from current decorative box footprint (~1.12 x 1.66 m); inspect placement and use explicit approved prop scaling rather than replacing the dungeon asset globally.

| Source art family | Near triangles | Mid triangles | Nominal envelope |
| --- | ---: | ---: | --- |
| Dugout | 2288 | 584 | 3.85 x .87 m |
| Ribbed canoe | 2608 | 648 | 4.35 x .91 m |
| Log raft | 3444 | 1452 | 3.8 x 2.05 m |
| Paddle | 192 | 96 | 1.72 m |
| Push pole | 96 | 48 | 2.85 m |

Two different canoe constructions, variable cross-section and rocker, inner shell and rim, two thwarts/seat positions, bracing ribs in the built canoe; seven individual logs, exposed endgrain, transverse beams, partial working platform and visible rope lashings in the raft. The raft rope geometry was reduced from 5764 to 3444 near body triangles (-40.25%), retaining bindings at every log/beam crossing. Rope paths are approximate decorative loops, not load-bearing engineering. No hull watertightness, hydrodynamic, swept clearance or collision assertion. Original procedural vertex color, no third-party source, no actual texture atlas or physically measured wood. Oar/pole grips are authoring markers only. No new gameplay IDs or capacity/prices.

## Reproduce
From repository root:
```sh
node data/art-manifest/marine01-check.mjs
node data/art-manifest/marine02-check.mjs
node data/art-manifest/marine02-export.mjs /tmp/tf-marine02
```
New export produces 10 self-contained glTF files and manifest, total decoded buffer bytes 1512192. Files generated on demand, not checked in. One opaque mesh primitive per art asset, linear colors, flat normals, simple planar UVs, +Y up and +Z bow; each tool is +Y shaft. Preserve shared materials and instance identical assets. LOD socket locations identical. Runtime draw calls not measured. Exact fetched generators, exporter functions and committed test logic run in V8 with import/Node assertion/console adapters: 425203 numeric checks PASS (many individual float32 comparisons, not independent gameplay tests). This includes buffer roundtrip, hull wall normal opposition, triangle budgets, LOD anchors, bounds, deterministic reconstruction. Node CLI execution, Khronos validator, Godot import, actual browser renders and physical device performance not tested. Lab via existing client Vite dev server /src/labs/marine02.html; near/mid or schematic/near, identical camera/light, removable water and tool, side/top/quarter. The reference is a simplified schematic, not a production capture. Do not call visual acceptance complete until actually viewed.

## Next and registry
1. P0 WORLD/ART confirm canoe placement scale/footprint in chapter 12 and dungeon, and preserve entry paths and existing save IDs; choose one exact approved variant.
2. P0 ART add shared wood/bark/endgrain/rope material atlas and tangents, correct per-surface UVs; reuse M3.4 rather than creating competing materials. Compare closeups and gameplay distance under Metal.
3. P1 ART/COMBAT establish hand poses for paddle and pole, contact frames and clearance in lab; no gameplay authority.
4. P1 WORLD/LEAD decide whether raft/canoe become rideable; require physics, inventory and progression contract before adding commands.
5. P1 ART next MARINE-03 fishing skiff and equipment as visual study; Sunken Galleon facade follows actual dungeon anchors, no change to interior.

2026-12-08 | ART ChatGPT | MARINE-02 continued existing #858, two canoe constructions, lashed log raft, paddle/pole, near/mid, ten glTF exports, comparison lab. Tests: V8 exact-source 425203 PASS; no Node/Godot/browser/device render. HOOKS none. Suggestions: 1) P0 confirm chapter 12 and dungeon decorative footprint before placement; 2) P0 shared M3.4 bark/endgrain/rope atlas + proper UV/tangents; 3) P1 paddle/pole hand contact; 4) P1 WORLD/LEAD decide rideability before command changes; 5) P1 fishing skiff and existing galleon art. LEAD append once centrally and regenerate registry, no main or shared log overwrite.
