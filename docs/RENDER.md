# G1 — World render overhaul

How the world is drawn and how it is measured. Numbers here come from `?bench=1`.

## Honest limits
- There is no real GPU or iPhone in this environment. Frames are rendered by SwiftShader (software GL, ~2-7 FPS), so **mean/p95 frame ms are only good for before/after comparison**, not as phone timings. Draw calls, triangles, geometries, textures and programs are real counts.
- The bench measures the phone path (no desktop SSAO/Bloom composer) on every tier; on `high` the composer would add its own passes.
- Screenshots use `?gpu=1` (ANGLE/SwiftShader) at 844x390.

## How to measure
`?bench=1` flies the camera over five fixed spots (camp, forest, lake shore, village, hill with a view), 3 s each, for low, medium and high in turn, with time pinned to morning and clear weather. When finished it writes `window.__tfBench`, an on-screen JSON and `console.log('TF_BENCH ...')`.

```
node scripts/bench.mjs http://127.0.0.1:4851/ docs/bench/after.json 844x390
node scripts/bench-table.mjs docs/bench/before-844x390.json docs/bench/after.json
```

Screenshots: `G1_TAG=before|after npx playwright test tests/e2e/g1-shots.spec.ts` writes `docs/shots/G1-<tag>-<spot>-<day|sunset|night>.png` plus rain at camp and lake.

## Bench: BEFORE (commit 06d6dd5) and AFTER stages 0-2
Raw: `docs/bench/before-844x390.json`, `docs/bench/after-g1-844x390.json`.

| tier | point | calls | tris (k) | geom | tex | prog | mean ms | p95 ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **BEFORE** 06d6dd5 844x390 | | | | | | | | |
| low | camp | 102 | 394 | 197 | 17 | 24 | 364.8 | 433.3 |
| low | forest | 92 | 324 | 204 | 17 | 24 | 330.0 | 349.9 |
| low | lake | 100 | 328 | 239 | 17 | 24 | 281.8 | 300.0 |
| low | village | 112 | 323 | 292 | 17 | 24 | 290.9 | 300.1 |
| low | hill | 120 | 361 | 319 | 17 | 24 | 377.1 | 399.9 |
| **low** | **all** | **120** | **394** | | | | **328.9** | **433.3** |
| medium | camp | 109 | 764 | 392 | 33 | 44 | 656.6 | 833.2 |
| medium | forest | 93 | 649 | 427 | 35 | 44 | 527.8 | 549.9 |
| medium | lake | 116 | 717 | 462 | 35 | 44 | 500.0 | 516.6 |
| medium | village | 131 | 719 | 516 | 37 | 44 | 530.5 | 550.0 |
| medium | hill | 138 | 751 | 542 | 37 | 44 | 670.0 | 750.0 |
| **medium** | **all** | **138** | **764** | | | | **577.0** | **833.2** |
| high | camp | 109 | 1331 | 610 | 44 | 44 | 1188.8 | 1200.0 |
| high | forest | 94 | 1215 | 635 | 44 | 44 | 1072.2 | 1083.3 |
| high | lake | 116 | 1285 | 670 | 44 | 44 | 1005.5 | 1049.9 |
| high | village | 128 | 1281 | 722 | 44 | 44 | 1072.2 | 1083.3 |
| high | hill | 142 | 1319 | 748 | 44 | 44 | 1272.2 | 1299.9 |
| **high** | **all** | **142** | **1331** | | | | **1122.2** | **1299.9** |
| **AFTER** d5a2e86 844x390 | | | | | | | | |
| low | camp | 99 | 400 | 204 | 17 | 21 | 333.3 | 350.0 |
| low | forest | 80 | 327 | 209 | 18 | 22 | 313.3 | 350.1 |
| low | lake | 83 | 329 | 231 | 18 | 22 | 277.3 | 283.4 |
| low | village | 107 | 328 | 279 | 18 | 22 | 287.9 | 300.0 |
| low | hill | 117 | 365 | 307 | 18 | 22 | 351.8 | 366.7 |
| **low** | **all** | **117** | **400** | | | | **312.7** | **366.7** |
| medium | camp | 109 | 767 | 376 | 35 | 41 | 646.6 | 783.3 |
| medium | forest | 94 | 653 | 401 | 37 | 41 | 525.0 | 533.4 |
| medium | lake | 113 | 721 | 436 | 37 | 41 | 522.2 | 533.3 |
| medium | village | 123 | 718 | 487 | 39 | 41 | 552.8 | 583.3 |
| medium | hill | 144 | 757 | 526 | 39 | 41 | 676.6 | 716.6 |
| **medium** | **all** | **144** | **767** | | | | **584.6** | **783.3** |
| high | camp | 110 | 1336 | 582 | 47 | 41 | 1155.5 | 1166.7 |
| high | forest | 95 | 1220 | 607 | 47 | 42 | 1083.3 | 1116.6 |
| high | lake | 110 | 1289 | 640 | 47 | 42 | 1022.2 | 1050.0 |
| high | village | 123 | 1286 | 691 | 47 | 42 | 1094.4 | 1116.7 |
| high | hill | 148 | 1325 | 730 | 47 | 46 | 1388.8 | 1416.5 |
| **high** | **all** | **148** | **1336** | | | | **1148.8** | **1416.5** |

