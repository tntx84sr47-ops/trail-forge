# Golden Scene — contract (WORLD M1b)

This is the Apple-first plan, M1. This file is **only the contract and the data**. The plan's WD-4 gate holds: the native scene is assembled only after WD-4 picks the Metal setup from real device numbers. Until then this repo adds no native gameplay port.

## What it is
- One fixed window of about **500 × 500 m**, cut from the **real** world:
  - world v2 (the default for new games), seed 42, map moontrail;
  - the real world size (2 × 2 km) is not changed.
- The source of truth is `shared/world/golden-scene.ts` (`GOLDEN`, `buildGoldenScene`).
- Export: `npx tsx scripts/golden-export.mts`. It writes two files:
  - `godot/data/golden-v2-s42.json`: contract, window, checkpoints, presets, village with buildings and solid radii, stable, ford, river centre lines, trees, rocks, lake, water level;
  - `godot/data/golden-height-v2-s42.bin`: 251² uint16 heights of the window only, 2 m cells, h = hMin + q·hStep, rows by z then x.
- `tests/world-m1b-golden-scene.test.ts` fails if any of these breaks:
  - the window stops holding the checkpoints;
  - Lakeside stops growing a market, workshop and hall;
  - the stable rule changes;
  - the committed export goes stale.

Window: x −82…418, z −302…198 (centre 168, −52).

## Three checkpoints

| id | where | look | what it shows |
|---|---|---|---|
| camp | (0, 0), the start camp | toward the lake | camp, tent spot, meadow, lake beyond |
| river | lake_outflow ford (249.7, −39.0), 0.9 m water | across the flow | W71 wake and W73 splash spot, river banks |
| market | Lakeside market | toward the stable | market, workshop, hall, houses, stable |

- Lakeside grows by its **own** village sim, 40 game days (`fastForward`):
  - it reaches tier "village": hall + market + workshop + houses + warehouses + field;
  - the buildings follow the same rules as player and NPC buildings.
- The live world gives stables only to Meadow and Ridge. The Golden Scene places Lakeside's stable with the **same** site rule (`stableSite` in shared/world/stables.ts): flat, dry, just outside the building ring, gate facing the village.
- The river checkpoint has open banks. Forest near it is sparse (the export has 87 harvest trees in the window). Adding the decorative forest uses the same rule as `scripts/godot-export.mts`, and is part of the WD-4+ assembly step.

## Presets (day / night / rain)

| preset | timeOfDay | weather |
|---|---|---|
| day | 0.45 | clear |
| night | 0.95 | clear |
| rain | 0.55 | rain |

Native and web set the same two fields, so the captures can be compared.

## Web reference shots
`tests/e2e/world-m1b-golden-checkpoints.spec.ts` takes the shots in the web game (956×440, software GL in the cloud: these are framing references, not performance):
- `docs/shots/world-m1b-golden-camp-day-956x440.png`
- `docs/shots/world-m1b-golden-river-day-956x440.png`
- `docs/shots/world-m1b-golden-market-day-956x440.png`
- `docs/shots/world-m1b-golden-camp-night-956x440.png`
- `docs/shots/world-m1b-golden-river-rain-956x440.png`

**Important.** In the browser, Lakeside reaches the same tier with the same required buildings and the same hearth. The **positions** of the grown buildings differ, because the live game has already ticked the village sim (its random numbers) before the fast-forward. The web shots also show no stable at Lakeside.

So matched native/web captures must **load the export**, not regrow the village.

## Web Golden capture mode (M1c)
`?golden=1&cp=camp|river|market&preset=day|night|rain[&back=m][&turn=1]` opens the Golden Scene in the web game:
- world v2, seed 42;
- Lakeside's finished buildings and its stable are **loaded from the export**, so positions are exact and nothing is regrown;
- the preset is pinned every frame;
- the hero stands `back` metres behind the checkpoint (default 6, negative = in front) and faces its heading. `turn=1` faces the other way.

Like `?bench`, it restores no save, autosaves nothing and does not change the last-played world, so a family world is never touched. Status is in `window.__tfGolden`.

Example, the Lakeside view from beyond the stable at night: `…/game/?golden=1&cp=market&preset=night&back=-26&turn=1`. Shots:
- `docs/shots/world-m1c-golden-market-day-956x440.png`
- `docs/shots/world-m1c-golden-market-night-956x440.png`

Code: `client/src/render/world2/golden-mode.ts`.

## Golden bench (M1d, optional)
The bench can time the three checkpoints too, on the same exported data, with the same camera, timings, frame stats and matched rows as the locked v1 contract. The v1 contract (camp / village / forest) is unchanged and stays the WD-2/3 main run.
- Web: `?bench=1&golden=1[&secs=120&tier=high]`. Lakeside + stable are loaded from the export first; the bench waits for them.
- Godot: `--golden --bench=1 [--expect=…]` loads `data/golden-v2-s42` as a world. `world.gd` reads `meta.origin` and `meta.heightFile`, and draws the rivers as flat water strips. Buildings, including the stable, are placeholder boxes until ART drop-ins.
- The spots are named `golden-camp`, `golden-river`, `golden-market`, from `goldenBenchSpots` (shared/world/golden-scene.ts). They are the same views as the shots: in front of the camp, the bank behind the ford, beyond the stable looking back at Lakeside.
- Tests:
  - `tests/world-m1d-golden-bench.test.ts`;
  - `godot/tests/test_golden_load.gd` (the origin-offset height lookup against the exported grid, 1 cm);
  - e2e `world-m1d-golden-bench`.
- Shots (cloud software GL, not performance):
  - `docs/shots/world-m1d-godot-golden-market-956x440.png`
  - `docs/shots/world-m1d-godot-golden-river-956x440.png`
  - `docs/shots/world-m1d-web-golden-market-bench-956x440.png`

## After WD-4 (not started)
1. Godot: load `golden-v2-s42` with the existing `world.gd` terrain/forest/house loaders, plus water for the river centre lines. Then add the stable.
2. Physics/camera: the existing Jolt heightfield, solid radii and spring-arm camera. Add collision tests at each checkpoint.
3. ART drop-ins: replace the box houses and the market, workshop and stable with ART assets. The positions and solid radii stay.
4. Captures: web and native at the same checkpoint, camera (`shared/world/bench-contract.ts` camera numbers), preset and resolution.
5. Bench: done early as an option (M1d, above).
