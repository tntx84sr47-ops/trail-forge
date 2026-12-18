# GFX-FIGUREMIRROR — people and animals reflected in the lake (LIVEOPS, 2026-12-18)

**What.** Whoever stands at the water now has an upside-down reflection in the lake: the family, Adam, Jacqueline, other players, animals and boats. It starts a little below the feet when they stand on the bank, as it should. It is shaken by the ripples and the gust patches (GFX-CATSPAWS), and by the Fresnel law it is stronger at a grazing view. Together with GFX-SHOREMIRROR (the still land) the lake is now a full mirror.

**How.** A filtered planar reflection:
- **Mirrored camera.** In the lake overlay's `onBeforeRender`, so it uses the frame's own camera with no lag, a mirrored camera renders only render layer 5 to a target a third of the screen's size (at most 640 px wide). The camera follows three.js `Reflector` (MIT): reflected eye and target, and the oblique near plane at the water so nothing under it shows.
- **Which figures.** Every 1.2 s a scan puts the figures *near the water* on layer 5 (`char-*`, `boat-*`, `userData.motionParts`) and takes it off the others.
- **No shader compiles.** Every light also gets layer 5, so the light count, and so every material's program, stays as for the screen. The target is keyed like the screen (the GFX-SHOREMIRROR trick), so there are no compiles at all.
- **The overlay** (the lake's geometry and depth texture by reference; `terrain.ts` untouched) samples the target in screen space with the ripple shake.

**Cost.** Only while the camera is within 230 m of the lake and a figure stands at the water:
- 1 overlay draw;
- one extra pass with only the few figure draws (a scene traversal plus 2–10 draws) into a small target.

Hidden on Low and with the battery saver. `?figuremirror=0` turns it off; `window.__tfFiguremirror.stats` = {figures, near, renders, rt}.

**Seen** (956x440, SwiftShader):
- `docs/shots/gfx-figuremirror-ab.png`: a girl and the toddler on the bank. Left: on, their reflections in the water; right: `?figuremirror=0`.
- `gfx-figuremirror-on/off.png`: full frames.

**Limits.** The reeds and grass next to the figures are not mirrored (not figures); the far bank comes from GFX-SHOREMIRROR.

**Tests.** `tests/liveops-figuremirror.test.ts` (5).
