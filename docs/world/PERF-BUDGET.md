# W10 — draw-call budget by scene (956x440 touch, lite tier)

QUEUE-WORLD-3 (LEAD 2026-12-07), WORLD lane. Budget: `data/perf-budget.json` → `lite`: **drawCalls 150**, triangles 200k, minFps 30.

## How it is measured

- Spec: `tests/e2e/world-w10-draw-budget.spec.ts` (writes `docs/world/perf-budget-scenes.json`, this table is made from it).
- Phone viewport 956x440, touch (`deviceTier() === 'lite'`), `?gpu=1` (SwiftShader WebGL), v1 and v2 worlds, quality Low and High.
- Scenes: **camp** (start view at the trees), **village** (`goVillage`), **road** (halfway camp → nearest village, looking on), **lake** (shore, looking over the water), **evening** (camp at dusk, looking back over the fire, R5 view), **night** (same view at night).
- Count = one plain `renderer.render(scene)` (`__tf.sceneInfo()`, main pass + shadow pass) — the same number the ?fps=1 meter, the draw governor and g-graphics read. Each object is tagged by category through a temporary `onBeforeRender` to show *what* costs the calls; own hooks are restored afterwards.
- The governor gets up to 6 s per scene, as on a phone. Draw calls and triangles are exact in SwiftShader; **fps is not judged** (SwiftShader is not a phone).
- The spec presses "Skip all" on the prologue dialog before each scene, but the next story beat reopens it, so the dialog is still on most shots (its panel is UI, not part of the scene draw count).

## Before → after (draw calls)

Before = `main` at 2341a2c with the same spec. After = this stage.

| world · quality | camp | village | road | lake | evening | night |
|---|---|---|---|---|---|---|
| v1 · low | 196 → **73** | 75 → **59** | 178 → **92** | 53 → **32** | 247 → **132** | 247 → **140** |
| v1 · high | 210 → **84** | 141 → **81** | 60 → **49** | 76 → **42** | 147 → **148** | 276 → **138** |
| v2 · low | 243 → **71** | 113 → **42** | 140 → **38** | 105 → **42** | 200 → **93** | 234 → **107** |
| v2 · high | 252 → **111** | 134 → **53** | 144 → **88** | 95 → **51** | 191 → **124** | 284 → **101** |

All 24 scene × quality × world cells are ≤ 150 (were 13 over). The tightest is v1 High evening (148): the deer / horses near the fire had not all been batched yet when it was measured (a rig is batched within ~0.25–0.75 s of appearing; `animals 33`). The spec fails if any cell goes over 150 (`W10_ENFORCE=0` to only record).

## Where the calls go now (top categories)

