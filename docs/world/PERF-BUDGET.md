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

Before = `main` at 2341a2c with the same spec. After = this stage merged with `main` at 10a8631 (incl. T-33). The one cell that rose, v1 High road 60 → 106, is new T-33 content in that view (finds, region props) plus the camp in sight behind; it is not a batching regression.

| world · quality | camp | village | road | lake | evening | night |
|---|---|---|---|---|---|---|
| v1 · low | 196 → **74** | 75 → **59** | 178 → **90** | 53 → **31** | 247 → **120** | 247 → **130** |
| v1 · high | 210 → **87** | 141 → **81** | 60 → **106** | 76 → **42** | 147 → **108** | 276 → **138** |
| v2 · low | 243 → **73** | 113 → **46** | 140 → **42** | 105 → **46** | 200 → **78** | 234 → **112** |
| v2 · high | 252 → **148** | 134 → **62** | 144 → **93** | 95 → **58** | 191 → **127** | 284 → **100** |

All 24 scene × quality × world cells are ≤ 150 (were 13 over). Measured on the tree merged with main after T-33 (region trees, finds, region props). **The tightest is v2 High camp: 148** — it was 111 before T-33 landed; the camp view now also draws finds stakes / ribbons, region props, more signposts (10) and roadside sights, and 1.14M triangles. Next WORLD content near the camp must bring its own merge / instancing, or this cell goes red. Run-to-run spread is about ±10 calls (rig batching finishes 0.25–0.75 s after a rig appears; travellers and animals move). The spec fails if any cell goes over 150 (`W10_ENFORCE=0` to only record).

## Where the calls go now (top categories)

| world · quality · scene | draws | tris | top parts (after) |
|---|---|---|---|
| v1 · low · camp | 74 | 283k | Mesh 16, heroes 15, camp-props 14, cover 10, trees 5, buildings 5 |
| v1 · low · village | 59 | 182k | Mesh 25, cover 10, heroes 9, trees 5, water 4, creatures 4 |
| v1 · low · road | 90 | 242k | Mesh 29, cover 10, heroes 9, glb-building 6, buildings 6, trees 5 |
| v1 · low · lake | 31 | 238k | Mesh 10, cover 10, heroes 9, creatures 6, trees 5, animals 4 |
| v1 · low · evening | 120 | 327k | Mesh 27, camp-props 18, heroes 15, villagers 13, cover 10, buildings 9 |
| v1 · low · night | 130 | 338k | Mesh 31, camp-props 18, heroes 16, villagers 13, buildings 10, cover 10 |
| v1 · high · camp | 87 | 789k | Mesh 17, heroes 15, camp-props 13, cover 11, trees 6, buildings 5 |
| v1 · high · village | 81 | 338k | Mesh 41, cover 11, heroes 9, trees 6, water 4, creatures 4 |
| v1 · high · road | 106 | 796k | Mesh 18, camp-props 17, heroes 15, cover 11, trees 6, animals 6 |
| v1 · high · lake | 42 | 213k | cover 11, Mesh 10, heroes 9, creatures 6, animals 6, trees 4 |
| v1 · high · evening | 108 | 764k | heroes 31, Mesh 19, camp-props 17, cover 11, trees 6, buildings 5 |
| v1 · high · night | 138 | 777k | Mesh 27, camp-props 18, heroes 16, villagers 13, cover 11, buildings 10 |
| v2 · low · camp | 73 | 454k | Mesh 16, heroes 15, camp-props 15, cover 10, trees 5, roadside 4 |
| v2 · low · village | 46 | 377k | Mesh 14, cover 10, heroes 9, trees 5, creatures 4, glb-building 3 |
| v2 · low · road | 42 | 246k | Mesh 15, cover 10, heroes 9, trees 5, creatures 4, terrain 3 |
| v2 · low · lake | 46 | 324k | Mesh 15, cover 10, heroes 9, animals 6, trees 5, water 5 |
| v2 · low · evening | 78 | 325k | Mesh 18, camp-props 17, heroes 15, cover 10, trees 5, creatures 4 |
| v2 · low · night | 112 | 628k | Mesh 25, camp-props 18, heroes 16, villagers 12, cover 10, signposts 6 |
| v2 · high · camp | 148 | 1141k | Mesh 38, camp-props 18, heroes 15, cover 11, signposts 10, roadside 7 |
| v2 · high · village | 62 | 305k | Mesh 14, cover 11, heroes 9, trees 6, sky 6, creatures 4 |
| v2 · high · road | 93 | 470k | heroes 30, Mesh 18, cover 11, trees 6, travellers 5, sky 4 |
| v2 · high · lake | 58 | 333k | Mesh 15, cover 11, heroes 9, animals 6, trees 5, water 5 |
| v2 · high · evening | 127 | 796k | heroes 31, Mesh 25, camp-props 17, cover 11, trees 6, sky 5 |
| v2 · high · night | 100 | 702k | Mesh 19, camp-props 18, heroes 16, cover 11, trees 6, animals 6 |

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

