# GFX-SHOREMIRROR — the banks mirrored in the lake (LIVEOPS, 2026-12-18)

**What.** The lake used to mirror only the sky. Now it also mirrors the land round it: the far bank, the grass, the hills behind it, the piers and the trees, as a soft coloured band under the far shore. By the Fresnel law it is strongest looking across the lake at a grazing angle and faint looking down. Ripples blur it, more in wind and rain and most in the gust patches (GFX-CATSPAWS). At night the band darkens with the light.

**How.**
1. **Bake.** One top-down orthographic render of a 600 m square round the lake to a 384² colour + depth target. The depth gives the height of whatever stands there (ground, trees, piers, houses); the colour is what the screen would show.
   - **Hidden during the bake:** the sky, the water, people, light effects (any transparent material that does not write depth) and the low ground cover. At 1.56 m texels, grass and reeds would read as speckled posts.
   - **When:** only near the lake in clear daylight, and again at most every 90 s, right after a frame so it never shows.
2. **March.** Each lake pixel follows its reflected ray over the height field in 24 steps (dense near the water, up to 420 m). It keeps the bank's skyline, so the mirrored edge is soft (~0.23° plus the ripple tilt) rather than hit-or-miss per pixel.
3. **Ripples.** Sub-pixel ripples average out with distance (the tilt falls as 1/(1 + d/35 m)), so far water doesn't sparkle into noise.

**Cost on the phone.**
- **Draws:** 1 overlay draw on the lake (its geometry, depth texture and swell by reference, as GFX-CATSPAWS; `terrain.ts` untouched).
- **Bake:** about a frame's worth of draws for the area, once and then at most every 90 s near the lake. SwiftShader: first bake ~320 ms, later 5–25 ms (CPU side).
- **No second compile of the scene.** Rendering to a target would normally build every material again without tone mapping. The bake target is marked like an XR target, so three keys the programs exactly as for the screen. Its colour is then stored as the encoded bytes and decoded in our shader, without tone mapping again.
- **Shader warm-up.** Materials the player's camera has not drawn yet are compiled with `renderer.compileAsync` (parallel) before the first bake.
- Hidden on Low and with the battery saver. `?shoremirror=0` turns it off; `window.__tfShoremirror` = {stats, bake(), dump()} for debugging.

**Seen** (956x440, SwiftShader):
- `docs/shots/gfx-shoremirror-ab.png`: tod 0.42, real wind. Top: on, with the green bank mirrored along the far shore; bottom: `?shoremirror=0`.
- `gfx-shoremirror-on/off.png`: full frames.
- `gfx-shoremirror-bake.png`: the bake itself.

**Limits.** Things lower than ~1.5 m are not in the bake. Reflections of people and animals are not drawn. The bake holds the moment's light, scaled to the current daylight.

**Tests.** `tests/liveops-shoremirror.test.ts` (5).
