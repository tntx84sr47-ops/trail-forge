# GFX-DEWGRASS — dew on the meadow at dawn, and the dew trail (LIVEOPS, 2026-12-17)

**What you see:** at sunrise, look toward the low sun. The meadow goes pale and silvery with dew, and countless pin-point drops flash as you walk.
- Where the hero, Adam, Jacqueline (and remote players) walked, the dew is knocked off the blades. A darker green trail stays in the silver behind them until the dew dries; a dry midday wipes it, and the next dawn starts clean.
- It uses the same dew clock as GFX-DEWWEBS (`dewK`): strong from the pre-dawn twilight to ~2 h after sunrise, again in the evening dew, in fog and after rain, faint at midday, none at night or in a storm.

| | |
|---|---|
| Files | `client/src/render/dewgrass-model.ts` (rules, pure), `client/src/render/dewgrass.ts` (one mesh), 3 `LIVEOPS` lines in `main.ts` |
| Cost | 1 draw: a 40 m patch (2 m grid, 441 vertices) at the grass tops (+0.22 m), refilled every 4 m of walking (~5 ms in swiftshader, CPU heights). Trail: a 128² byte texture, rewritten only when a walker steps 0.55 m. 0 lights. |
| Drops | Procedural in the fragment shader. One world-space glint cell per drop: 2.5 cm near the camera, doubling as a pixel covers more ground, so it never turns into noise. 40 % of the cells hold a drop. Each drop is drawn as a round screen-space dot (inverse ground Jacobian). The first version was flat streaks. |
| Light | A silver veil `(sun·0.55 + blue-white·0.45)·g·0.09 + sky·0.08`, with the forward-scatter `g` of GFX-DEWWEBS (≈2 toward a low sun). Flashes `pow(sin(phase),40)` driven by the camera position and a slow stir. |
| Trail | Up to 96 points shared by every `char-*` walker, a point each 0.55 m, gaps filled, a teleport starts a new line. Within 0.3 m it is fully knocked off, clear by 0.5 m. Premultiplied blending in the same pass: the dew's light is added, and the trail is darkened by 22 % (wet blades without their dew film). |
| Where | The v2 world only (`cragEnv`): off roads, rivers, villages and the lake bowl; thinner under trees and none in the woods (density ≥ 0.6). The square's rim fades out. |
| Off | `?dewgrass=0`; Low quality; battery saver. `window.__tfDewgrass` = {stats (buildMs, trail, k), force(k\|null)}. |

**First tries, dropped on evidence:**
1. Soft point sprites (4096 drops) read as fireflies or bokeh balls.
2. With additive blending only, the trail was nearly invisible; premultiplied darkening fixed it.

Shots (956×440, swiftshader): `docs/shots/liveops-dewgrass-dawn.png` (toward the rising sun after a walk), `-trail.png` (from above, the X of the family's trails darker in the silver), `-trail-debug.png` (the trail texture in red), `-noon.png` (faint).
Tests: `tests/liveops-dewgrass.test.ts` (5).
