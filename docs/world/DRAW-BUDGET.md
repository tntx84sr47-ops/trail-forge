# Draw-call budget — WORLD owns it (W23, S-c765836)

**Кратко (RU):** телефонный кадр — не больше **150 вызовов отрисовки** (включая проход теней). WORLD теперь владелец этого бюджета: таблица ниже делит 150 между системами, e2e `tests/e2e/world-w23-draw-budget.spec.ts` меряет каждую точку (кемп, деревня, озеро; мир v1 и v2; Low / Medium / High) и падает, если кадр больше 150 или WORLD вылез за свою долю. Кто превысил свою долю — получает записку в свой inbox. Сейчас максимум 123 из 150; превышают: персонажи (Адам — 19 отдельных мешей), растительность, кемп, фауна на 1.

## Why
LEAD's e2e audit (2026-12-07) found "world2-a2 draw calls > 150" and asked for a real owner of the g-graphics 150-call target. Without one, every lane adds a few calls and the frame creeps up; the draw governor then turns shadows off on the phone (`drawGov.shadowGoverned`), which the owner sees as a worse picture.

## How it is measured
- `tests/e2e/helpers/draw-census.ts` wraps `renderer.renderBufferDirect` (every three.js draw, main and shadow pass) for **one rendered frame** and files each **real** call (the renderer's own counter moved; empty draws such as an InstancedMesh with count 0 do not count) under its system: `<top-level object>/<first named ancestor>`, an unnamed top-level group written `Group[<its first named descendant>]`. The census equals `renderer.info.render.calls` at every spot (checked by the gate).
- The client runs with `?gpu`: the phone render path (full content, shadows on Medium+), not the software-GL cut the automated client uses otherwise. Headless at 956x440 — these are **counts, not timings**.
- Owners: `client/src/render/world2/draw-budget.ts` (pure; pinned by `tests/world-w23-draw-budget.test.ts`).

## Budget (150 per frame, shadow pass included)
| system | calls | lane | what |
|---|---|---|---|
| characters | 30 | LEAD / Grok | hero, Adam, Jacqueline, remote players (`char-*`) |
| fauna | 24 | Grok | villagers, travellers, animals, horses (`rig-batch`, `npc-far`) |
| builds | 22 | Grok (G166) + WORLD hooks | player and village buildings, LOD levels |
| vegetation | 22 | Grok (g-graphics) | trees, impostors, undergrowth, rocks, reeds, grass, resource nodes |
| world | 22 | WORLD | terrain + near patch, water + lilies, rivers, bridges, rails, piers, boats, signposts, rest stops, stables, finds, region props, blob shadows |
| camp | 12 | Grok / Cursor | camp tent, fire, flame, smoke |
| sky | 8 | ChatGPT (gfx) / LEAD | sky dome, clouds, sun |
| story | 4 | LEAD | story lanterns and props |
| combat | 4 | COMBAT | boss stations, arena rings, combat FX |
| other | 2 | — | anything unmatched |

Owners peak at different spots, so the shares add to 150 while the worst real frame is 123.

## Measured 2026-12-08 (after W23's WORLD cuts; **bold** = over its share)
| spot | total | shadow | characters | fauna | builds | vegetation | world | camp | sky | story | combat | other |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1/low/camp | 70 | 0 | 15 | 8 | 0 | 17 | 11 | **13** | 1 | 4 | 0 | 1 |
| v1/low/village | 67 | 0 | 9 | 23 | 19 | 3 | 10 | 1 | 1 | 0 | 0 | 1 |
| v1/low/lake | 26 | 0 | 9 | 1 | 0 | 4 | 7 | 0 | 1 | 0 | 3 | 1 |
| v1/medium/camp | 116 | 10 | **32** | 12 | 6 | **28** | 13 | **13** | 7 | 4 | 0 | 1 |
| v1/medium/village | 70 | 0 | 9 | 17 | 20 | 5 | 10 | 1 | 7 | 0 | 0 | 1 |
| v1/medium/lake | 33 | 0 | 9 | 1 | 0 | 5 | 7 | 0 | 7 | 0 | 3 | 1 |
| v1/high/camp | 116 | 5 | **32** | 17 | 6 | **23** | 13 | **13** | 7 | 4 | 0 | 1 |
| v1/high/village | 80 | 1 | 9 | **25** | 20 | 7 | 10 | 1 | 7 | 0 | 0 | 1 |
| v1/high/lake | 33 | 0 | 9 | 1 | 0 | 5 | 7 | 0 | 7 | 0 | 3 | 1 |
| v2/low/camp | 76 | 0 | 15 | 7 | 0 | 17 | 18 | **13** | 1 | 4 | 0 | 1 |
| v2/low/village | 57 | 0 | 9 | 6 | 20 | 5 | 15 | 0 | 1 | 0 | 0 | 1 |
| v2/low/lake | 30 | 0 | 9 | 1 | 0 | 4 | 14 | 0 | 1 | 0 | 0 | 1 |
| v2/medium/camp | 122 | 9 | **32** | 19 | 0 | **26** | 20 | **13** | 7 | 4 | 0 | 1 |
| v2/medium/village | 67 | 2 | 9 | 8 | 21 | 5 | 16 | 0 | 7 | 0 | 0 | 1 |
| v2/medium/lake | 29 | 2 | 9 | 1 | 0 | 1 | 16 | 0 | 1 | 0 | 0 | 1 |
| v2/high/camp | 124 | 7 | **32** | 20 | 0 | **25** | 22 | **13** | 7 | 4 | 0 | 1 |
| v2/high/village | 70 | 3 | 9 | 7 | 21 | 9 | 16 | 0 | 7 | 0 | 0 | 1 |
| v2/high/lake | 77 | 2 | 15 | 11 | 0 | 11 | 20 | **14** | 1 | 4 | 0 | 1 |
## What W23 cut (WORLD's own systems)
- Ferry + piers (`render/world2/boats-mesh.ts`): hull + floor + thwart baked into one mesh per boat (oars stay separate: they move), and all pier decks and posts baked into one mesh, via the W10 `mergeStaticProp`. A ferry with its two piers: **9 → 4 calls**.
- Village stables (`render/world2/stables-mesh.ts`): all stables share one merged mesh: **2 → 1**.
- WORLD peak: **26 → 22** (v2 lake: 26 → 20). Before W23 the gate fails on main (`WORLD 26 > 22`), after it passes. Shots: `docs/shots/world-w23-piers-{before,after}-956x440.png` (same view; the ferry and piers look the same).

## S-55978ea (2026-12-08): the frame grew back — roadside sights baked world-wide
- After W23 the v2 camp crept back to **WORLD 25 / 22** (gate red on main): every roadside sight within 140 m was its own call and each spring's water another, and more of them load as you travel (camp after visiting the village and the lake: 3 water pools + 4 sight bakes = 7 calls).
- `render/world2/roadside-mesh.ts` now bakes **every sight of the world** into one mesh (posts, boards, benches, stone rings; ~12.6k vertices) plus one glossy water mesh: **7 → 2** wherever you stand; the e2e `world-wq4-a2-roadside` pins `calls === 2`.
- Measured after: v2 WORLD camp 17 / 19 / 20, village 17 / 18 / 18, lake 17 / 18 / 21 (low / medium / high); gate green. Water colour unchanged (same pixel 48,109,130 in the A2 shot).

## Over their share now (sent to the owners, not changed here)
- **characters 32 / 30** (camp, Medium+): `char-adam` alone draws **19 separate meshes** plus 4 rig-batch calls — Adam is not in the rig batch the hero and Jacqueline use. Folding him in would save ~17 (LEAD / Grok).
- **vegetation up to 28 / 22** (camp, Medium): trees 10 incl. shadow, rocks 6, undergrowth 5, resource-node trees 3–4 (Grok g-graphics).
- **camp 13–14 / 12**: tent in 6 parts + 4 smoke puffs, each its own call; one bake for the tent and one points/instanced mesh for smoke would make it ~4 (Grok / Cursor).
- **fauna 25 / 24** (v1 village, High): `Group[npc-far]` 17 unbatched parts (box / sphere props) next to the batched rigs (Grok).

## Rules from now on
1. A change that adds draw calls in a system says so in its PR and stays inside that system's share, or trades with another owner in this file.
2. WORLD runs `tests/e2e/world-w23-draw-budget.spec.ts` after each WORLD render stage; others are welcome to run it — it prints each owner's calls per spot.
3. Budget changes: edit `client/src/render/world2/draw-budget.ts` + this table together (the root test checks the shares add up to 150).