| tier | calls max (before → after) | tris k max | mean ms | Δ mean | p95 ms |
|---|---|---|---|---|---|
| low | 120 → 117 | 394 → 400 | 328.9 → 312.7 | -5% | 433.3 → 366.7 |
| medium | 138 → 144 | 764 → 767 | 577.0 → 584.6 | +1% | 833.2 → 783.3 |
| high | 142 → 148 | 1331 → 1336 | 1122.2 → 1148.8 | +2% | 1299.9 → 1416.5 |



## Final AFTER (all stages 0–6, build of the stage 5–6 commit)
Raw: `docs/bench/after-g1-final-844x390.json` (stage 3 only: `after-g1-s3-844x390.json`). Per-point rows are in the JSON; `node scripts/bench-table.mjs docs/bench/before-844x390.json docs/bench/after-g1-final-844x390.json` prints them.

| tier | calls max (before → after) | tris k max | mean ms | Δ mean | p95 ms |
|---|---|---|---|---|---|
| low | 120 → 117 | 394 → 399 | 328.9 → 320.6 | -3% | 433.3 → 400.0 |
| medium | 138 → 136 | 764 → 719 | 577.0 → 557.6 | -3% | 833.2 → 766.5 |
| high | 142 → 140 | 1331 → 1270 | 1122.2 → 1126.6 | +0% | 1299.9 → 1250.0 |

Budget check (844×390, SwiftShader, medium): mean frame **577.0 → 557.6 ms (-3%)**, within the +10% allowance; draw calls max **136** (≤150), triangles max 719k (≤1.5M). Programs 44 → 56 (terrain/water/grass/trees/rain variants), geometries and textures grow by ~5 render-target / data textures (see below).

New texture memory (no new asset files): tree imposter atlas = (species × 2 views) × 128×256 RGBA8 + depth, 5 species on Moontrail ≈ 1.3 MB + 1.3 MB; baked water depth map 160×160 RGBA8 = 0.1 MB. About 2.7 MB worst case, computed from the sizes, not measured on a device. Everything else is procedural (ground, water, wind, rain streaks, grade overlay).

