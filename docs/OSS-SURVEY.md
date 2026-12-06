# OSS survey: what we need overall and which big blocks of ready code cut the work (Lead, 2026-12-06)

Owner correction: not a scan before every task (30 min to save 15 is silly), but ONE survey of the whole project. This is it.
Per-task scanning now applies only to a NEW subsystem that would take more than ~1 day and is not listed below.

## Verdict in one paragraph
There is no ready-made engine to swap in for our core: the family modes, the economy/orderbook, items/quality/mastery, villages,
the room server and the saves are specific to this game, and replacing them would cost more than it saves. The real, big time
savers are three small MIT libraries that map exactly onto the owner's complaints (stuck in objects, NPCs through buildings /
teleporting / unnatural, hand-written AI): collision (three-mesh-bvh), navigation (recast-navigation-js) and NPC behaviour (Yuka).
Plus CC0 art packs for readability. Everything else is "read, borrow ideas, do not adopt".

## Needs map
| Area we need | Today | Ready code that covers it | Decision |
|---|---|---|---|
| Hero collision, unstick, camera vs walls | hand-written, hero sticks | three-mesh-bvh (MIT): triangle BVH, capsule character-movement example | PILOT now (WORLD) |
| NPC/villager paths around buildings, crowds, obstacles | hand-written, villagers clip/teleport | recast-navigation-js (MIT): navmesh generation, pathfinding, crowd, temporary obstacles, three.js helpers, Node + web | PILOT now (WORLD) |
| NPC behaviour: states, goals, wander, avoid, perception, memory | hand-written jobs/taskKind state machine | Yuka (MIT): FSM, goal-driven agents, steering (wander/arrive/flee/obstacle avoidance/separation), perception, navmesh, serialisation; engine-agnostic so it can run in shared/ on the server | PILOT: use its steering + goal arbitration under our existing job table, behind an adapter (WORLD + COMBAT) |
| Dynamic physics (carts, ragdoll, falling props) | none | Rapier (Rust/WASM, official JS bindings, cross-platform deterministic build, kinematic character controller; `-compat` builds embed the wasm) | LATER, only if a feature really needs dynamic bodies; BVH is lighter for static collision |
| Multiplayer rooms, state sync, prediction | own WS room server + Cloudflare worker, already shipping | Colyseus (MIT: rooms, matchmaking, delta sync, client-side prediction), PartyKit/Durable Objects (we already use Cloudflare) | DO NOT REPLACE (rewrite risk, family worlds must not break); borrow delta-sync and prediction ideas; note Highvale runs the same room code in a Web Worker for single player, which is exactly our shared/ design |
| Dialogue / quest scripting | JSON story data | inkjs (MIT, zero dependencies, runs in Node and browser) | LATER: only if ChatGPT's story volume outgrows JSON; not now |
| Trees and vegetation variety | Quaternius GLBs + procedural grass | EZ-Tree (MIT, seeded, LODs, GLB export) for more tree variety; Quaternius Stylized Nature MEGAKIT (CC0) | PILOT art packs (ART); EZ-Tree optional |
| Character models and animation | Quaternius characters + own rig | Quaternius Universal Animation Library (CC0) | PILOT (ART + WORLD) |
| Virtual stick / touch | own | nipplejs-class stick | EVALUATE only (Grok) |
| Sounds (axe, pick, footsteps) | procedural synthesis | CC0 field recordings, licence checked per file | PILOT (Grok audio) |
| Terrain, water, sky, grass shaders | own | many demos; none is a drop-in for our world format | KEEP own, read for techniques |

## What this changes for the lanes
- WORLD (claude3): three-mesh-bvh pilot first (smallest, fixes the "stuck" complaint), then recast-navigation-js for villagers, then Yuka steering under the existing job table.
- COMBAT (claude5): Yuka goal arbitration / steering for mobs and bosses is a pilot candidate after WORLD's adapter exists; no new netcode.
- ART (ChatGPT): CC0 packs and animation library as above; licence text saved per pack.
- ITEMS, Grok: nothing to adopt in their core; Grok evaluates stick and CC0 sounds.
Each pilot ends with a row in docs/oss/REGISTRY.md: adopted, or rejected with the reason (size, determinism, fit).

## Risks to check in every pilot
Size (gzip) and phone cold start, WASM loading offline/PWA, determinism between server and client, licence text saved, and that
`shared/` still imports no browser code. Maintenance: Yuka's last push was early 2025, so wrap it and keep the adapter thin.

## Round 2 (owner: look at everything useful, commercial use OK) — 2026-12-06
### How we may use code (owner question)
- MIT / BSD / Apache / ISC / zlib / CC0: we may use, copy, MODIFY and sell. Only condition: keep the author's copyright + licence text
  (Apache: also its NOTICE file). Editing does not change that. Put the text in `docs/oss/licences/<name>.txt` and a CREDITS row.
- "Read and reimplement our way" is the default mode: ideas, algorithms and architecture are free to learn from any licence.
  If we copy or closely port a file (even rewritten line by line), it counts as a copy: keep the notice.
- GPL / AGPL / LGPL / non-commercial / no licence: read for ideas only, never copy or port code.
- MPL-2.0: OK as an unmodified dependency; if we edit its files, those files stay MPL and their source must be published.

### Additions to the needs map
| Area | Candidate | Licence (seen) | Use |
|---|---|---|---|
| NPC brains readable by non-programmers | mistreevous: behaviour trees in TS for Node + browser, JSON or small DSL, in-browser visual editor | MIT | PILOT with Yuka: trees decide "what" (chop, carry, rest), Yuka steering does "how to walk" |
| Distant doors/houses flicker (owner report) | three.js `LOD.addLevel(object, distance, hysteresis)` already has a hysteresis argument | three.js MIT (already ours) | FIX NOW: WORLD/ChatGPT use hysteresis on village/building LOD and any custom cull |
| Many trees far away on phones | octahedral impostors + InstancedMesh2 with BVH culling (forum demo: 200k trees, aimed at mobile); 100kTrees instanced-LOD source | not verified | READ for technique; adopt only after licence check |
| Grass that reads as grass, not sticks | instanced grass techniques (al-ro grass, keaukraine vegetation, MIT source) | MIT where stated | READ + reimplement in render/world2 grass |
| Smooth remote players/mobs between server frames | @geckos.io/snapshot-interpolation (snapshot/entity interpolation, vault, optional typed-array compression) | not verified | READ / maybe adopt in client net layer (COMBAT/Grok) |
| Data-oriented entity store for thousands of NPCs/mobs | bitECS (~5 kb, Node + browser, serialisation) | MPL-2.0 (latest) | LATER, dependency only, unmodified; not now (our state shape is fine) |
| Dynamic physics | Rapier | Apache-2.0 | LATER (see above) |
