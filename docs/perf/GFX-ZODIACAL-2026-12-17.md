# GFX-ZODIACAL — the zodiacal light (LIVEOPS, 2026-12-17)

**What.** On a dark, clear, moonless night a faint pearly cone of light rises over the horizon where the sun is below it:
the evening cone in the west after astronomical twilight, the morning cone in the east before dawn. It lies along the
sun's own path (the game's ecliptic, sky.ts), is brightest and narrowest at its base, and fades and widens upward.
The world is at ~27° N, where the ecliptic stands steep, so it is a real sight there.

**Rules** (`client/src/render/zodiacal-model.ts`, pure, tested):
- `zodiK(tod, weather, illum)`: shown only in clear weather, past astronomical twilight (`darkK` ≥ 0.7). The moon is always
  above the horizon at night in this game, so its lit fraction decides: gone at `illum ≥ 0.35`.
- `coneAt(el, beta)`: brightness ∝ (25°/el)^1.5 along the path (8°–110° from the sun) × a Gaussian across it, with
  half-width 9° + 0.16·el.
- `ZODIACAL_GLSL zlCone(d, sunA)` is the same rule in the shader.

**Cost.** 1 draw: an additive BackSide partial sphere inside the far plane (no textures, `depthWrite false`, discard
below 0.0015). It is hidden on Low quality, in daylight, in any weather but clear, and when the moon is bright.
`?zodiacal=0` turns it off; `window.__tfZodiacal.force(k)` is for debugging.

**Seen.** `docs/shots/gfx-zodiacal-ab.png`: tod 0.19, new moon, looking east. On the left a soft pale cone rises above
the horizon left of centre; on the right is the same view with `?zodiacal=0`. It is subtle by design (as bright as the
Milky Way). The evening cone in the west was shot too, but at that angle the hills and the family hid its base.

**Tests.** `tests/liveops-zodiacal.test.ts` (5): only on dark/clear/moonless nights, the cone profile, the widening,
the path is the sun's, and the hook with GLSL safety.