| world · quality · scene | draws | tris | top parts (after) |
|---|---|---|---|
| v1 · low · camp | 73 | 283k | Mesh 16, heroes 15, camp-props 13, cover 10, trees 5, buildings 5 |
| v1 · low · village | 59 | 179k | Mesh 26, cover 10, heroes 9, trees 5, water 4, creatures 4 |
| v1 · low · road | 92 | 241k | Mesh 30, cover 10, heroes 9, glb-building 6, buildings 6, trees 5 |
| v1 · low · lake | 32 | 238k | Mesh 10, cover 10, heroes 9, creatures 6, trees 5, animals 4 |
| v1 · low · evening | 132 | 338k | Mesh 26, villagers 23, camp-props 18, heroes 15, buildings 10, cover 10 |
| v1 · low · night | 140 | 343k | Mesh 31, villagers 23, camp-props 18, heroes 16, buildings 10, cover 10 |
| v1 · high · camp | 84 | 777k | Mesh 16, heroes 15, camp-props 12, cover 11, trees 6, buildings 5 |
| v1 · high · village | 81 | 338k | Mesh 41, cover 11, heroes 9, trees 6, water 4, creatures 4 |
| v1 · high · road | 49 | 521k | Mesh 12, cover 11, heroes 9, trees 6, creatures 4, water 2 |
| v1 · high · lake | 42 | 212k | cover 11, Mesh 10, heroes 9, creatures 6, animals 6, trees 4 |
| v1 · high · evening | 148 | 795k | animals 33, heroes 31, Mesh 23, camp-props 17, cover 11, trees 6 |
| v1 · high · night | 138 | 779k | Mesh 28, camp-props 18, heroes 16, villagers 13, cover 11, buildings 10 |
| v2 · low · camp | 71 | 317k | Mesh 16, heroes 15, camp-props 15, cover 10, trees 5, roadside 4 |
| v2 · low · village | 42 | 269k | Mesh 14, cover 10, heroes 9, trees 5, creatures 4, glb-building 3 |
| v2 · low · road | 38 | 261k | Mesh 15, cover 10, heroes 9, trees 5, creatures 4, terrain 3 |
| v2 · low · lake | 42 | 265k | Mesh 15, cover 10, heroes 9, animals 6, trees 5, water 4 |
| v2 · low · evening | 93 | 339k | Mesh 20, camp-props 18, heroes 15, villagers 12, cover 10, trees 5 |
| v2 · low · night | 107 | 344k | Mesh 24, camp-props 18, heroes 16, villagers 12, cover 10, signposts 6 |
| v2 · high · camp | 111 | 798k | Mesh 33, camp-props 17, heroes 15, cover 11, trees 6, animals 6 |
| v2 · high · village | 53 | 260k | Mesh 18, cover 11, heroes 9, glb-building 6, sky 4, creatures 4 |
| v2 · high · road | 88 | 496k | heroes 30, Mesh 18, cover 11, trees 6, travellers 5, sky 4 |
| v2 · high · lake | 51 | 285k | Mesh 15, cover 11, heroes 9, animals 6, trees 4, sky 4 |
| v2 · high · evening | 124 | 855k | heroes 31, Mesh 25, camp-props 17, cover 11, trees 6, sky 5 |
| v2 · high · night | 101 | 836k | Mesh 22, camp-props 18, heroes 16, cover 11, trees 6, animals 5 |

`Mesh` = unnamed single meshes (resource nodes, small props, markers); `cover` = grass / undergrowth chunks; `camp-props` = tent, fire, crates.

## What was wrong

The scene itself was fine; **characters were the budget**. Every rig (hero, Adam, Jacqueline, each villager, each horse, deer, traveller) is built from 20–60 separate part meshes so the poser can swing a forearm or a hoof. Each part was its own draw call **and** its own shadow call: one villager ≈ 30–40 calls, the camp with heroes + horses + a pair of deer was 180–250 calls before a single tree was drawn.

## Levers used (all in WORLD files)

1. **Rig batching** — `client/src/render/world2/rig-batch.ts`. One `THREE.SkinnedMesh` per material class per rig, where the *bones are the original part meshes* (rigid weight 1, bind = identity). The poser, walk cycles, carry poses and IK keep moving the same part objects as before; the GPU skins the merged mesh from their world matrices. Originals move to layer 30 (no camera or raycaster sees them; picking/collision code that reads them still works). Hidden / detached parts get a zero bone matrix; a part's material colour change repaints its vertex colours; a material or geometry swap drops that part back to its own draw call (fallback, no visual change). Untouched: transparent, emissive, alphaTest, custom-shader and physical materials (hair cards, glowing lanterns, glass). A rig = 1–3 calls.
   - Villagers: at build (`npc-look.ts`). Horses: at `paintHorse` (`horse-coat.ts`). Travellers + pack horses: after dressing (`travellers-mesh.ts`). Heroes / remote players (`char-*`) and fauna: two hook lines in `main.ts` (`keepRigBatched`, retry 250 ms, stale check 750 ms — a re-dressed hero is rebatched).
   - Opt-out: `userData.noRigBatch = true` on a part (COMBAT / others can use this for parts they swap often).
