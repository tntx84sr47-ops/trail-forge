# GFX-WETGLINT — lights shine on wet ground (LIVEOPS, 2026-12-18)

**What the player sees:** at night on wet ground (in rain and for a while after it) every lit window near the camera
is mirrored on the ground as a long, soft, warm streak. The streak runs toward the viewer and is broken up by the
rough ground, like the glints of lit windows on a rainy street. It moves with the camera, because a reflection does.
A window facing away from you casts none.

**How:**
- `client/src/render/wetglint-model.ts` (pure):
  - Numbers `GL2`, `glintK(wet, rain)`, `streakLen`, `facing`.
  - `mirrorPoint`: the point on flat ground between the light and the eye where the angles in and out are equal, a
    fraction hL / (hL + hE) of the way.
- `client/src/render/wetglint.ts`: one additive instanced ground quad per lit pane.
  - The vertex shader places the quad every frame at the mirror point for the current camera and stretches it
    toward the camera (length ∝ the light–eye distance, clamped 1.2–14 m).
  - The fragment fades it along and across the streak and breaks it up with world-space noise.
- The panes come from GFX-WINDOWSPILL: `windowspill.ts` now exposes `panes()` and `lit()`, so there is no second scan.
  The instances are refilled only when that scan delivers a new list.
- `client/src/main.ts`: 3 lines `// ==== LIVEOPS ==== GFX-WETGLINT`, after GFX-WINDOWSPILL.

**Cost:** 1 draw at night on wet ground (0 otherwise), 8 glints at Lakeside, no CPU work per frame. It is off on Low
and battery saver, and with `?wetglint=0`. Debug: `__tfWetglint.stats`, `__tfWetglint.wet(v)`.

**Shots (seen, SwiftShader, Lakeside, night rain):**
- `docs/shots/gfx-wetglint-rain-night-ab.png`: `?wetglint=0` on the left, on to the right (DPR 2 crop).
- `docs/shots/gfx-wetglint-956.png`: 956×440.

**Honest notes:**
- The ground is taken as flat at the window's foot, so on a slope the streak may float or sink slightly.
- Grass draws over it, as it would over a real reflection.
- Only windows are mirrored: lanterns, campfires and other lanes' lights are not yet. A light registry, or a
  material name, would let them join.