### What each stage does
- **Wind** (`render/wind.ts`): one direction/strength/gust model (`windAt`, tested) read by grass, reeds, bushes and tree crowns via uniforms; a gust travels across the meadow. Four trample slots (hero + two companions) flatten grass; grass has colour variation, light tips and a dither fade at `grassFade` metres.
- **Trees** (`render/impostors.ts`): atlas rendered once at load (two views per species); beyond `treeNear` (95 m high, 70 m medium) a tree is one cross-quad from the atlas, crowns sway in the vertex shader; shadows only for near trees. Low / battery saver keep the old geometry cheap path (`treeNear = Infinity`).
- **Light** (`atmosphere.ts`, `sky.ts`): the moon is a real disc and takes over the key light at night (bluish, soft shadows), hemisphere/ambient/fill are lifted at night, exposure ×1.32 at night, colour grade as one CSS overlay (cool at night, warm at golden hour, grey under rain clouds), dawn mist (+90% fog density), height fog from R5 stays. Phone bloom on High = CSS sun/moon glow (desktop High keeps the real bloom pass).
- **Weather** (`weather.ts`): rain is one instanced quad mesh whose streaks are animated on the GPU in a 20×14×20 m box that follows the camera (count 900/520/240 by tier, 1 draw call); overcast sky colour, dimmer sun, denser fog, wet ground (`fx.wet`, dries over ~2 min); lightning envelope (hard pulse, flicker, second pulse) is started by the same `lightning` event that triggers the thunder sound and drives the screen flash, the hemisphere light and the ground shader.
- **Quality** (`render/quality.ts`): Low / Medium / High / Auto (+ battery saver). Auto: mean frame >20 ms for 5 s steps down; up only after 60 s and <18 ms; a failed step up lowers the ceiling. Per tier it controls shadows, pixel ratio, grass fade, trample, wind sway, imposters, water quality, bloom, rain streaks, ground detail. Grass count itself is still chosen at world build by tier (10k / 28k / 85k), saver thins it by 60%.

## Bench: before and after G3 (buildings, villages, camp) + G2 (animations)
Raw: `docs/bench/before-g3-844x390.json` (commit eb3b36a), `docs/bench/after-g3-844x390.json` (with the fauna mesh budget). 844x390, SwiftShader, five spots.

| tier | calls max before | calls max after | tris max before | tris max after | mean ms before | mean ms after |
|---|---|---|---|---|---|---|
| low | 117 | 131 | 400k | 400k | 335 | 399 |
| medium | 134 | 148 | 721k | 721k | 622 | 578 |
| high | 140 | 147 | 1271k | 1270k | 1373 | 1146 |

Medium, draw calls per spot: village 118 -> 119, hill 134 -> 148.

Finding: the first run after G2/G3 put the hill at 154 (medium) and 155 (high), over the 150 budget. Cause: G2 rigs every animal (4 leg pivots + head + tail are separate meshes, 6-8 calls per animal instead of 1-2), and G3 added textured building parts. Fix: `FAUNA_MESH_BUDGET` (22 meshes per frame for all animals, nearest first, at least one animal always; the governor lowers it by 6 per pressure step). Village stays under budget in all tiers. Frame time on SwiftShader is higher after G3 (more textures: 20 -> 40); this is a software-GL number, not a phone number.

## Bench after G4 (particles, art)
Raw: `docs/bench/after-g4-844x390.json`. 844x390, SwiftShader. Max draw calls over the five spots:

| tier | before G3 | after G3 | after G4 | tris max after G4 |
|---|---|---|---|---|
| low | 117 | 131 | 119 | 399k |
| medium | 134 | 148 | 131 | 725k |
| high | 140 | 147 | 147 | 1258k |

First G4 run: hill 150 (medium) and 155 (high). The hill vantage sees two loose horses (about 8 meshes each, not covered by the animal mesh budget), a wolf, a deer, an elk and three villagers. Loose horses are now drawn only within 45 m (was 70). The G4 particle pool itself is one `Points` draw call. First load of the production build (raw bytes, no service worker): 15.1 MB, limit 40 MB.

## Bench after G5 (mobs, bosses, A3 audio)
Raw: `docs/bench/after-g5-844x390.json`. 844x390, SwiftShader (software GL, not a phone). Max draw calls over the five spots: low 119, medium 132, high 133 (limit 150). Max triangles: 1.27M (limit 1.5M). G5 views are built only inside `?moblab=1` and when a mob/boss is spawned, so the idle world is unchanged.
