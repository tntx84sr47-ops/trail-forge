# GFX-RIVERMIRROR — the rivers mirror their banks (LIVEOPS, 2026-12-18)

**What.** The v2 rivers and brooks used to reflect one flat sky colour. Now their banks, the plants on them and the bridges are mirrored where the physics says they are seen. The current shakes the image into downstream streaks in the middle, while the slow water by the banks keeps it clearer; the foam line keeps its white.

**Honest result.** In this world most rivers run at meadow level with low banks, so the mirrored bank is a thin band along the far edge (`docs/shots/gfx-rivermirror-dbg-marsh.png`, debug colours: yellow = bank mirrored). The effect reads clearly where banks are high: in ravines and at a grazing view.
- `docs/shots/gfx-rivermirror-ravine-ab.png` (left on, right off): the river under the high heather bank turns darker and greener with its reflection.
- `docs/shots/gfx-rivermirror-bridge-ab.png` (top on, bottom off): it is faint at the bridge.

**How.**
- **The bake follows the player.** `render/bake-target.ts`, a new shared helper: an orthographic colour + depth render of a 400 m square round the player, 320² (1.25 m texels). It re-bakes when the player moves 110 m from the bake's centre, or every 90 s, near a river (≤ 180 m) in clear daylight.
- **The helper** keys the target like the screen (`isXRRenderTarget`, RGBA8, sRGB-keyed), so no material compiles twice. It warms new materials with `compileAsync`, and its hide rule (transparent and not writing depth) keeps light effects and water surfaces out. It always restores the scene (`finally`) and has `dump()` for debugging. GFX-SHOREMIRROR can move onto it later.
- **Absolute heights.** The river surface falls along its course, so each pixel marches (18 steps, the first ~1.2 m) from its own height `vW.y`.
- **Fresnel.** The bank takes the place of the river shader's own sky term (the same Fresnel weight, `.04 + .6(1 − v.y)^4`).
- **The overlay** reuses `world2-rivers`' own geometry (flow uv, bank edge) by reference; `rivers-mesh.ts` (WORLD) is untouched.

**Cost.**
- 1 overlay draw near a river.
- The bake: once, then on moving on or every 90 s. SwiftShader CPU 2–3 ms after the warm-up, which runs in parallel.
- Hidden on Low and with the battery saver. `?rivermirror=0` turns it off; `window.__tfRivermirror` = {stats, bake(), dump(), dbg(1|2)}.

**Tests.** `tests/liveops-rivermirror.test.ts` (5).
