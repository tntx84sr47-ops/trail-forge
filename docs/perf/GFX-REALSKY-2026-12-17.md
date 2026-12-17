# GFX-REALSKY — the real stars and the planets (LIVEOPS, 2026-12-17)

Before: GFX-NIGHTSKY drew a seeded star catalogue. It had the right brightness spread and colours, but no real constellations.

Now:
- **R1 the real sky.**
  - The 2 851 naked-eye stars brighter than magnitude 5.5 sit at their true positions, with their true brightness and colours: Betelgeuse orange, Rigel and Vega blue-white, Sirius the brightest.
  - The data is Hipparcos-derived, from d3-celestial `data/stars.6.json`, BSD-3. It is packed by `scripts/gen-real-stars.mjs` into `client/src/render/data/real-stars.ts`: 58 KB, 25 KB gzip, with the licence notice. There is no runtime download.
  - A faint seeded fill below 5.5 (most of it along the Milky Way) keeps the dark-sky "dust" up to 4 200 points.
  - Orion, the Big Dipper, Cassiopeia and Scorpius stand where they really are from 27° N. They turn round Polaris, 27° above the north. The Milky Way band (same frame) runs through Cygnus–Sagittarius and past Orion as in the real sky.
  - Checked on screen: Betelgeuse, Bellatrix, the belt, Saiph, Rigel, Sirius and Aldebaran project exactly onto drawn stars.
- **The season's sky.** The stars rise a little earlier each night over the game year (12 game days: a wet and a dry season of `SEASON_DAYS`). So the wet "summer" nights show the Milky Way's bright core in the south, and the dry "winter" nights show Orion high in the south (as in Florida).
- **R2 the planets** (one extra 4-point draw, steady: planets do not twinkle):
  - Venus is the brilliant evening star, low in the west after sunset, for half of its 48-game-day cycle. For the other half it is the morning star in the east before dawn. Near the sun it is lost in the glare.
  - It is the first point to come out at dusk.
  - Jupiter, Saturn and reddish Mars wander slowly along the ecliptic among the stars.
- **Look.**
  - Brightness hierarchy: faint stars fainter, bright ones larger with a soft glow, so the constellations stand out.
  - Each point has a core and a glow that reach zero at the sprite edge (no square sprites).
  - Daylight limit −6: nothing by day, not even Venus.

Budget:
- 3 draws at night (stars, Milky Way, planets); 0 lights. Low: the 1 400 brightest real stars, no Milky Way.
- `?realsky=0` gives back the seeded sky; `?nightsky=0` turns the whole night sky off.

Shots (same frame, off/on, 956x440, iPhone UA, `?gpu=1`):
- `docs/shots/liveops-realsky-orion-{off,on}-956x440.png`: a dry-season night, tod 0.92, looking south at Orion and Sirius by the Milky Way;
- `docs/shots/liveops-realsky-venus-{off,on}-956x440.png`: dusk, tod 0.775, looking west at Venus.

Tests:
- `tests/liveops-realsky.test.ts` (5);
- `tests/liveops-nightsky.test.ts` updated: 3 draws.

Still there: the painted panorama `sky_night.jpg` (sky.ts) shows its soft blurred blobs under the real stars. Dimming its night texture is for the sky's owner.
