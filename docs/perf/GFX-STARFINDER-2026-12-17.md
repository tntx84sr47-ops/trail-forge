# GFX-STARFINDER — a kids' star atlas (LIVEOPS, 2026-12-17)

## What it does
- **S1 figures.** On a clear dark night, when the camera looks up (forward.y 0.1 → 0.3), the real constellation figures fade in as faint blue lines between the real GFX-REALSKY stars: the 22 major constellations and 24 well-known ones (IAU figures from d3-celestial, BSD-3). Each line stops 0.9° short of its stars, so the stars stay sharp points. In the normal play view (looking ahead) nothing shows.
- **S2 names in RU/EN** (the game's locale). Constellations are centred, in small capitals. The 24 brightest named stars and Polaris sit beside their star. Only labels on screen and above the horizon are drawn, at most 18, famous first, never overlapping. Near the right edge a name moves to the star's left.
- **S3 the pointer.** A dashed line runs from the Big Dipper's Dubhe to Polaris (about 5 Merak–Dubhe gaps, checked in tests), with «Polaris · North / Полярная · Север» in gold. This is the oldest way-finding trick: it shows kids where north is in the game world.
- **The sky turns** exactly as in nightsky.ts (skyMatrix and the season's sky), so the lines stay on their stars all night and all year.

## Cost
- 1 LineSegments draw (469 segments), only while the atlas shows. No lights.
- At most 18 DOM spans (pointer-events none, transform only, widths measured once).
- Data: 17.5 KB TS (6.6 KB gzip).
- Hooks: 3 marked `LIVEOPS` lines in main.ts.
- Turn it off with `?starfinder=0`. `window.__tfStarfinder` = `{ stats, force(k) }`.

## Shots (956×440, midnight, new moon)
- `docs/shots/liveops-starfinder-north.png` — Ursa Minor, Polaris · North, the pointer, Cepheus, Draco, Cygnus with Deneb, Vega.
- `docs/shots/liveops-starfinder-north-ru.png` — the same in Russian.
- `docs/shots/liveops-starfinder-south.png` — Scorpius with Antares, Libra, Virgo with Spica, Centaurus, Hydra over the Milky Way.
- `docs/shots/liveops-starfinder-level.png` — the normal view: no atlas (k = 0).

## Data
`node scripts/gen-constellations.mjs <d3-celestial/data> [maxRank=2] [maxStarMag=1.6]` → `client/src/render/data/constellations.ts`, with the BSD-3 notice. The d3 names contain thin and zero-width spaces; the generator normalises them.

## GFX-STARFINDER-2 — the planets (2026-12-17)
- Planet labels sit at the exact GFX-REALSKY positions, in a warm gold:
  - Venus as «evening star / вечерняя звезда» east of the sun, «morning star / утренняя звезда» west of it, with no label while lost in the sun's glare;
  - Jupiter, Saturn and Mars (Юпитер, Сатурн, Марс).
- The four entries are rebuilt each frame the atlas shows (the planets wander). There are no new draws or hooks.
- Shots: `docs/shots/liveops-starfinder-jupiter.png` (Jupiter in Scorpius over the Milky Way) and `docs/shots/liveops-starfinder-mars.png` (Mars in Cancer by Pollux).

## GFX-STARFINDER-3 — names hide behind hills (2026-12-17)
- Each on-screen label checks the terrain along its view ray: 7 `heightAt` samples from 25 to 600 m, cached per label for 0.4 s. A name behind a hill is dropped, and the next one in rank takes its place. Steep-up directions (> 30°) are never tested.
- The only hook change is that the existing STARFINDER line now passes `game.heightAt`.
- `stats.behindHills` counts the labels hidden this frame. In the Mars shot it is 4: «GEMINI» no longer floats over the hill.
