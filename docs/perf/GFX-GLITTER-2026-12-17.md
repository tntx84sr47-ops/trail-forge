# GFX-GLITTER — the sun road and the moon road (LIVEOPS, 2026-12-17)

Before: open water had only the lake shader's tight point glint under the sun / moon.

Now, on the family lake and on rivers and pools:
- **G1 the sun road.** A low sun lays a long, narrow, glittering gold-white road across the water, from under the sun to the viewer's feet. A high sun gives a broad sparkling pool instead.
  - It is computed, not painted. For each point of water the shader finds the facet tilt that would mirror the sun into the eye (the half vector) and weighs it with the Cox–Munk slope statistics (σ² = 0.003 + 0.00512·U, U = wind speed) and Fresnel. So the road's length and width come out right for any sun height and viewpoint.
  - Each little patch of water flashes on its own, and wave crests drift across the road. Far off, it melts into one glow.
- **G2 the moon road.** At night the moon lays a silver road, as bright as its phase (GFX-MOON). A new moon has none.
- **G3 wind.** The game's wind sets U (1.5–10 m/s): calm water gives a narrow bright road, a breeze a wider and more broken one. Rain or a storm: none (cloud hides the source); fog: faint.

How it is drawn:
- One additive fan mesh (24×72 cells) from the camera toward the sun / moon, out to 260 m.
- Its vertices lie on the water: the lake's level inside its bound, else the nearby river / pool sheets (the same blend as GFX-RAINWATER).
- A 128² mask of the lake's real outline keeps it off the beaches.
- A small polygon offset and a lift that grows with distance keep it from vanishing in the water's own depth at grazing angles.
- Depth-tested, so banks and reeds hide it.
- 0 lights; none on Low; `?glitter=0` turns it off.
- QA: `window.__tfGlitter.stats` / `.force({k, wind})`.

Code:
- `client/src/render/glitter-model.ts`: the pure physics and rules.
- `client/src/render/glitter.ts`: the render.
- 3 marked lines in `main.ts`.

Shots (same frame, off/on, 956x440, iPhone UA, `?gpu=1`, the family lake):
- `docs/shots/liveops-glitter-sun-{off,on}-956x440.png`: tod 0.725, the low evening sun;
- `docs/shots/liveops-glitter-moon-{off,on}-956x440.png`: tod 0.79, a full moon low in the east.

Tests: `tests/liveops-glitter.test.ts` (6).

Not seen: river glitter in a shot (the sheet path is the one GFX-RAINWATER verified on rivers). Real-device FPS is not measured. The cost is 1 800 vertices with a 24-sheet loop and a cheap fragment pass over the water in the fan.