**150 holds for Low and High on a phone; no change to `data/perf-budget.json`.** After batching the worst scene is the camp on High (v2, 148 after T-33), still under 150 — but with no margin left, see above.

## Still over budget: triangles (not changed in this stage)

The lite triangle limit (200k) is exceeded in most scenes: Low 180–345k, High 210k–1.14M (see table). The calls are under control; the triangle count is mostly trees + cover + terrain on High. Recommendation to LEAD: either set `lite.triangles` per quality (Low 300k / High 600k) or cut tree LOD distance on lite High — a separate stage, it needs a look on the real phone first.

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

| world | run | arrived (real s) | samples | draws p50 / p95 / max | tris p50 / p95 / max | page errors |
|---|---|---|---|---|---|---|
| v1 | this stage, before T-33 merge | 5, 14 | 21 | 99 / 128 / 148 | 139k / 159k / 174k | 0 |
| v1 | **merged with main (T-33)** | 5, 14 | 21 | 97 / 117 / 150 | 139k / 161k / 178k | 0 |
| v2 | this stage, before T-33 merge | 54, 119 | 222 | 59 / 115 / 155 | 156k / 191k / 212k | 0 |
| v2 | **merged with main (T-33)** | 60, 136 | 225 | 61 / 112 / 130 | **358k / 557k / 893k** | 0 |

Route (map moontrail): camp → meadow village → story lantern (v2 along the trail route). Draw calls hold (p95 ≤ 128 in every run; single samples touch 150–155 for a moment, before rigs that just came into view are batched). **Triangles on v2 Low more than doubled with T-33's region trees** (p50 156k → 358k, peak 893k): on Low the walk is now far over the 200k lite triangle budget — flagged to LEAD and the T-33 author. Fps p50 3–5 and long frames (> 100 ms: nearly every frame) are SwiftShader, recorded only as the trend baseline — the real phone number has to come from ?fps=1 on the iPhone.

Arrival shots: `docs/shots/world-w11-v{1,2}-leg{1,2}-956x440.png`. Asserts: no page errors, both legs reached, draws p95 ≤ 150. Fps and long frames are kept for the trend only (SwiftShader ≈ 4 fps), never judged.

# W12 — Low triangles after T-33 (QUEUE-WORLD-4, WORLD claude3, 2026-12-07)

Target (LEAD): the W11 walk on Low ≤ 200k triangles at p50 and ≤ 250k at peak; `world-w10-draw-budget` stays green; same silhouettes at distance, no pop-in inside 25 m. The lite budget stays 200k.

What the heavy frames were made of (instrumented W11 walk, v2 Low, the leg village → story lantern near x −190…−100): region trees 105–120k of 220–235k, terrain 30k, rigs ~40k, the rest small (cover ≤ 10k, finds / props ≤ 2k). So the fix is the region trees on Low; cover and terrain were not the problem.

