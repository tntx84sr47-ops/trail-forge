# OSS registry (append-only; one row per candidate, adopted or rejected)
| Date | Lane | Need | Candidate (URL) | Licence | Size (gzip) | Decision | Notes |
|---|---|---|---|---|---|---|---|
| 2026-12-06 | Lead | collision / unstick | three-mesh-bvh (github.com/gkjohnson/three-mesh-bvh) | MIT (verify) | ? | PILOT (WORLD) | capsule character movement example; Node use reported feasible |
| 2026-12-06 | Lead | NPC navigation | recast-navigation-js (github.com/isaac-mason/recast-navigation-js) | MIT (verify) | ? (WASM) | PILOT (WORLD) | navmesh, crowd, obstacles, three.js helper |
| 2026-12-06 | Lead | readable nature models | Quaternius Stylized Nature MEGAKIT (opengameart.org/content/stylized-nature-megakit) | CC0 | n/a | PILOT (ART) | 40 trees, 35 plants, 27 rocks, grass |
| 2026-12-06 | Lead | NPC animation | Quaternius Universal Animation Library | CC0 (verify) | n/a | PILOT (ART/WORLD) | retarget to project rig |
| 2026-12-06 | Lead | touch stick | nipplejs | verify | ? | EVALUATE (Grok) | only if clearly better than our stick |
| 2026-12-06 | Lead | character controller kits | three-player-controller, BVHEcctrl | UNKNOWN | ? | READ-ONLY reference | licence not verified; no code copied until verified (BVHEcctrl is react-three-fiber) |
| 2026-12-06 | Lead | NPC behaviour/steering | Yuka (github.com/mugen87/yuka) | MIT | ~1 MB unpacked, tree-shakable (measure) | PILOT (WORLD/COMBAT) | FSM, goals, steering, perception, navmesh; last push early 2025: keep behind adapter |
| 2026-12-06 | Lead | dynamic physics | Rapier JS 0.21.0 | Apache-2.0 (npm) | wasm 3.1 MB / 1.18 MB gzip; compat .mjs 4.37 MB | FALLBACK | deterministic out of the box; rigid only; high memory in Lead bench |
| 2026-12-06 | Lead | multiplayer framework | Colyseus (colyseus.io) | MIT | n/a | REJECTED as replacement | own room server + Cloudflare already ships; borrow delta sync/prediction ideas |
| 2026-12-06 | Lead | dialogue scripting | inkjs (github.com/inkle/inkjs) | MIT | measure | LATER | only if story volume outgrows JSON |
| 2026-12-06 | Lead | tree variety | EZ-Tree (github.com/dgreenheck/ez-tree) | MIT | measure | OPTIONAL (ART) | seeded, LODs, GLB export |
| 2026-12-06 | Lead | NPC behaviour trees | mistreevous (github.com/nikkorn/mistreevous) | MIT | measure | PILOT (WORLD) | JSON/DSL trees + visual editor |
| 2026-12-06 | Lead | LOD flicker | three.js LOD hysteresis (built in) | MIT (ours) | 0 | USE NOW (WORLD/ChatGPT) | owner: doors strobe in the distance |
| 2026-12-06 | Lead | far trees | octahedral impostors, InstancedMesh2, 100kTrees | UNKNOWN | ? | READ | licence check before any copy |
| 2026-12-06 | Lead | net smoothing | @geckos.io/snapshot-interpolation | UNKNOWN | ? | READ/EVALUATE | |
| 2026-12-06 | Lead | ECS | bitECS | MPL-2.0 | ~5 kb | LATER | unmodified dependency only |
| 2026-12-06 | Lead | dynamic physics (owner: realism) | Jolt Physics / JoltPhysics.js 1.1.2 (github.com/jrouwe/JoltPhysics.js) | MIT (npm) | wasm 2.03 MB / 0.75 MB gzip; wasm-compat 3.24 MB | ADOPT via pilot P1 (WORLD) | buoyancy, soft bodies, vehicles, ragdolls, CharacterVirtual, SaveState; manual destroy() |
| 2026-12-06 | Lead | collision | three-mesh-bvh | MIT | | SUPERSEDED by Jolt for collision | keep only if client picking needs it |
| 2026-12-06 | Lead | destruction | three-pinata 2.0.1 (github.com/dgreenheck/three-pinata) | MIT | measure | PILOT P4 | Voronoi + impact fracture, pairs with physics |
| 2026-12-06 | Lead | mocap | CMU Graphics Lab MoCap (BVH) | free for all uses | n/a | PILOT (ART) | not AMASS, not CC BY-NC repacks |
| 2026-12-06 | Lead | photoreal assets | Poly Haven | CC0 | per asset | PILOT (ART) | decimate + KTX2 |
| 2026-12-06 | Lead | asset pipeline | glTF Transform, gltfpack | MIT | tool only | ADOPT (tools) | |
| 2026-12-06 | Lead | sounds | Sonniss GameAudioGDC | royalty-free licence | per file | PILOT (Grok) | save licence text, no AI training (2024+) |
| 2026-12-06 | Lead | water | skunami.js, jbouny/ocean | MIT | | READ + reimplement | |
| 2026-12-06 | WORLD | NPC daily schedule + weather shelter (WQ2 st.1–2) | mistreevous (github.com/nikkorn/mistreevous), Yuka goals (github.com/mugen87/yuka) — already listed above | MIT | measure | READ (no dependency now) | WQ2's rules are ~150 lines of pure stateless functions (time of day, id hash, weather), which already makes host, guest and save agree; a BT or goal library adds nothing until W-C2, where these rules become BT leaves (water / meal / supper / sleep / eaves) |
| 2026-12-06 | Lead | player vs building collision | Rapier KCC (Apache-2.0), BVHEcctrl / three-player-controller (MIT, three-mesh-bvh), Jolt CharacterVirtual (MIT) | | | READ now, ADOPT later | all need a physics engine or client meshes; the sim is shared TS on the server, so 40 lines of circle push-out (shared/world/player-solids.ts) now; Jolt CharacterVirtual replaces it in physics P1 (W-A3/W-A4) |
| 2026-12-06 | WORLD | LOD / cull flicker (W-A1) | three.js LOD.hysteresis (threejs.org/docs LOD) | MIT | 0 (in three) | READ (pattern used, not the class) | our building levels are built lazily per band (full GLB / mid / far impostor) rather than kept as LOD children, so the same ±12 % dead band lives in client/src/world/lod-band.ts (bandLevel, bandKeep), ~40 lines, no dependency |
| 2026-12-06 | Lead | HUD chip column / toast stack | nipplejs-class and UI kits (survey) | | | REJECT | pure CSS layout fix; no library helps with our own overlay geometry |
| 2026-12-06 | COMBAT | room protocol / reference client (C-A3) | Colyseus @colyseus/schema (github.com/colyseus/schema), fast-json-patch (RFC 6902), msgpackr | MIT / MIT / MIT | 40 KB / 12 KB / 30 KB | READ | our v2 diff ('/'-paths, del then set, rounded) is ~20 lines on each side and already shared by server, phone and the plain reference client; schema codegen or JSON Patch would force a protocol bump for every client; msgpackr is the candidate for a binary v3 once the Godot client exists |
| 2026-12-06 | WORLD | shader regressions after three.js upgrades (W-A2) | three.js renderer.debug.checkShaderErrors / program diagnostics (built in) | MIT | 0 | ADOPT (in use) | ensureTerrainVisible reads the program's diagnostics.runnable and swaps a plain material; no external tool needed. A CI shader-compile gate with glslang (Khronos, BSD-3) is possible later but heavy; READ only |
