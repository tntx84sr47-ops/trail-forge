# Agent01 — dungeon world membership / transition acceptance

Inspected main b917448ec9f5253737b8c1142247550a9e6b65f6. LEAD owns ART-INT-2/6, WORLD/COMBAT own space and gameplay policy. No runtime edits.

## Actual source and data
- shared/combat/space-provider.ts 80cc28d7aa7b0c0e2b9d1249cf8f58027cc0bc95 V1_SPACES returns ENTRANCES.map without a map filter; V1_PROVIDER (shared/combat/spawn-provider.ts 22db5ceb758bb090a000fcb5d7e5a29f21523874) supplies all arenas.
- shared/world/spaces.ts e039e5cb0c11c1438ba4ac08979de0de5b1261a3 builds v2 spaces by mapping all v1 spaces, memoized seed|mapId. It retains each base mapId.
- data/world-map.json has eight actual entries: Moontrail flooded_shrine/root_caves/old_mines/moon_glade; Florida mangrove_maze/sunken_galleon/soot_fort/the_sink.
- client/src/render/world2/dungeon-art-live.ts 29bdfae3dedc8bd2348d295cce9d26b94a8c65a3 iterates provider, caches rooms/relief by ID, does not invalidate on world identity change.
- IMPORTANT shared/combat/dungeons.ts f4d270f5d9c05f6cafd27edee47e2e71b521672b L245 tickDungeons and L292 dungeonStations ALSO iterate the unfiltered provider. docs/world/SPACES.md explicitly keeps v1 provider unchanged. Thus the map membership metadata may be descriptive or intentional cross-map gameplay; cannot declare wrong-map drawing a confirmed defect or filter visuals alone.
- Persistent FindsView and in-page map change traced in previous lantern receipt. Actual online seed/map change reloads page.

## Executed isolated policy comparison
Actual V1_SPACES.dungeons method and DungeonArtView.update bodies fetched and executed in V8, using actual entrance/arena metadata, mocked spawn provider returning empty arenas (authored fallback positions), fake rooms, relief, disposal and disabled relief gate. Four 16-update steps. NOT real v1/v2 terrain, combat, Three renderer or UI. Under a hypothetical strict map-membership policy:
| Step | Baseline room IDs | Strict-policy proposal |
|---|---|---|
| Moontrail near mangrove_maze | mangrove_maze | none |
| Moontrail near flooded_shrine | flooded_shrine | flooded_shrine |
| Florida near flooded_shrine | flooded_shrine | none |
| Florida near mangrove_maze | mangrove_maze | mangrove_maze |
Baseline matches hypothetical policy 2/4; candidate 4/4. This is not an actual regression acceptance score; current gameplay does not enforce that policy. No owner approval observed.

Candidate in-memory added worldV|seed|mapId reset disposing every existing relief and room then clearing both maps; additionally skipped d.mapId !== st.mapId. These two concerns must be separated. World identity reset addresses stale geometry risk even if all eight dungeons intentionally appear in each world; map filtering would change visibility relative to combat and must not be applied without WORLD/COMBAT decision. No source patch supplied for application.

## Owner decision / actual acceptance
1. WORLD/COMBAT/LEAD confirm whether mapId is membership or descriptive for v1 and v2 separately; if strict, align provider/gameplay/stations/quest signals/art and preserve saves and legacy progression. If all eight intended, retain all eight.
2. Independently verify world transition cache invalidation with actual supported in-page newGame path, matched generated positions and ground heights, disposed old geometry, current world flags unchanged. Use existing lead-dungeon-art/lantern-art tests, not a new world system.
3. ART-INT-6 existing relief pressure gate remains independent.
Suggestions #363: preserve one source of truth, do not hide active combat geometry, reuse disposal, no changes to shared provider without owner decision. Next real private runner, no repeat of synthetic policy comparison. #1039 loader still blocked. No main, CI, merge, deployment, actual game/build/device tests.
