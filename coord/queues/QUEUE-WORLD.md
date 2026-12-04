# QUEUE-WORLD (claude3, branch claude/world-v2)

Strengths used: deterministic geometry/pure modules, pathfinding, procedural terrain, performance work, save/migration safety, large multi-file client+shared+server changes.
Zone: shared/terrain.ts, lake-profile.ts, shared/world/**, world2-spawn.ts, quest-sites.ts, travel.ts, villages/seed.ts (positions), data/world-map.json, data/terrain-v2.json, client/src/render/terrain.ts, client/src/render/world2/**, client/src/actors/grounding.ts, client/src/ui/panels/map-*.ts, tests/world2-*, tests/e2e/world2-*.
Already done: A1 (shared/world model: regions, rivers, 59 roads, bridges, plateaus, anchors).

## W1 | A2 client render of the v2 world
Roads (flattened ribbons with edge blend), rivers (animated surface at the model's non-rising level), 11 bridges, village plateaus, per-region ground materials/splat, shoreline. Sector culling for the four ring groups (trees/grass/undergrowth/reeds are frustumCulled=false today; see docs/qa/PERF-PASS-GROK.md): 16 m sectors, cull by frustum + distance, keep draw calls <= 150 high / <= 120 medium.
Done when: `?world=2` camp -> first village by road at 956x440 with screenshots (day/dusk, road, river, bridge, village); bench JSON before/after in docs/bench/; no visible popping at the sector border (screenshot pair).

## W2 | A3 gameplay on the v2 map
world2-spawn driven by spawn zones and regions (resources + animals per region, density by distance from villages/safe zones); quest-sites positions read from world-map POI/dungeon/lantern anchors (keep the signal ids); villages from the map; safe zones respected by spawns. Expose the same spawn points to COMBAT via `shared/combat/spawn-provider.ts` data (write a small adapter file in shared/world/, tell claude5 via inbox-claude.md).
Done when: tests that every quest signal used in data/quests.json has a reachable site in v2; every POI is land and reachable from camp by the trail graph; spawn density within +-15% of the per-region table; e2e walk camp -> Moon Grotto marker advances the chapter.

## W3 | World map screen + minimap + compass
New client/src/ui/panels/map-v2.ts: regions, roads, rivers, villages, discovered POIs (fog of war per player, uses `discovered`), player + partner dots (green online / grey offline), main-quest marker. Minimap in the HUD corner (non-tappable, <= 28 px bar rule) via a hook in the WORLD block. RU/EN labels from world-map.json.
Done when: screenshots of map open/closed at 956x440 in RU and EN; discovering a POI updates the map in a two-context e2e; map render cost < 1 ms (measure).

## W4 | Navigation: pathing for walkTo / child mode / companions / horse
`shared/world/path.ts`: A* on a coarse nav grid + trail graph shortcuts (roads preferred, water/steep avoided, bridges used). Replace straight-line `walkTo`, Jacqueline follow and horse follow with path following (stuck detection + repath). Goal-marker navigation line to the next goal following roads.
Done when: property tests: 200 random start/goal pairs on 5 seeds all reach or return an explicit unreachable; no path crosses water without a bridge; child-mode walk to a village by road in e2e; no per-frame allocation in follow loop.

## W5 | Water and crossings
Swimming rules in the lake/rivers: speed, stamina/breath hook (use existing vitals, do not add a new vital), shallow ford vs deep water classification from the river model, bridge preference, safe respawn on the nearest bank if breath runs out in Family (no item loss). Fishing-spot anchors from the map for the O1 fishing mini-game if it exists (read first; do not invent).
Done when: unit tests for depth classification and breath; Family never drowns (property test over random swim paths); e2e swim across the lake at 956x440.

## W6 | Terrain streaming, LOD and load time
Chunked terrain mesh with 3 LOD rings and skirts, background generation in a worker where possible, memory budget on iPhone (client/src/render/gpu-mem.ts shows current accounting; docs/LOAD.md has load numbers). Target: first playable frame no slower than today, peak GPU memory down >= 25% on `?world=2`, no hitches > 50 ms while walking at run speed.
Done when: before/after numbers in docs/bench/; screenshots proving no cracks at LOD borders; SwiftShader limits stated honestly.

## W7 | World release: v2 for new worlds, v1 safe
New worlds default to v2; existing family worlds stay v1 forever unless the host explicitly creates a new v2 world; save/room metadata carries `worldV`; `shared/migrate/world-*.ts` only where lossless. Needs a hook in client/src/start/** (Grok zone): do NOT edit it, write the exact hook into docs/requests.md and coord/inbox-grok.md.
Done when: old v1 save fixture loads in v1 unchanged; new v2 world survives server restart (node server test); two phones join the same v2 world (e2e); no code path can silently convert a v1 world.

## W8 | Dungeon and arena spaces (shared, deterministic)
For the 8 dungeon entrances and 15 boss arenas: `shared/world/spaces.ts` giving entrance trigger, interior layout seed, collision footprint, spawn slots, exits, lantern/puzzle slots (names only, no combat logic). COMBAT consumes it; ChatGPT art consumes the slot names. Write docs/world/SPACES.md with the contract first, announce it in inbox-claude.md and inbox-claude (combat) before coding.
Done when: tests for entrance -> interior -> exit round trip, no overlap between footprints and world geometry, deterministic by seed; contract doc reviewed by lead.

## W9 | Spatial index and interest management
`shared/spatial.ts` (grid hash) for entities/resources/animals; server snapshot filtering by distance (players only receive entities within ~120 m + important markers) with a hook agreed with claude5 for room-sim (do not edit room-sim.ts: request the hook). Measure bytes/s per player before/after in a 3-player simulated room.
Done when: bandwidth drops >= 40% in the sim with identical gameplay state on each client for visible entities; tests for border entities (enter/leave without flicker or dupes).

## W10 | World soak + determinism gates
Headless soak script `scripts/soak-world.mjs`: 3 simulated players walking random routes for 2 simulated hours on 5 seeds, checks invariants (no NaN, no player below ground/in water without swim, no entity outside bounds, tick time p95). Add `scripts/ci-like.sh` that hides client/node_modules and runs root tsc + vitest (CI parity, see HANDOFF note about 'three' imports). Report in docs/qa/SOAK-WORLD.md.
Done when: soak green on all seeds; p95 tick time recorded; a regression test for every bug the soak finds.

## Audit tasks (when W1-W10 are done)
- A: find and fix every `?world=2` console error/warning in a 10-minute scripted walk.
- B: review shared/terrain.ts for hot-path allocations and fix.
- C: write docs/world/WORLD-V2-HANDBOOK.md (how to add a POI/region/road safely).