Three changes, all in `client/src/render/world2/` (`sector-cull.ts`, `region-forest.ts`), all only where there are no tree impostors (Low or battery saver, per `render/quality.ts` `treeNear`):

1. **Culler bug (#510).** A mesh whose visible set became empty right after the impostor LOD rewrote it was never repacked and drew every tree (~0.82 M spikes). Fixed for every quality.
2. **Draw distance (#510).** v2 region trees stop at 260 m (`LOW_TREES_M`).
3. **Distance thinning (this stage).** Cells whose nearest edge is farther than 40 m draw every second tree, and farther than 100 m every third (`LOW_THIN_M`, sector-cull `THIN3_MUL` 2.5). Every-n-th, not the first half, so a grove keeps its outline. Cells nearer than 40 m are untouched (no pop-in inside 25 m).

| world | run (W11, Low) | arrived (real s) | samples | draws p50 / p95 / max | tris p50 / p95 / max |
|---|---|---|---|---|---|
| v2 | main after T-33 (before) | 60, 136 | 225 | 61 / 112 / 130 | 358k / 557k / 893k |
| v2 | + culler fix only (no cap) | — | — | — | 331k / 517k / 567k |
| v2 | + 260 m cap (#510) | 62, 130 | 230 | 63 / 113 / 157 | 156k / 258k / 269k |
| v2 | + thinning 60 m / 150 m | — | 213–230 | 62 / 108–114 / 135–148 | 129k / 238–241k / 247–251k |
| v2 | **+ thinning 40 m / 100 m (this stage, baseline JSON refreshed)** | 58, 119 | 228 | 63 / 111 / 155 | **127k / 226k / 242k** |
| v1 | this stage (unchanged: v1 has no region trees) | 5, 14 | 21 | 98 / 106 / 156 | 139k / 167k / 171k |

Spread over runs: v2 peak 240–244k with the final settings (three runs). Draw-call max 155–162 on single samples is the known rig-batching moment (see W11 notes above), p95 stays ≤ 121.

Not changed: Medium / High / Ultra (impostors already take far trees there); the camp tent / resources leftovers (draw calls, not triangles — W10 is green at ≤ 150 everywhere). Look on Low: far groves are thinner, near ones as before — `docs/shots/world-t33c-forest-956x440.png` (Low, SwiftShader) still reads as a pine forest. Regression spec: `tests/e2e/world-t33c-tree-cull.spec.ts` (12 headings on the meadow road, trees < 200k each).

# W14 — the first-hour walk on High and at night (QUEUE-WORLD-4, WORLD claude3, 2026-12-07)

Spec: `tests/e2e/world-w14-walks.spec.ts` → `docs/world/first-hour-walk-w14.json` (same route, steering and sampling as W11; v2; 956x440 touch, lite tier, SwiftShader). Measured on main after W12 (#513) and W13 (#515).

| run (v2) | quality · time | arrived (real s) | samples | draws p50 / p95 / max | tris p50 / p95 / max |
|---|---|---|---|---|---|
| W11 Low baseline (W12) | Low · midday | 58, 119 | 228 | 63 / 111 / 155 | 127k / 226k / 242k |
| **W14 High day** | High · midday (0.42) | 62, 130 | 225 | 70 / 113 / 133 | **200k / 274k / 297k** |
| **W14 Low night** | Low · night (0.90) | 53, 118 | 222 | 66 / 109 / 148 | **130k / 221k / 239k** |

A first run of both (5 minutes earlier, the tree before #516) gave the same within 2 % (High 200k / 280k / 297k, night 127k / 224k / 240k).

- **Night costs no triangles on Low** (lanterns and the night sky are lights and shader work, not geometry): 130k p50 vs 127k by day. Draw calls stay ≤ 150 (max 148 on one sample, the rig-batching moment).
- **High** is ~1.6× Low on the walk: impostors take the far trees, but the near tree radius (130 m) is full mesh, cover is denser and shadows are on.
- **Proposal for LEAD — a High triangle limit: 350k for the walk** (peak 297k + ~15 % headroom). The fixed W10 scene views are heavier than the walk at every quality (they look across the whole camp / evening scene; same tree, `W10_ENFORCE=0`): v2 High camp 562k, road 461k, evening 804k, night 706k; v2 Low 158–340k; v1 Low 134–343k. So if a High limit is judged on the W10 scenes instead, it has to be ~0.85 M, and Low is over 200k there too — the walk is the fairer phone gate.
- Arrival shots (both runs): `docs/shots/world-w14-v2-high-day-leg{1,2}-956x440.png`, `docs/shots/world-w14-v2-low-night-leg{1,2}-956x440.png` — mostly covered by the prologue dialog that opens on arrival (the spec's "Skip all" closes one card, the next opens), as in the W11 shots; the night run also turned to rain on the way (weather is set clear at the start only).

# W19 — W10 leftovers: resource nodes, camp tent, signposts (QUEUE-WORLD-4, WORLD claude3, 2026-12-08)

Same spec as W10 (`tests/e2e/world-w10-draw-budget.spec.ts`, it now also names `resource nodes` and `tent`), A/B on one tree: "before" = main's client code with the new spec, "after" = this stage.

| what | change | draws, sum over the 24 cells |
|---|---|---|
| Resource nodes (`client/src/world/resources.ts`) | the 14 nearest trees / rocks / fibre tufts / crates were one mesh each, and every fibre tuft / crate made its own material. Now the per-node groups stay as logic (position, spin, the hp scale, the bob of the node in reach, hidden when burst) and `render/world2/node-instancer.ts` writes them into ONE `InstancedMesh` per (geometry, material) every frame, with a bounding sphere around where the instances are. Materials and fallback geometries are shared. | 165 → **85** (camp: 14 → 7; the floor is 4 tree models + 3 rock models) |
| Camp tent (`client/src/render/starter-shelter.ts`) | 11 → 7 meshes: ends (front + back cloth) one mesh, floor + crate one mesh (box-projected wood, uvs kept), lantern pole into the pole bake, bedroll + pack one vertex-coloured mesh. The two textured cloth walls stay separate named meshes (e2e g152 / g155 raycast them by name); the glowing lantern stays separate. | 139 → **90** |
| Signposts (`client/src/render/signposts.ts`) | posts are static: all of them are ONE mesh + ONE x-ray ghost (was 2 calls per post). `tf.signpostGhosts()` still counts ≥ 1. | 60 → **42** |
| **All scenes** | | **2069 → 1923** |

| world · quality | camp | village | road | lake | evening | night |
|---|---|---|---|---|---|---|
| v1 · low | 73 → **65** | 57 → **58** | 91 → **87** | 27 → **29** | 118 → **106** | 130 → **121** |
| v1 · high | 82 → **80** | 78 → **78** | 126 → **114** | 36 → **36** | 125 → **111** | 136 → **121** |
| v2 · low | 86 → **73** | 48 → **48** | 43 → **42** | 42 → **42** | 77 → **63** | 109 → **100** |
| v2 · high | 125 → **114** | 59 → **61** | 92 → **88** | 50 → **51** | 147 → **134** | 112 → **101** |

Every cell went down or stayed within ±2 calls (run-to-run noise). The tightest cell, v2 High evening, has its margin back: 147 → 134. In page: the 14 instances sit exactly on the 14 nearest game nodes (0 m offset), 6 draw calls. Look unchanged (same models, same materials; shots `docs/shots/world-w19-camp-nodes-956x440.png`, `docs/shots/world-w19-camp-tent-956x440.png`, same views as the W10 camp and evening).

Left (not worth more now): 4 tree models + 3 rock models = 7 instanced calls at most; `BatchedMesh` (multi-draw, one call for the 3 rock shapes) would save 2, but `WEBGL_multi_draw` support on iOS Safari is not checked, so it stays READ in the registry.

# W20 — buildings keep their LOD levels (P0 S-d4892d5, WORLD claude3, 2026-12-08)

**Problem.** `client/src/world/builds.ts` dropped a building's mesh and built the other level from scratch on every near ↔ mid ↔ far switch (≤ 40 m full, ≤ 80 m block, far impostor; ±12 % hysteresis since W-A1): geometry merges, materials, uploads, then garbage for the GC. Walking along a village edge does that for every house each time, a frame hitch on the phone.

**Fix.** `client/src/world/build-lod-cache.ts`: a building is ONE holder group; each level is built the first time it is needed and afterwards only shown or hidden. Hidden levels also have their layers switched off, because the camera boom raycasts the builds group recursively and three.js raycasts invisible objects too. All levels are dropped together only when the building itself changes (stage, material, model kit) or leaves the draw set. The holder carries what the rest of `builds.ts` reads (`lod`, `stage`, `mat`, `g3Model` for the village decor, `fallback`). 7 WORLD-marked lines in builds.ts.

**Measured** (v1, Low, 956x440, SwiftShader): the hero walks 130 m → 15 m → 130 m from the meadow village three times; the count is new building geometries that appear in the scene.

| pass | main | W20 |
|---|---|---|
| 1 | 33 | 20 |
| 2 | 23 | 5 |
| 3 | 20 | **0** |
| total | 76 | 25 |

v2 with W20: 17 / 0 / 6 (the 6 are buildings that left and re-entered the sticky draw set at its far edge). The v2 main run did not finish within 10 minutes under SwiftShader, so it has no number. Frame times under SwiftShader (~1 s per frame) are noise and are not compared. The real gain is on the phone, as fewer hitches; check it with ?fps=1 on the iPhone while walking along a village edge.

Cost: a building in the draw set keeps up to 3 levels (the mid block and far impostor are a few hundred triangles; native houses share their model geometry), released when it leaves the draw set.

Shot: `docs/shots/world-w20-village-lod-956x440.png` (meadow village at 22 m after two walks in and out: full houses, nothing missing). `world-lod-band` e2e: rebuilds at the 40 m and 80 m edges = 0, the house is drawn in every frame.

# W29 — far tree impostors culled; the culler's `off` switch fixed (S-66e4f05, WORLD claude3, 2026-12-08)

**Impostors.** `client/src/render/world2/sector-cull.ts` skipped the ForestLOD far-tree impostors (`tree-impostors`), because packing the buffer would have mixed up their per-instance `aTile` / `aSize`. The culler now packs every per-instance attribute with the matrices (instanceColor plus any `InstancedBufferAttribute` of the geometry), so the impostors are culled by cell like the trees. v2 High/Medium at the camp, four look directions: **442–481 impostors → 20–48 drawn**, and an independent frustum check (each impostor's own bounds against the camera's planes) finds 0 missing and 0 with a wrong tile or size. An impostor is 4 triangles, so this is ~1.6k triangles plus ~400 large alpha-tested quads at the horizon: small in triangles, useful in fill.

**The `off` switch was broken.** `__tfCull.off = true` (the "every cell" reference of the no-popping e2e) pushed a bare cell index where the code decodes `cell * 4 + stride` since W12. It wrote past the buffer (`RangeError: offset is out of bounds`) and stopped the frame loop, so the e2e compared two culled frames and asserted nothing. Fixed: `off` now skips only the frustum test (the draw distance and thinning bands are deliberate and stay). `tests/e2e/world2-w1-border.spec.ts` also measures its noise floor over the same settle time as the full frame and checks that the full frame really drew more. 4/4 green: the full frame draws ~4,000 instances against ~2,200 culled, and culled-vs-full stays under the noise floor.

# W30 — animal LOD on the host step (S-4baf90e, WORLD claude3, 2026-12-08)

In a v2 world an animal farther than 250 m from every player (`shared/world/animal-lod.ts`, player positions cached once a tick) skips its wander step: yaw drift, move, play-wall turn and re-grounding. Nobody draws animals past ~90 m. It wanders again the moment anybody comes within 250 m. Aggro, carcasses and fleeing crocodiles run before the hook and are unchanged. v1 is unchanged. One WORLD hook line plus one import line in `shared/create-game.ts`.

| measure (v2, seed 42, solo at camp) | main | W30 |
|---|---|---|
| animals / far (> 250 m) | 408 / 321 | same |
| host `tick(0.05)` | 2.34–2.45 ms | **1.10 ms** |
| 3-player room, W9 wire (spread) | 10,156 B/s | **9,460 B/s** |

`tests/world2-w9-interest.test.ts` compares its interest policies with the LOD off (resting animals send no deltas under either policy, which shrank the AOI baseline and with it the ratio). A new case checks that the LOD only lowers the W9 bytes, with the drawn animals exact.

# S-a1768ba stage 1 — the AI companion Jacqueline (WORLD claude3, 2026-12-10)

Goal (board S-a1768ba): the phone tier ≤ 350k triangles per scene, trees and vegetation first. The census (`__tfTris()`, v2 High, 956x440, SwiftShader `?gpu=1`) showed a bigger single item first: the AI companion Jacqueline (`createHeroStylized`, `client/src/actors/character.ts`) was **85k triangles for the whole figure**, more than all the trees in the camp view (66k), and most of it is drawn again in the shadow pass. Her primitives had head 55×42, torso capsule 24×48, belt torus 24×62, five fingers per hand at 10×17 — sized for a portrait, not a 150 px figure.

Change: the same recipe LEAD used for Adam (c89a6ce8): segment counts sized for the screen — large spheres (r ≥ 0.15) keep 72 % of their segments, small parts 58 %, capsule cap rings 45 % / radial 65 %, cylinders 60 % radial and ≤ 2 height rings, tori half the rings, the face planes 4×4, the buckle one box; minimums keep everything round. Smooth shading hides the rest: `docs/shots/world-sa1768ba-jacq-before-after.png` (left before, right after, close-up at DPR 3) look the same.

| v2 High | renderer tris before → after | census total before → after | shadow casters before → after |
|---|---|---|---|
| camp | 722k → 684k | 681k → 623k | 301k → 251k |
| road | 573k → 437k | 570k → 428k | 242k → 150k |
| evening | 886k → 788k | 841k → 726k | 381k → 303k |

Jacqueline alone: 85k → 28k (regression spec `tests/e2e/world-sa1768ba-jacq-poly.spec.ts`, limit 32k; it fails on the old model with 87.8k). Next stage, still over 350k: terrain 133k, grass ~130k, undergrowth ~73k, trees ~66k, habitat ~60–110k in the camp / evening views.

## S-a1768ba stage 2 — far grass and undergrowth thinned (WORLD claude3, 2026-12-10)

The sector culler (`render/world2/sector-cull.ts`) already thinned far tree cells (W12: every 2nd / 3rd instance, so a grove keeps its outline). Grass and undergrowth now use the same bands: grass every 2nd blade in cells past 50 m and every 3rd past 80 m (it ends at 115 m anyway; a 12 cm blade is about a pixel wide there), undergrowth past 80 / 120 m. The near meadow is untouched.

| v2 High (same page, thinning off → on) | grass | undergrowth |
|---|---|---|
| camp | 130k → 106k | 74k → 60k |

Scene totals (separate page loads, scatter is random per load): camp 687k → 646k renderer triangles, evening 790k → 739k; draw calls unchanged. Regression: `tests/e2e/world-sa1768ba-grass-thin.spec.ts` (thinning off vs on in one page; `window.__tfCullOpts` exposes the bands). Not touched: terrain (one streamed mesh, 133k), the villagers / horses rig batches (~60k in the evening view, other lanes), habitat (~60–110k, gfx-live). Every v2 High scene is still over 350k — the next lever is terrain density away from the camera, which needs its own look check.
