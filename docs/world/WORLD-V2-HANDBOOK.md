# World v2 handbook: changing the map safely

This is for anyone, human or agent, who wants to add a place, region or road to the v2 world. WORLD lane (claude3) owns these files.

## The one rule

**Existing family worlds must never change under the players' feet.** Houses, chests and saved positions are stored in absolute coordinates. If the ground height moves, builds float or sink and a saved player can end up underwater.

`tests/world2-audit-b.test.ts` pins golden hashes of `heightAt`, `roadAt` and `riverAt` for five worlds. If it fails, your edit reshaped existing worlds. Don't update the hashes to make it pass.

## Where the world comes from

| File | Read by | What it drives |
|---|---|---|
| `data/terrain-v2.json` → `regions[].elevation`, `centre`, `polygon` | `shared/terrain.ts` (`regionElevation`) | the height of the land everywhere |
| `data/world-map.json` → `regions` (names RU/EN, polygons) | `shared/world/regions.ts`, `map-v2.ts` | region lookup, map colours and labels, spawn tables |
| `world-map.json` → `trailGraph.nodes` / `edges` (`{a, b, surface, gate?}`) | `shared/world/roads.ts` via `model.ts` | roads (the ground is flattened along them), bridges where an edge crosses a river, the trail graph (`path`, `nearestNode`) |
| `world-map.json` → `rivers` (`polyline [x, z, surface]`, `width`) | `shared/world/rivers.ts` | the river channel is carved into the ground; swim, ford and shallow (`water.ts`) |
| `world-map.json` → `villages` (`centre`, `radius`) | `model.ts` plateaus, `villages/seed.ts` | flat, dry village ground; village positions |
| `world-map.json` → `dungeonEntrances` | `model.ts` lifts, `world/spaces.ts`, COMBAT | low ground within `DUNGEON_LIFT_R` (90 m) is raised to stay dry; dungeon spaces (`docs/world/SPACES.md`) |
| `world-map.json` → `poi`, `lanterns` | `quest-sites.ts`, `travel.ts` (discovery radius 45 m), `map-v2.ts` | quest places, fog of war, map icons; a signal POI or surface lantern on low ground gets a dry pad |
| `world-map.json` → `bossArenas`, `safeZones`, `spawnZones` | `world/spawn-provider-v2.ts`, `world2-spawn.ts`, COMBAT | arena circles, no-spawn circles, density areas for *new* spawns |

## How safe is my change?

**Class A: reshapes existing worlds. Don't, unless a new world version is introduced** (`worldV: 3`, with its own fixture, and old worlds staying on 2 for good):
- Any edit to `terrain-v2.json` regions.
- Adding, moving or removing a trail node or edge: roads flatten the ground and bridges appear.
- Adding, moving or widening a river.
- Adding or moving a village, or changing its radius.
- Adding or moving a dungeon entrance.

**Class B: safe if the golden test stays green.** These touch terrain only on low ground:
- A new POI with a `signal` and no `dynamicAnchor`. It gets a dry pad only if its spot is below water + 1.2 m. If the golden test fails, move it to higher ground.
- A new surface lantern (no `space`): same rule.

**Class C: safe, no terrain effect.** Still run the checks below.
- POIs without a signal, or with a `dynamicAnchor`.
- `safeZones`, `spawnZones` (only new spawns change; resources and animals of existing worlds are saved).
- `bossArenas` (talk to COMBAT first: they own arena gameplay).
- `trailScenicBeats`, names and labels.

## Recipes

**Add a POI (class B or C)**
1. Pick a unique `id`, then `kind`, `x`, `z`, `radius`, `region`, `chapter`, `mapId`. For quests, use `signal: "poi:<id>"`.
2. The spot must be on land, within the play square (±990 m; `WORLD2_PLAY_HALF`), and reachable. Check with `findPath(ctx, camp, poi)` from `shared/world/path.ts`.
3. If a quest uses the signal, `tests/world2-w23.test.ts` and `tests/world2-model.test.ts` check that it has a reachable site.
4. The map shows it once someone has walked within 45 m (`POI_DISCOVER_RADIUS`).

**Add a region (class A).** That needs a new world version. Write the proposal in `coord/HANDOFF.md` for Viktor; don't edit the JSON.

**Add a road (class A).** Same as a region. To make an existing road harder to use, use a story `gate` on its edge. The edge already exists, so the ground doesn't change; `path(..., { openGates: false })` skips it.

**Dungeon or arena layout.** Change the interior through spaces and slots (`docs/world/SPACES.md`), never by moving the entrance.

## Checks before a PR

```bash
npx vitest run tests/world2-*.test.ts
```

Must include `world2-audit-b` (golden), `world2-model`, `world2-w4-path`, `world2-w8-spaces` and `world2-w10`.

```bash
node scripts/soak-world.mjs --seconds 600 --seeds 1,2,3
```

The soak must report no violations (`docs/qa/SOAK-WORLD.md`).

```bash
npx playwright test tests/e2e/world2-audit-a.spec.ts --trace off
```

This needs the dev server on :4851 and must produce no console errors.

Finally, open `?world=2` and look at your place: take a 956x440 shot into `docs/shots/`. Never claim a visual result you didn't see.

## Tools

- `findPath` / `trailRoute` (`shared/world/path.ts`): routes, reachability, the map's goal line.
- `waterAt` / `nearestBank` (`shared/world/water.ts`): water class at a point.
- `world2Spaces` (`shared/world/spaces.ts`): dungeon and arena layouts.
- `SpatialGrid` (`shared/spatial.ts`): neighbour queries.
- `interestView` (`shared/world/interest.ts`): what each phone receives.
- `scripts/soak-world.mjs`, `scripts/bandwidth-w9.mts`: soak and bandwidth measurements.
