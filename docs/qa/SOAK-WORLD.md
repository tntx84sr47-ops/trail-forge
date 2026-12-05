# SOAK-WORLD — world v2 soak and determinism gates (T-36 W10)

Script: `node scripts/soak-world.mjs [--seconds 7200] [--seeds 7,20260412,99991,1,4242] [--json out.json]`.
Core: `scripts/soak-world-core.ts`.

What it does: a v2 world with 3 players (host adult, second adult, child) on the real fixed step (`game.step()`,
20 Hz). Each player walks random trail routes from the map graph (`world2.path`, story gates open), with an off-trail
detour on about one route in three. The stick input is projected on the player's yaw, as the client does. Routes come
from the soak's own RNG; the game RNG is never touched.

Invariants checked every 5 steps; entities every 150 steps:
- no NaN position
- no player outside the play wall (±990 m)
- no player below the ground
- no player in deep lake water without swimming
- no resource or animal outside the play wall or with a NaN position
- no NaN hp

Metrics, not failures:
- metres walked
- routes finished
- stuck episodes (no progress for 30 s → new route)
- seconds spent below the lake level outside the lake (river crossings, see W5)

## Results (2026-12-04, 2 simulated hours per seed)

5 seeds ran in parallel on a 4-core container (cloud VM), one process each.

| seed | wall time | tick p50 | tick p95 | tick max | walked per player | routes | stuck | in river water | violations |
|---|---|---|---|---|---|---|---|---|---|
| 7 | 1385 s | 7.70 ms | 18.7 ms | 298 ms | 27.3 km | 85 | 0 | 25 s | none |
| 20260412 | 1408 s | 7.87 ms | 19.0 ms | 379 ms | 27.3 km | 84 | 0 | 5 s | none |
| 99991 | 1321 s | 7.28 ms | 18.1 ms | 277 ms | 27.3 km | 88 | 0 | 8 s | none |
| 1 | 1348 s | 7.43 ms | 18.4 ms | 408 ms | 27.3 km | 91 | 0 | 9 s | none |
| 4242 | 1401 s | 7.85 ms | 18.8 ms | 355 ms | 27.3 km | 79 | 0 | 5 s | none |

How to read the numbers:
- Tick times are for a whole 3-player step, on a CPU shared by 5 processes. One process alone: p50 5.3 ms, p95 8.0 ms
  (10 simulated minutes, seed 7).
- `max` is a single spike: the lazy first-use builds (dungeon spaces ~70 ms) or GC. It is not a hitch that repeats.
- The budget is 50 ms per step at 20 Hz.

## Bugs found and fixed (each has a regression test in `tests/world2-w10.test.ts`)

1. **Step cost.** Every step re-grounded every resource node (`n.y = heightAt(...)`), and the v2 `heightAt` is costly.
   That was about 2,260 v2 height samples per 3-player step, 75 % of the step. v2 nodes never move, so now each node
   object is grounded once (`shared/world/step-v2.ts`; v1 unchanged). Effect: p50 24.1 → 5.3 ms, p95 29.2 → 8.0 ms.
2. **Out of reach.** v2 spawned about 170 resource nodes and 17–45 animals per world beyond the play wall (spawn
   half 1088 m vs the 990 m player wall). `okGround` now uses the play wall; inner positions and the RNG sequence of
   the cells are unchanged.
3. **Animals leave the world.** The animal wander (yaw random walk) has no bound: in 10 simulated minutes about 2,100
   samples were outside the wall. v2 animals now turn back at 980 m (v1 untouched).

## Not covered (stated honestly)

- **Not real phones.** Server-side step cost only, Node 22 on a cloud VM. The client frame cost is measured in
  docs/bench (A2).
- **No combat.** Mobs and bosses spawn by the COMBAT rules, but the soak players don't fight.
- **Water not checked yet.** In-river swimming and fords had no invariant before W5; the metric above shows how long
  the walkers stood in river water.
- **v1 not soaked.** v1 worlds are unchanged by these fixes.

## CI parity

`scripts/ci-like.sh` hides `client/node_modules` and runs the root `tsc` + `vitest`, as the Tests workflow does
(root dependencies only). The folder is put back even on failure. It catches root tests that import a client file
pulling in `three`.

## WE10b earthworks soak (WORLD level, before the hooks)

