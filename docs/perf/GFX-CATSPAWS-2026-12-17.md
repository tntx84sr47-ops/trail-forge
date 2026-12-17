# GFX-CATSPAWS — wind on the lake (LIVEOPS, 2026-12-17)

**What.** The lake now shows the wind:
- **Breeze:** gusts roughen the water into darker, finely rippled patches ("cat's paws"). They are stretched along the wind and race downwind at gust speed, with smoother slicks between them that mirror a little more of the low sky. Ripple facets inside a patch sparkle toward the sun.
- **Strong wind or storm:** small whitecaps flash and fade over deep water (deeper than 1.5 m).
- **Light air in the early morning:** the lake lies glassy, with a soft mirror sheen of the low sky.
- **Rain:** rain roughens the whole lake evenly, so the separate patches fade out.

The wind is the world's shared one (`render/wind.ts` windU dir/str/gust), so the patches run the same way as the swaying grass.

**Why darker.** A smooth surface mirrors the bright sky near the horizon (Fresnel at a grazing view), while tilted ripple facets show the higher, darker sky and the water below. So the darkening grows with a grazing view and falls off when looking straight down.

**Rules** (`client/src/render/catspaws-model.ts`, pure, tested): `patchShare`, `patchThreshold`, `patchSpeed`, `capK`, `glassK`, `windFrame`, `CATSPAWS_GLSL`.

**Cost.** 1 overlay draw on the lake and 0 new textures. It reuses the lake's own geometry, depth texture and sky uniforms by reference (terrain.ts, WORLD lane, untouched), 2 cm above the water and drawn right after it. The field is measured from the lake's centre, so the slowly turning wind barely moves it. It also follows the lake's own swell and the FogExp2 fog. Hidden on Low and with the battery saver. `?catspaws=0` turns it off; `window.__tfCatspaws.force({str, gust, glass})` is for debugging.

**Seen** (956x440, SwiftShader):
- `docs/shots/gfx-catspaws-ab.png`: breeze (str 0.5), zoomed. Top: on; bottom: `?catspaws=0`.
- `gfx-catspaws-breeze(-off).png`: full frames.
- `gfx-catspaws-strong.png`: str 0.9 with whitecaps.
- `gfx-catspaws-dawn-glass.png`: tod 0.28 in light air.

**Tests.** `tests/liveops-catspaws.test.ts` (5).
