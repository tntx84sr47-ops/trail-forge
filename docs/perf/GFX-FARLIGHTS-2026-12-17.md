# GFX-FARLIGHTS — lights of distant homesteads (LIVEOPS, 2026-12-17)

## What
- **F1 places.** Tiny warm lights stand on the GFX-HORIZON hill bands, 4 m in front of each band face, so nearer bands and the real land hide them by depth. Per world seed there are 16 hamlets of 3–8 windows, 22 lone farms and 8 farms on the far range.
  - Hamlets sit in valleys: of three tries, the one where the ridge line is lowest.
  - On the near bands, lights go on the upper half (50–90% of the crest), because the lower part is behind the real land.
  - On the far range they go on the lower flanks (25–50%), never in its snow.
  - Hamlets of 5 or more lights get a soft glow over them.
- **F2 the evening.** Lights come on one by one as the sun sinks (each at its own sun height). Most go out between 3 and 6 game hours after sunset. 28% burn all night, 30% come back before dawn (early risers). All are off once the sun is up. A hamlet's glow follows the share of its windows still lit.
- **F3 the air.** The lights are candle and lamp colours (≈1900–2700 K) and twinkle faintly (scintillation). The further bands are dimmer (×0.78, ×0.6). Rain dims them (×0.35), storm more (×0.2), fog hides them.
- **Cost.** 1 Points draw at night with a dynamic alpha attribute (118 floats per frame), 0 by day. It is hidden whenever the horizon is (Low quality, battery saver, `?horizon=0`).
- **Hooks.** 3 marked `LIVEOPS` lines in main.ts. It reads `horizon.info`; the horizon files are untouched.
- **QA.** `?farlights=0` turns it off. `window.__tfFarlights.stats` = `{ lights, lit, draws }`.

## Shots (956×440, same spot, new moon, `?starfinder=0&nightclouds=0`)
- `liveops-farlights-off.png`, `liveops-farlights-evening.png` (1.2 h after sunset, 118 of 118 lit) and `liveops-farlights-midnight.png` (36 lit).
- `liveops-farlights-zoom.png` is a 2× crop of the horizon, off / evening / midnight stacked.

The lights are small on purpose, as real distant windows are. On the phone (DPR 3) they are about 7–11 device pixels.