`node scripts/soak-earthworks.mjs` (core: `scripts/soak-earthworks-core.ts`; short run in `tests/world2-we10b-soak.test.ts`). The game does not read deltas yet, so this soak runs the WE10b pieces directly.
- **Setup:**
  - live ground from `createLiveTerrain`;
  - 3 walkers following `findPath` routes at 4 m/s;
  - every 20 s a random garden (8×6), terrace (20×8) or yard (24×16), raised or lowered (−1.5 … +3 m), 12–40 m from a walker, with up to 5 placement tries;
  - each project is checked with `footprintProtection`, where the walkers are protected circles;
  - each project is baked and applied, then all walkers replan.
- **Invariants checked after every commit:**
  - heights at every walker are exactly unchanged;
  - ground outside the changed tiles is exactly unchanged (80 probes);
  - heights inside the changed tiles equal the reference `withTerrainDelta` reader;
  - nav answers around the changed tiles equal a brand-new grid;
  - every replanned route stands on passable cells;
  - the delta survives a save round-trip through `sanitizeDelta` unchanged;
  - the same seed gives the same final delta hash (the test runs each seed twice).

Run of 2026-12-05: 5 seeds × 2 simulated hours, about 10 s per seed; raw output in `soak-earthworks.json`.

| seed | commits | tiles (save size) | cut / fill m³ | apply p95 ms | replan p50 / p95 ms | refused: road of all | refused: tile budget | violations |
|---|---|---|---|---|---|---|---|---|
| 7 | 259 | 484 (370 KB) | 19974 / 63309 | 0.58 | 1.8 / 7.72 | 721 of 854 | 0 | 0 |
| 20260412 | 244 | 485 (371 KB) | 18832 / 49803 | 0.56 | 1.74 / 9.73 | 729 of 923 | 0 | 0 |
| 99991 | 222 | 512 (391 KB) | 18696 / 58328 | 0.54 | 1.82 / 17.14 | 774 of 900 | 45 | 0 |
| 1 | 196 | 466 (356 KB) | 15655 / 47866 | 0.5 | 2.14 / 15.74 | 862 of 1151 | 0 | 0 |
| 4242 | 242 | 512 (391 KB) | 25291 / 45493 | 0.56 | 1.77 / 8.29 | 756 of 942 | 9 | 0 |

What the soak found and fixed:
- **`apply` cost grew with the world.** Every commit decoded all tiles again: p95 6.8–9.4 ms at 400–512 tiles, which would be about 20 ms on a phone. `createLiveTerrain` now reuses the decoded tile when its base64 is unchanged, so p95 is about 0.55 ms whatever the size. Hashes and results were identical before and after; the reference-reader check pins it.
- **The commit flow must refuse a project that would take the delta past `DELTA_MAX_TILES` (512).** Otherwise `sanitizeDelta` would refuse the whole delta on the next load. The soak applies that rule (`tile_budget`), and two seeds reach it after about 220–240 projects.
- **About 80 % of the refusals are roads.** Walkers keep to trails, and roads are protected. That is the intended rule, so families build beside the trails, not on them.

## Terrain hash memo (2026-12-05): game tick −69 %, same numbers

A CPU profile of the v2 `heightAt` showed that 78 % of its time goes into `hash()`, which is one `Math.sin` per noise lattice corner: 5 fbm × 5 octaves × 4 corners per height. `shared/terrain.ts` now memoises `hash` in a 65,536-slot direct-mapped table keyed by the exact argument, so a hit returns the very value the formula gives.
- Exactness is pinned by:
  - the golden height hashes (`tests/world2-audit-b.test.ts`);
  - the combat determinism audit;
  - `tests/terrain-hash-memo.test.ts`: 40k arguments, slot collisions, −0, NaN and non-integers, compared with `Object.is`.

| measure (desktop node / SwiftShader page) | before | after |
|---|---|---|
| one game tick, v2, 375 animals + 1493 nodes | 4.46 ms | 1.38 ms |
| `heightAt`, scattered probes | 8.2 µs | 2.0 µs |
| animal grounding per tick (375 × heightAt) | 3.1 ms | 0.7 ms |
| world soak tick p50 / p95 / max (seeds 7, 4242, 600 s) | 4.4 / 4.9 / 101 ms | 1.5 / 1.9 / 43 ms |
| page boot to first frame (prod build, 5 runs, median) | 3.11 s | 3.21 s (noise) |
| first terrain grid at load | 212 ms | 175 ms |

- **Distant-animal grounding gate:** the owner queue proposed one, pending Lead approval. It is no longer needed. Animal grounding now costs about 0.7 ms per tick with exactly the same game state, so no gameplay change is proposed.
- The memo uses 1 MB per JS context (page, terrain worker, server process).
