# GFX-NIGHTCLOUDS — moonlit clouds at night (LIVEOPS, 2026-12-17)

## Why
sky.ts hides its painted cloud cards once the sun is low (day < 0.12). Every night was therefore perfectly cloudless, which looked artificial next to the real stars (GFX-REALSKY) and the moon phases (GFX-MOON).

## What
- **C1 the deck.** One sky shell sits in front of the stars and the Milky Way, behind the hills (depth-tested, no depth write). It carries drifting clouds from a tileable 128² fbm noise texture: 2 taps, projected on a flat deck, so the clouds crowd towards the horizon in perspective. They fade out at the horizon. The wind (`state.wind`) drives the drift from the west.
- **C2 the weather.** Sky coverage is 0.26 on a clear night, 0.5 in fog, 0.82 in rain and 0.92 in a storm. The threshold is the noise quantile, so the covered share matches for any seed (tested).
- **C3 the light.**
  - New moon: dark silhouettes that blot out the stars.
  - Full moon: moonlit grey, with thick cores darker, and a soft glow where thin cloud lets the moon through.
  - Rain and storm: darker clouds and less moonlight (×0.58 / ×0.42).
  - Just after sunset: a rose twilight tint as the painted day clouds fade out.
- **C4 over the moon.** The moon's disc dims by the cloud density in its direction (the same noise on the CPU), down to 12%.
- **Cost.** 1 draw at night (0 by day), 2 texture taps per sky pixel. Off on Low.
- **Hooks.** 3 marked `LIVEOPS` lines in main.ts. The update runs after `moon.update` and takes `moon.stats.illum`.
- **QA.** `?nightclouds=0` turns it off. `window.__tfNightclouds` = `{ stats, force({cover, drift}) }`.

## Shots (956×440, same spot and view)
| file | what |
|---|---|
| `liveops-nightclouds-off.png` | the old cloudless night (`?nightclouds=0`, new moon) |
| `liveops-nightclouds-new.png` | new moon: dark silhouettes hide the stars |
| `liveops-nightclouds-full.png` | full moon: moonlit grey clouds |
| `liveops-nightclouds-moon.png` | coverage 0.75: the moon in a gap with glowing thin cloud |
| `liveops-nightclouds-rain.png` | rain: dark overcast, the moon dimmed to ~0.5 behind it |
| `liveops-nightclouds-dusk.png` | just after sunset: rose clouds |
