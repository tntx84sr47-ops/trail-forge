# GFX-LITRAIN — rain in the light (LIVEOPS, 2026-12-19)

**What the player sees:** on a rainy night the rain is almost invisible, until it falls through the light in front of
a lit window. There every drop catches the warm light as a short bright streak, brightest close to the glass and
fading out with distance and to the sides. The rain elsewhere stays as it was.

**How:**
- `client/src/render/litrain-model.ts` (pure): numbers `LR`, `litRainK(lit, rain)`, `dropSlot` (where a drop sits in
  the volume, denser near the glass), `dropFall` (rain-speed fall, then wrap), `catchLight` (falloff from the pane,
  lit side only), `hr`.
- `client/src/render/litrain.ts`: 44 drops per lit pane near the camera, one additive instanced draw.
  - The panes come from GFX-WINDOWSPILL `panes()` / `lit()`, and the instances are refilled only when that scan
    changes.
  - The vertex shader times each drop at 7.5 m/s with its own phase, slants it a little downwind and billboards it as
    a thin streak. The fragment lights it by its distance to the pane.
- `client/src/main.ts`: 3 lines `// ==== LIVEOPS ==== GFX-LITRAIN`, after GFX-WETGLINT.

**Cost:** 1 draw at night in rain (0 otherwise). At Lakeside: 8 panes, 352 drops, no per-frame CPU work. It is off
on Low and battery saver, and with `?litrain=0`. Debug: `__tfLitrain.stats`, `__tfLitrain.rain(v)`.

**Shots (seen, SwiftShader, Lakeside, night rain):**
- `docs/shots/gfx-litrain-night-ab.png`: `?litrain=0` on the left, on to the right (DPR 2 crop). Warm streaks in front
  of both windows of the thatched house.
- `docs/shots/gfx-litrain-956.png`: 956×440.

**Honest notes:**
- The drops inside the light are separate from the general rain system (another lane's), so the two do not share
  drops. In motion this reads as the same rain.
- Windows only: lanterns and fires need the light registry proposed in FEEDBACK (25).
