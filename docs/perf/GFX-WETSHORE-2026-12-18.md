# GFX-WETSHORE — the wet lake shore (2026-12-18, LIVEOPS)

## What the player sees
Along the lake's real shoreline:
- **A damp band:** the sand and mud at the water are darker. Water wicks a hand's height up the bank.
- **The swash:** small waves run up the beach as a thin glossy sheet that mirrors the sky and the sun, with a pale foam front, then slide back. The sand they leave dries in a few seconds.
- **Wind:** the run-up is bigger on the downwind shore, where the waves are driven onto the bank, and in a stronger wind (also quicker).
- **Rain:** the whole band darkens.

## Rules (client/src/render/wetshore-model.ts, pure)
- Sheet height: R·sin(φ)^1.5 over the first half of each period P (up and back), with the water out in the second half. The run-up height R and the period P (7 → 4 s) depend on the wind and the exposure.
- A point at height h is under the sheet between the two crossings. After that its wetness decays as exp(−t/6 s). The capillary band is 7 cm, plus up to 50 cm in rain.
- Exposure is the dot product of the shore's outward normal and the wind direction.
- Each wave set varies by ±25% along the shore, and the sets arrive one after another along it.

## How (1 draw)
- One ring mesh: 720 directions × 9 rows from 1 m under to 6.5 m up the bank.
  - It lies on the real bank (`shared/world/croc-shore.ts` bankR, read-only), with a gap at inlets.
  - Each vertex carries its height above the water and its direction from the lake centre.
- It is drawn before the lake (renderOrder 0.5 < 1), so the transparent water lies over its underwater edge.
- It uses polygon offset against the terrain, premultiplied blending, and the lake's sky uniforms by reference.
- It fades out by 110–200 m.
- terrain.ts and the lake shader are untouched. It is hidden on Low and with the battery saver; `?wetshore=0` turns it off; `window.__tfWetshore.stats`.

## Shots (DPR 2, SwiftShader; left on, right off)
- `docs/shots/gfx-wetshore-ab.png`: walking along the beach, the strip at the water is darker, with a glossy sheet.
- `docs/shots/gfx-wetshore-far-ab.png`: from the bank, a darker band traces the shoreline (top on, bottom off).
- `docs/shots/gfx-wetshore-956.png`: the whole frame.

Honest notes:
- The swash's motion is not visible in a still. In a still it reads as a darker, glossier strip.
- On very flat mud flats the 7 cm band reaches metres inland, which is right for a flat beach.
