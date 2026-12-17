# GFX-FOGBOW — the white rainbow in the morning fog (LIVEOPS, 2026-12-17)

**What you see:** on a foggy morning, turn your back to the low sun. A broad, pale white arc stands in the mist ahead, with a faint warm outer rim, a cooler inner rim and a dim second band inside it. Fog droplets are too small to sort the colours as raindrops do: diffraction smears the bow white and broad (~7°), a little inside the rainbow's place.

| | |
|---|---|
| Files | `client/src/render/fogbow-model.ts` (rules, pure), `client/src/render/fogbow.ts` (one mesh), 3 `LIVEOPS` lines in `main.ts` |
| Geometry | GFX-RAINBOW's `bandGeometry()` (30–56° cone round the anti-solar point; rainbow.ts is not changed), scaled to stand 70 m away in the mist, so nearer ground and trees hide its foot. |
| Band `bowAt` | Gaussian main band centred at 39° (half-width 3.6°), tint ±1 across it: orange outside, blue inside. Supernumerary band at 32.6° (×0.28). Faded at the mesh edges 30–46°. |
| When `fogbowK` | `sunK`: the sun up (> −0.5°…2.5°) and low (full below 22°, gone by 38°). Fog: the full bow. Clear: the calm dawn mist, ×0.55, from sunrise to ~2.2 h after, cleared by wind > 0.55. Rain or storm: none (no sun). |
| Cost | 1 draw only while it shows (`mesh.visible`), additive, no depth write, 0 lights, 0 textures. |
| Off | `?fogbow=0`. `window.__tfFogbow` = {stats, force(k\|null)}. |

Shots (956×440, swiftshader): `docs/shots/liveops-fogbow-fog.png` and `-fog-2.png` (fog weather, sun ~14°, looking away from the sun).
- In both, the game's dawn sky panorama stays pink behind the bow. The fog weather (density 0.0032) whitens the far ground, not the sky, so the bow reads as a pale arc over a dawn sky.
- The dawn-mist variant (clear, calm) is ×0.55 and was too faint to see in my shot. The game's own wind also rose above the clearing limit during the shot.

Tests: `tests/liveops-fogbow.test.ts` (4).