2. **Static prop merge** — `static-merge.ts`: a roadside sight (waymarker + bench / spring / shrine) is baked into one vertex-coloured mesh per (roughness, metalness) class. Textured / transparent / glowing parts stay as they are.
3. **Roadside distance cull** — roadside sights further than 140 m (15 % hysteresis) are not drawn (they are under 4 px there on a phone).
4. **Hitching rails** — all rails one mesh (`horse-rope.ts`).
5. **Building LOD** — mid LOD walls + roof one mesh (`build-lod.ts`); impostor cross quads one geometry (`build-impostor-atlas.ts`).

A/B in the same frame (v2 Low, camp): **181 → 67** draw calls — `docs/shots/world-w10-camp-before-after-956x440.png`.

## Decision on the number

**150 holds for Low and High on a phone; no change to `data/perf-budget.json`.** After batching the worst scene is the evening / night camp on High (fire light + shadows on), still under 150.

## Still over budget: triangles (not changed in this stage)

The lite triangle limit (200k) is exceeded in most scenes: Low 180–345k, High 210–860k (see table). The calls are under control; the triangle count is mostly trees + cover + terrain on High. Recommendation to LEAD: either set `lite.triangles` per quality (Low 300k / High 600k) or cut tree LOD distance on lite High — a separate stage, it needs a look on the real phone first.

## Remaining offenders (not WORLD files — asked LEAD to route, `coord/inbox-claude.md`)

| What | Calls | File / owner | Idea |
|---|---|---|---|
| Camp tent / starter shelter | 8–9 | `client/src/render/starter-shelter.ts` | `mergeStaticProp(shelter)` once built — one line |
| Signposts | 2–4 each | signpost mesh | same merge |
| Resource nodes (rocks, bushes) | ~14 single meshes | `client/src/world/resources.ts` | `InstancedMesh` per kind |
| Jacqueline / Adam hair cards | 2–4 | character look | alphaTest stays separate; atlas the cards into one mesh |
| Birds | 3 classes | fauna | one material class |

# W11 — first-hour walk baseline

Spec: `tests/e2e/world-w11-first-hour.spec.ts` → `docs/world/first-hour-walk.json`. Phone viewport 956x440 touch, Low (what a phone starts on), clear midday.

The walk: camp → nearest village → the first story site the HUD points at, steering with the real `look` + `move` commands (the same stick a thumb drives), sprinting when far, along the v2 trail route (`trailRoute`, like the map's route line), with a sidestep when stuck. Under webdriver the page loop only draws, so the sim walks by ticks (1 game second per step) and the frames in between are drawn for real at that spot. Every step records draw calls / triangles of the drawn frame (`__tf.stats`, what ?fps=1 shows) and every requestAnimationFrame gap over 100 ms. Limit: 3 minutes of real time.

| world | route (map moontrail) | arrived (real s) | samples | draws p50 / p95 / max | tris p50 / p95 / max | page errors |
|---|---|---|---|---|---|---|
| v1 | camp → meadow → story lantern | 5, 14 | 21 | 99 / 128 / 148 | 139k / 159k / 174k | 0 |
| v2 | camp → meadow → story lantern (trail route) | 54, 119 | 222 | 59 / 115 / **155** | 156k / 191k / 212k | 0 |

On Low the walk stays inside the triangle budget too (only the v2 peak touches 212k). One v2 sample went to 155 calls: near the lantern site (x −47, z −16) with the village behind, before newly visible rigs were batched; p95 115 is the number the spec holds. Fps p50 4–5 and long frames (> 100 ms: nearly every frame) are SwiftShader, recorded only as the trend baseline — the real phone number has to come from ?fps=1 on the iPhone.

Arrival shots: `docs/shots/world-w11-v{1,2}-leg{1,2}-956x440.png`. Asserts: no page errors, both legs reached, draws p95 ≤ 150. Fps and long frames are kept for the trend only (SwiftShader ≈ 4 fps), never judged.
