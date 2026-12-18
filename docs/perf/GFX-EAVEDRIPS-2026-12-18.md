# GFX-EAVEDRIPS — rain drips from the eaves (LIVEOPS, 2026-12-18)

**What the player sees:** in rain and storm every roof near the camera (village kit houses, fallback gable roofs,
player builds) drips along its lowest edge: thin drops fall freely to the ground and burst into small splashes.
In a storm it is a quick fringe; once the rain stops the roofs keep dripping slowly, one drop at a time, while the
ground is still soaked (fx.wet), then stop.

**How:**
- `client/src/render/eavedrips-model.ts` (pure): numbers `ED`, `dripRate(rain, wet)`, `dripPeriod`, `fallTime`,
  `dropAt` (fall / splash / none), `outline` (footprint perimeter points), `pickEaves` (lowest roof band only:
  gable ends and the ridge are left out, barrels/porches under `minEave` too).
- `client/src/render/eavedrips.ts`: every 2 s, the `build-holder` groups within 55 m that show their full model
  (`lod 0`) get their eaves once (cached per shown model): from each outline point it steps inwards until a downward
  ray meets the roof, so rods, signs and barrels that widen the bounding box do not matter. Ground from `heightAt`.
  One `InstancedBufferGeometry` quad, one draw: the vertex shader times each drop (`uTime`, `uPeriod`, per-point seed),
  billboards the falling streak around Y (longer as it speeds up — motion blur) and lays a flat ring of spray on impact.
  Light colour from the lake's sky-tinted `bottomColor`, dimmed at night (`fx.day`). A storm blows the drop slightly
  along the wind.
- `client/src/main.ts`: 3 lines `// ==== LIVEOPS ==== GFX-EAVEDRIPS`, after GFX-RAINSOAK.
- builds.ts / village-meshes.ts untouched (read-only scan of the scene).

**Cost:** 1 draw (110 drips for 3 houses in the Lakeside shot), scan 0.2–0.7 ms every 2 s, raycasts only for a newly
shown building. Off on Low / battery saver, when dry, and with `?eavedrips=0`. Debug: `__tfEavedrips.stats`,
`__tfEavedrips.rate(v)`.

**Shots (seen, SwiftShader):**
- `docs/shots/gfx-eavedrips-rain-ab.png` — rain, Lakeside village, `?eavedrips=0` left / on right (DPR 2 crop).
- `docs/shots/gfx-eavedrips-storm-956.png` — storm, 956×440: a fringe of drops along the eave of the slate house.
- `docs/shots/gfx-eavedrips-after-rain.png` — clear sky, ground still soaked: single drops.

**Honest notes:** drops are thin (≈2 px at 15 m on DPR 2); at DPR 1 and far away they are barely visible, by design
(55 m reach). The splash ring is small and is hard to tell from the existing rain splashes in a still frame. No
gutters / downpipes; no drip-line puddles (could follow with GFX-RAINSOAK's soak at the drip line).
