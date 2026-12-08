# W21 — no village under the lake (S-0bb4166)

**Problem.** In v1 worlds the Lakeside village is seeded at a fixed offset from the lake (lake.x−75, lake.z+8). On some
seeds (LEAD example: seed 7) the terrain there dips under the drawn water plane, so Lakeside's houses stood in the lake.

**Fix (shared/villages/seed.ts `dryVillageCentre`).** Applies only to **newly created v1 worlds** (`seedVillages(…, water)`).
- Trigger: a real seed-building spot (the ring 0 / 4 / 6.4 / 8.8 / 11 m round the centre) lies inside the water disc
  (radius `lakeRadius`) **and** below the water level.
- Destination: every ring point at least 0.4 m above the water level (anywhere, inside the disc or not).
- Search: bearings ±90° from the lake→village direction in 6° steps, distance outward in 2 m steps up to 100 m extra;
  the smallest displacement wins. Deterministic (no rng draws), so the rest of the seed is untouched.
- Result over seeds 1–200 on both maps (400 worlds): 52 move (max 110 m, final 75–135 m from the lake), 0 stay wet,
  dry villages do not move; seed 42 (solo client) unchanged.

**Saves.** Villages are stored in saves (v2+), so existing family worlds keep their villages exactly; the test
`tests/world-w21-lakeside-dry.test.ts` round-trips a save to prove it.

**Sim fix found on the way (shared/villages/sim.ts `tickNpcNear`).** A walking NPC now never steps past its target:
`stride = min(spd·dt, dist)`. Fast-forward / catch-up tick 1 s at a time (1.35 m per step) while a builder must be within
0.3 m of the wall spot; it overshot back and forth for ever and the village never grew. On main 3 of 4 villages froze in
a 20-day fast-forward for seed 7; with the clamp all 4 develop (h5-village-development green).

**Side effect in ITEMS' IQ4a test.** With Lakeside now developing, the caravan can buy a little wood from `npc:lakeside`
through a stale-quote cross; the conservation check in `tests/items-iq4a-catalog.test.ts` now counts those
caravan←village fills (WORLD W21 comment). ITEMS may prefer forbidding the cross in the orderbook — inbox note sent.

Map: `docs/shots/world-w21-seed7-lakeside-map.png` (top view, x right / z down; red ring = old wet Lakeside, green = new).
