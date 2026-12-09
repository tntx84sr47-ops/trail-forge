# ART-PORT — engine-neutral hero asset slice (2026-12-08)
Base 672ef6d4a5caa329c18dfff653cbe413cebf7127. With Godot selected as the native client (docs/PLATFORMS.md), avoid repeating the hero art effort in each engine. No Godot scenes or hot files edited; WORLD/LEAD own runtime import and device measurements. No duplicate #818 work.
## Deliverables
- data/art-manifest/hero-portable-export.mjs: pure JS glTF 2.0 generator and binary contract audit.
- hero-portable-outfit.gltf: 2,732 vertices, 4,840 triangles, nine hierarchical joints, normalized four weights per vertex, inverse bind matrices, UV and neutral vertex colors; derived from CC0 MakeHuman helper-tights and our tailoring study. No actual garment textures, boots/hands or animation clips; LBS only. +Z forward, Y up, metres.
- hero-portable-head.gltf: 4,531 vertices, 8,612 triangles including eyes; neutral young-adult head local anchor and three source expression position morphs. Eyes untextured, no hair, neck, age interpolation or face skeleton. Not a complete character.
Both have self-contained embedded buffers and provenance. Source metadata/license preserved; procedural alterations are Trail Frontier originals.
## Checks executed on actual generated binary payloads
Head: 356324 buffer bytes, normal length max error 3.99e-8, all indices and morph lengths valid.
Outfit: 215392 bytes, weight sum error 2.98e-8, normal length error 4.18e-8, inverse bind translation error 4.29e-8, all indices/joints valid.
No Khronos validator, Godot import, rendering, visual comparison, compilation or device run executed here. The audit is an internal contract check, not conformance certification.
## LEAD/WORLD import handoff (no runtime hook in this PR)
Copy the two glTF files into an agreed folder under godot/ and import in Godot editor. Inspect generated Skeleton3D and Skin, verify rest pose and map nine joint names. Mount the head at the existing hero head anchor (legacy neutral y approximately 1.76m) and validate fit/facing; do not treat that offset as a final rig specification. Test 90-degree elbow and knee bending, eye closure/mouth morphs, UV orientation, normals, mirrored pivots and any seam intersections. Do not enable production until clothed silhouette and actual device test pass. Three.js remains the live client; no changes to rules, saves or network.
## Suggestions
- Share one asset source and a repeatable export path for both engines; add a real glTF validator and Godot import smoke to CI when LEAD approves.
- Next native art priority: separate textured eyes, authored hair/boots/hands, proper cloth panels, materials, age targets and compatible animation clips; do not claim this pilot is a complete rig.
- Preserve same character data and sockets across clients; resolve visual age/level contract before shipping.
- Central suggestion ingestion belongs to LEAD; measured visual/device acceptance must precede production.
