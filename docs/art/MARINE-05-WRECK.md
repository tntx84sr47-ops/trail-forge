# MARINE-05 — Sunken Galleon wreck art
Owner continuation, draft #858. Start head 51965498. Verified main canon: Florida lighthouse region, chapter 13, POI galleon (735,470), radius 16, offshore marker approached by tide gate from reef_pier. Dungeon sunken_galleon uses separate interiorSpace, entryLocal and exitLocal [0,0]. Existing floor/wall/doorway/corner/ceiling/gate/steps/window modules carry structural/navigation semantics. Existing decorative IDs hull_rib, mast_fragment, rope_net, cargo_barrel are the only canonical interior assets addressed here. No replacement of manifest, renderer, entry marker, dungeon floor, tide gate, collision, spawn, loot, combat or shared rules.

| Asset | Near triangles | Mid triangles |
| --- | ---: | ---: |
| Bow fragment | 3628 | 1192 |
| Stern fragment | 3628 | 1192 |
| Hull rib | 444 | 180 |
| Mast fragment | 192 | 116 |
| Torn net | 720 | 96 |
| Cargo barrel | 224 | 112 |
| Broken planks (proposed) | 84 | 48 |

Bow/stern use curved cross sections, missing shell cells, interior and exterior faces, exposed edges, timber ribs, keel, snapped deck beams and splinters. Olive/grey vertex color bands suggest water-aged wood; not a measured algae material. The shell has deliberate holes and open edges, not watertight. Near and mid share major fracture regions, not identical silhouettes. The net has broken strands and simplified knots, barrel has staves and hoops. No actual textures, rope simulation, particle or underwater lighting integration, torn sail or live loot. Broken planks are a new visual study, not a canonical gameplay ID.

## Placement contract
wreckLayout() describes marker-local conceptual arrangement only, both fragments offset +6.45 m on local X, Z centres +5.2/-4.3 m. Proposed reserved approach strip X [-2.5,2.5], Z [-16,16]; audited all vertices for both LODs: minimum distance beyond strip edge 0.85 m, maximum horizontal radius 11.796 m (<16). Because both fragments lie in one half-plane and inside a convex disc, their triangles do too. This does NOT validate actual terrain, approach direction, marker scale, player collision, tide gate reachability or water depth. WORLD must orient and ground the layout using actual reef route, or omit it. Fragment origins at seabed Y=0; interior props at floor Y=0. Barrel fits existing .72 m width and .90 m height, rib proposed width within 2 m module; net approx 1.18 m wide vs legacy approx 1.135 m, so require explicit scale/clearance review. Do not blindly replace existing decor transforms or attach new collision.

## Reproduce and evidence
```sh
node data/art-manifest/marine05-check.mjs
node data/art-manifest/marine05-export.mjs /tmp/tf-marine05
node data/art-manifest/marine05-preview.mjs /tmp/tf-marine05-preview.svg
```
14 self-contained glTF exports on demand, 1,564,992 decoded buffer bytes total before JSON/base64. One opaque primitive per asset, vertex colors and UVs, no third-party textures. Exact fetched source and audit executed in V8 with import/Node assert/console adapters: 508469 numeric checks PASS, including many per-float comparisons, not independent gameplay scenarios. Includes normals, noncollapsed UVs, buffer roundtrip, LOD sockets, module envelope and conceptual approach exclusion. Node CLI, Khronos validator, Godot import, actual underwater render, device FPS, integration and clearance in real level not run. CPU orthographic near-LOD depth-buffer preview docs/art/marine05-wreck-preview.svg generated from actual mesh arrays in V8; individually framed, simplified shading, not live render and not visually inspected in browser here. Matched near/mid lab /src/labs/marine05.html with toggled fog and view; WebGL execution not verified.

## Registry intake
2026-12-08 | ART ChatGPT | MARINE-05 continued #858: two fractured wreck sections, four canonical decor studies plus broken plank study, 14 glTF exports, near geometry projection, matched LOD lab, 508469 V8 numeric checks PASS. HOOKS none. Suggestions: 1) P0 WORLD verify reef_pier approach direction, depth, terrain and route before placement; 2) P0 ART/WORLD review net and rib existing scale and real room clearance; 3) P1 M3.4/M3.7 shared weathered wood, marine growth, underwater haze/caustics and light budget; 4) P1 torn fabric and debris dressing after scene review; 5) P1 MARINE-06 pooled wakes and splash reference, no per-boat light or particle object, physical iPhone/M2 gate before integration. LEAD append intake once centrally, preserve draft; no deployment.
