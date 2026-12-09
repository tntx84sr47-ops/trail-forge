# MARINE-04 — portable sailing fleet
Owner continuation of the dedicated marine art lane, existing draft PR #858. Start head 3ef232d2, main observed 15ce43dc. Canon review: Florida map lighthouse region contains the galleon dungeon entrance (735,470), mangrove_canoe (530,465), surf_lighthouse (810,345); existing dynamic boat/ferry remain MARINE-01. No confirmed playable sailboat, sailing physics or maritime trade command. These are original art-only studies, not new world IDs, usable vessels, cargo capacity or economic rules. No hot files or shared authority changed.

| Vessel | Length × nominal beam | Masts | Cloth nodes | Near triangles | Mid triangles |
| --- | --- | ---: | ---: | ---: | ---: |
| Sloop | 7.6 × 2.55 m | 1 | 2 | 4432 | 1328 |
| Schooner | 12.4 × 3.65 m | 2 | 3 | 5112 | 1520 |
| Brig | 18.5 × 5.4 m | 2 | 5 | 6184 | 1752 |

Nominal dimensions refer to hull recipe, not overall rig/yard/rudder extents. Tapered hull stations, raised sheer at ends, curved cross sections, deck strips, rails/posts, keel, rudder, hatch, tiller and mooring points. Distinct painted bands, masts, booms or yards, standing rigging and stays. Fore-and-aft triangular sail studies on sloop/schooner, square sails on brig plus jib. Cloth is independently addressable and double-sided; wind is a deterministic signed billow parameter [-1,1], reef [0,.5] reduces hanging height while keeping head origin. These are visual deformation references, not sail aerodynamics, full historical rig, complete reefing/boom maneuver, rope tension, cloth collision, or physics. Fixed rigging does NOT move with reefing. No claim of sail/rig occlusion-free full rig, deck footprint clearance, buoyancy, maritime engineering, realistic wheel or animated anchor. No authentic texture atlas, water shader or actual native lighting; use existing M3.4 material pipeline.

## Reproduce
From repository root:
```sh
node data/art-manifest/marine04-check.mjs
node data/art-manifest/marine04-export.mjs /tmp/tf-marine04
node data/art-manifest/marine04-preview.mjs /tmp/tf-marine04-preview.svg
```
Six self-contained assembled glTF scenes (three vessels x two LODs), 2,683,296 decoded buffer bytes total before base64/JSON; hull and each sail have separate mesh nodes, explicit local origins and stable LOD attachment contracts. Full scene primitives 3 / 4 / 6 respectively, excluding any shadows, runtime materials or water. No claim of real GPU draw calls or device FPS. Export generated on demand; no checked-in glTF binaries. Full source and test logic fetched and executed in V8 with import/Node assertion and console adapters: 793425 numerical assertions PASS (mostly float-by-float comparisons, not independent tests). Includes buffer offsets/indices, binary roundtrip, normal/UV orientation, rig/LOD contracts, deterministic cloth, boundary invariance at wind changes, half-reef height and opposite billow. Node CLI, Khronos validator, actual Godot import, WebGL lab execution and device tests not run.

Actual geometry-based preview: docs/art/marine04-fleet-preview.svg generated in V8 from fetched mid-LOD vertex arrays, orthographic CPU depth-buffer rasterization, quantized diffuse shading. Each vessel is independently scaled to fit its panel (not a scale comparison); no game water, textures, PBR or renderer screenshot. Reproduction source committed; not visually inspected in browser here. Interactive lab via existing client Vite dev server /src/labs/marine04.html: matched camera near/mid or calm/wind, manual billow/reef slider, selectable view and water.

## Registry intake / next
2026-12-08 | ART ChatGPT | MARINE-04 continued #858: sloop/schooner/brig hulls, separate cloth and standing rig, six assembled glTF scenes, CPU actual-geometry preview and comparison lab, 793425 V8 numeric checks PASS. HOOKS none. Suggestions: 1) P0 WORLD/ART confirm coastal routes, world scale and collision authority before any sail commands; 2) P0 shared texture/rig/rope review with M3.4, actual native import and close-up sail attachments; 3) P1 full rig control/reef animation with moving yards/lines, ensure contact before simulation; 4) P1 MARINE-05 Sunken Galleon facade and shipwreck art using existing dungeon anchors without altering interior navigation; 5) P1 MARINE-06 batched wakes, sail/water FX and physical iPhone/M2 profiling only after WD gate. LEAD append once centrally and regenerate registry; do not overwrite concurrent HANDOFF. Draft only, no deployment.
