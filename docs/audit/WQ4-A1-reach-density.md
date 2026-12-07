# WQ4 A1 — reachability and density of both maps (WORLD, 2026-12-07)

QA WQ4 asks to "verify two-map density, real exploration route" and road/bridge/dock access before any third map.
`tests/world-wq4-reach.test.ts` checks 6 worlds:
- v1 moontrail, seeds 1 and 42;
- v1 florida, seed 7;
- v2 moontrail, seeds 7 and 42;
- v2 florida, seed 7.

For each world, an on-foot flood fill (`navReach` in `shared/world/path.ts`) starts at the camp. It uses the nav grid the walkers use (4 m cells, slope ≤ 1, bridges as decks, deep water blocked), and the ferry joins its two piers. The fill must reach:
- every village centre, stable gate, hitching rail and pier;
- every quest site;
- on v2, every trail-graph node.

The middle of the lake must stay unreachable, which proves the fill really blocks.

Density is measured along the real `findPath` routes from the camp to each village, sampled every 10 m:
- **sights**: distinct targets (stables, rails, piers, quest sites, trail nodes) passed within 60 m;
- **resources in reach**: share of samples with a tree or rock within 25 m;
- **longest empty stretch**: the longest walk with neither a sight nor a village within 60 m.

Regenerate the table with `WQ4_REPORT=1 npx vitest run tests/world-wq4-reach.test.ts`, which writes `docs/audit/WQ4-A1-table.md`.

## Results

| world | targets | walkable area | unreachable | routes camp→villages | sights / km | route with resources in reach | longest empty stretch | per village |
|---|---|---|---|---|---|---|---|---|
| v1 moontrail s1 | 31 | 3.91 km² | none | 0.4 km | 81.9 | 98 % | 0 m (to ) | lakeside 154 m / 10 sights, meadow 60 m / 7 sights, ridge 76 m / 6 sights, forest 89 m / 8 sights |
| v1 moontrail s42 | 31 | 3.91 km² | none | 0.4 km | 76.4 | 100 % | 0 m (to ) | lakeside 155 m / 9 sights, meadow 60 m / 7 sights, ridge 76 m / 6 sights, forest 89 m / 7 sights |
| v1 florida s7 | 29 | 3.91 km² | none | 0.4 km | 82.6 | 93 % | 0 m (to ) | lakeside 150 m / 9 sights, meadow 60 m / 7 sights, ridge 76 m / 7 sights, forest 89 m / 8 sights |
| v2 moontrail s7 | 81 | 3.87 km² | none | 2.1 km | 16.1 | 39 % | 150 m (to meadow) | lakeside 436 m / 11 sights, meadow 421 m / 6 sights, ridge 791 m / 11 sights, forest 405 m / 5 sights |
| v2 moontrail s42 | 81 | 3.87 km² | none | 2.0 km | 17.2 | 43 % | 160 m (to meadow) | lakeside 429 m / 11 sights, meadow 416 m / 6 sights, ridge 790 m / 12 sights, forest 404 m / 6 sights |
| v2 florida s7 | 81 | 3.87 km² | none | 2.1 km | 16.1 | 39 % | 150 m (to meadow) | lakeside 436 m / 11 sights, meadow 421 m / 6 sights, ridge 791 m / 11 sights, forest 405 m / 5 sights |

## Findings

1. **Nothing is unreachable.** In all 6 worlds every village, stable, rail, pier, quest site and trail node can be walked to from the camp. No access fixes were needed. Roads, bridges and the ferry carry the routes.
2. **v1 is compact.** On both v1 maps every village is 60–155 m from the camp, with about 80 sights per km. A whole "journey" there is under half a kilometre, so v1 cannot show a real exploration route. It suits family play near home.
3. **v2 is the real route.** Villages are 400–800 m away along roads, with 16–17 sights per km. The longest empty walk is 150–160 m, on the road to Meadow. Trees or rocks are in reach for about 40 % of the route; the rest is open meadow and road.
4. **v2 florida is the same world as v2 moontrail.** With seed 7 every number in the table is identical. A direct check of the v2 terrain found a height difference of exactly 0.00 m everywhere on a 50 m grid from -800 to 800. The two v1 maps do differ, by up to 3 m. So v2 currently builds one map from `data/world-map.json` whatever the mapId. If the owner expects two different v2 maps, that is a WORLD task to decide. Per QA, there is no third map before acceptance.
5. Workshops (ITEMS production) belong to villages and have no coordinates of their own, so they are covered by the village checks.

## Guards now in CI

- Reachability of every target listed above.
- Lake centre unreachable.
- v2 density: more than 8 sights per km, longest empty stretch ≤ 300 m.

## Suggestions

- A small sight on the Meadow road around its empty 150 m stretch: a waymarker, a spring or a lookout. This is a WORLD follow-up.
- If two v2 maps are wanted, let mapId choose the biome palette and the POI set, not only the name.

## Update after WQ4 A2 (roadside sights, 2026-12-07)

`shared/world/roadside.ts` places 31–33 sights along the v2 roads: a waymarker, plus a spring or a bench. Re-measured the same way:

| world | targets | sights / km | longest empty stretch |
|---|---|---|---|
| v2 moontrail s7 | 112 | 18.5 | 50 m (to Ridge) |
| v2 moontrail s42 | 114 | 20.6 | 30 m (to Meadow) |
| v2 florida s7 | 112 | 18.5 | 50 m (to Ridge) |

The v2 guard is now: longest empty stretch ≤ 120 m (it was 150–160 m before A2).
