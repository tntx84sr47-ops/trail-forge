# GFX-CANOPYDRIP — the trees drip (LIVEOPS, 2026-12-18)

**What the player sees:** under the trees near the camera, big drops fall from the underside of each crown to the
ground and splash.
- In rain this is throughfall, at an irregular pace.
- After the rain the leaves keep dripping longer than the roofs: at a ground soak (`fx.wet`) of 0.5 the eaves have
  stopped, but the trees still drip. They slow and stop as the ground dries.

**How:**
- `client/src/render/canopydrip-model.ts` (pure):
  - Numbers `CD`; `canopyRate` / `canopyPeriod`; `isCrown` (wide and tall parts only; not trunks, ferns or grass).
  - `crownDrips`: points spread over the crown footprint at its underside, deterministic per tree.
  - `crownBottomK`: where a part's crown starts, from its own vertices. The leaves lie out from the vertical axis and
    the trunk stays near it. A whole-tree GLB model (iPhone / high path) stands on the ground, so its box bottom is
    the trunk foot.
- `client/src/render/canopydrip.ts`:
  - Every 2 s it reads the instanced parts of the 'trees' groups (read-only). It takes each instance's world box
    within 32 m, gives a crown 16 drip points once (cached per mesh and instance), and takes the ground from `heightAt`.
  - The drops use the GFX-EAVEDRIPS streak and splash shader. `makeDripMesh` is now exported from eavedrips.ts, with a
    new `uJit` per-drop pace spread (0 for eaves), so this adds no new shader and draws 1 instanced draw.
- `client/src/main.ts`: 3 lines `// ==== LIVEOPS ==== GFX-CANOPYDRIP`, after GFX-ROOFRAIN.
- terrain.ts and glb-forest.ts are untouched.

**Cost:** 1 draw while wet (0 when dry). In the wood west of the spawn: 17 crowns, 272 drops, scan 0.3–0.5 ms every
2 s. It is off on Low and battery saver, and with `?canopydrip=0`. Debug: `__tfCanopydrip.stats`,
`__tfCanopydrip.rate(v)`.

**Shots (seen, SwiftShader):**
- `docs/shots/gfx-canopydrip-after-rain-ab.png`: clear sky after rain (rate 0.7), `?canopydrip=0` on the left, on to
  the right (DPR 2 crop). Drops fall from under the birch crown against the sky.
- `docs/shots/gfx-canopydrip-rain-956.png`: 956×440 in rain. Here the tree drops blend in with the rain itself, as in
  life.

**Honest notes:**
- The effect reads best after the rain, against the sky or a dark trunk. In rain at DPR 1 it is hard to tell apart
  from the rain.
- The ground under a tree does not stay drier in rain (the terrain wetness belongs to another lane).
- The crown underside comes from a vertex percentile, so for odd models (palms) the drops may start a little high
  or low.
