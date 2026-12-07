# T-33 region packs vs the v2 spawn tables — what was adopted (T33b, 2026-12-07, WORLD)

The region packs (`data/regions/*.json`, ChatGPT T-33, status `review_candidate`) carry resource weights and day/night
fauna weights per region. v2 already spawns from per-region tables in `shared/world2-spawn.ts`: `RESOURCE_MIX`, tuned
in T-36 W2 and held to ±15 % by `tests/world2-w23.test.ts`, and `LAND_MIX`. Resources and animals are **not saved**:
they are rebuilt from the seed on every load. So a table change reaches existing v2 family worlds on their next load.
That rules out anything that would make a familiar world feel different for no clear gain.

## Resources: kept as they are

| Region | v2 table now (share) | Pack weights |
|---|---|---|
| lake | fiber 53 % · tree 26 % · stone 13 % · scrap 8 % | tree 45 · fiber 35 · stone 20 |
| forest | tree 67 % · fiber 19 % · stone 10 % · scrap 4 % | tree 45 · fiber 35 · stone 20 |
| meadow | fiber 61 % · tree 15 % · stone 12 % · scrap 12 % | fiber 35 · tree 45 · stone 20 |
| ridge | stone 70 % · scrap 19 % · tree 12 % | stone 65 · scrap 25 · tree 10 |
| lighthouse | scrap 39 % · fiber 26 % · tree 21 % · stone 13 % | fiber 45 · tree 35 · scrap 20 |

Lake, forest and meadow have the same pack mix: tree 45, fiber 35, stone 20. Adopting it would thin the forest
(67 → 45 % trees) and fill the meadow with trees (15 → 45 %), against each pack's own identity text ("Ancient
timber…" for the forest, "Wind, wide sky, fields…" for the meadow). The ridge already matches the pack within a few points. **Decision: keep the tuned table.**

## Land fauna (day): the missing Moontrail kinds were added, and herds now follow the table

Pack day lists, compared with `LAND_MIX` (Moontrail land kinds only):

- **forest**: the pack has deer, boar, rabbit; the table had no rabbit. → `rabbit: 1.5` added.
- **ridge**: the pack has elk, deer; the table had no deer. → `deer: 1` added.
- **lake, meadow**: every pack land kind was already in the table.
- **lighthouse**: the pack lists Florida kinds (ibis, heron, pelican, manatee, gopher_tortoise, snook; raccoon,
  opossum, alligator, tarpon at night). Moontrail has none of them. Nothing adopted.

The forest gets only about 5 herds per seed, so the old weighted roll often left a kind out entirely (no rabbits even
after adding them). Herds now use the same per-region **quota** pick that resources use since W2. Every region shows
its table's kinds on seeds 7, 20260412 and 99991 (`tests/world-t33b-fauna.test.ts`). Total animals change a little
(207/200/175 → 190/202/187); positions come from the same cell sequence.

## Not adopted (other owners / later)

- **Night fauna** (wolves and foxes mostly at night): animals do not follow a day/night schedule today. That is a
  fauna-behaviour change (COMBAT / fauna owner), offered as a suggestion only.
- **Market multipliers, building kits, renderer budgets**: advisory by the packs' own words; ITEMS and art own those.
- **Cover / tree / prop palettes, music, weather**: art and audio owners; the packs name them as art semantics.
