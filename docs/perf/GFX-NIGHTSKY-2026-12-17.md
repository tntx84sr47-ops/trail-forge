# GFX-NIGHTSKY — a real starry night (LIVEOPS, 2026-12-17)

Before: the night sky was only the painted panorama `sky_night.jpg`, stretched over the dome, so its stars were soft, smeared blobs.

Now (World 1 and 2, every clear night):
- **N1 crisp stars**:
  - 4 200 point stars from a fixed catalogue with a real brightness spread (each magnitude fainter has ~2.8× as many stars), so a handful of bright stars stand out over a dust of faint ones.
  - Real colours from the B−V index: hot blue-white to cool orange.
  - Faint stars crowd toward the Milky Way.
  - They twinkle, steady overhead and strongly near the horizon, where the thick air also dims them.
- **N2 the Milky Way**: a soft band along the real galactic plane, brightest and warmest toward the galactic centre (high in the south late in the evening), with clumpy star clouds, the dark rift and dust lanes.
- **N3 the sky turns**:
  - The celestial sphere spins round the north pole (27° up, the latitude of a warm southern land) once a game day, so stars rise in the east like the sun.
  - At dusk the bright stars come out first.
  - The moon (up all night in this game) costs 0.6 magnitude and halves the Milky Way, and its glare hides faint stars near it.
  - Fog leaves only the brightest; there is nothing in rain or a storm.

Budget:
- 2 draws, only at night: `Points` (stars) and one additive sky shell (Milky Way). Both are depth-tested so hills and trees hide them; 0 lights.
- Low: the 1 400 brightest stars and no Milky Way.
- `?nightsky=0` turns it off.
- QA: `window.__tfNightsky.stats` / `.force({lim, milky})`.

Code:
- `client/src/render/nightsky-model.ts`: pure rules (catalogue, sky matrix, visibility).
- `client/src/render/nightsky.ts`: the render.
- 3 marked lines in `main.ts`.

Shots (same frame, off/on, 956x440, iPhone UA, `?gpu=1`, World 2 steppe):
- `docs/shots/liveops-nightsky-south-{off,on}-956x440.png`: tod 0.92, looking south, the Milky Way core;
- `docs/shots/liveops-nightsky-north-{off,on}-956x440.png`: midnight, looking north.

Tests: `tests/liveops-nightsky.test.ts` (5).

Not changed: the painted panorama stays (sky.ts), so its soft blobs still show under the crisp stars. Dimming its night texture is a suggestion for the sky's owner.

Not measured: real-device FPS. 4 200 points is ~1 % of the frame's vertex load, and the Milky Way shell is one additive full-sky pass at night only.
