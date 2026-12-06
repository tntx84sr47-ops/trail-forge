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
| 2026-12-06 | Lead | dynamic physics | Rapier JS (dimforge/rapier.js) | Apache-2.0 (verify) | wasm, measure | LATER | deterministic build exists; only if dynamic bodies are needed |
| 2026-12-06 | Lead | multiplayer framework | Colyseus (colyseus.io) | MIT | n/a | REJECTED as replacement | own room server + Cloudflare already ships; borrow delta sync/prediction ideas |
| 2026-12-06 | Lead | dialogue scripting | inkjs (github.com/inkle/inkjs) | MIT | measure | LATER | only if story volume outgrows JSON |
| 2026-12-06 | Lead | tree variety | EZ-Tree (github.com/dgreenheck/ez-tree) | MIT | measure | OPTIONAL (ART) | seeded, LODs, GLB export |
| 2026-12-06 | Lead | NPC behaviour trees | mistreevous (github.com/nikkorn/mistreevous) | MIT | measure | PILOT (WORLD) | JSON/DSL trees + visual editor |
| 2026-12-06 | Lead | LOD flicker | three.js LOD hysteresis (built in) | MIT (ours) | 0 | USE NOW (WORLD/ChatGPT) | owner: doors strobe in the distance |
| 2026-12-06 | Lead | far trees | octahedral impostors, InstancedMesh2, 100kTrees | UNKNOWN | ? | READ | licence check before any copy |
| 2026-12-06 | Lead | net smoothing | @geckos.io/snapshot-interpolation | UNKNOWN | ? | READ/EVALUATE | |
| 2026-12-06 | Lead | ECS | bitECS | MPL-2.0 | ~5 kb | LATER | unmodified dependency only |
