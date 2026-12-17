# GFX-FAR-SHOWERS — rain on the horizon (LIVEOPS, 2026-12-16)

**F1.** In the wet season, while it is not raining here (clear sky; none in fog, rain or storm), each lane (High/Ultra 3, Medium 2, Low 1) may start a distant shower every 4 minutes (chance 0.7). A shower lives 150–330 s, growing and dying over 40 s each.
- Placement: a patch of a 650 m shell round the camera, 9–22° wide, from just under the horizon (the hills and haze swallow its foot) up to a cloud base 6–10° up, with the cloud 6° above that.
- The cloud: a heaped, rounded cumulus with noise bumps, a flat ragged base, sunlit tops and a dark underside.
- The rain: a leaning column of grey falling streaks under it, its edges wavering, denser and thinner sheets drifting.
- Colours come from the live fog colour (blue-greyed), so it sits in the same haze as the land; at low sun the tops warm up.
- Showers drift across the sky with the cross wind (a shower ~10 km out: at most a few degrees a minute).
- When rain begins here the curtains fade out over ~8 s: the rain has arrived.

**F2.** At night in the wet season, a live shower now and then (Poisson, 4/min) flashes from inside, silently: a 0.35 s double pulse lighting the cloud and, more faintly, the rain (heat lightning, «зарница»).

| | |
|---|---|
| draws | +1 while any shower is up (1 instanced mesh, 3 lanes) |
| lights / shadows | 0 / none |
| CPU | 3 instance updates per frame, a plan per lane per 4 min |
| off | `?farshowers=0`; any exception → layer off (console `[farshowers] disabled`) |
| QA | `window.__tfFarShowers.stats` {showers, k, flashes, slot}; `window.__tfFarShowers.force({az, width?, base?, flash?})` (flash = held at its peak) |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-FAR-SHOWERS` in `client/src/main.ts`. No sound (silent, as heat lightning is).

## Shots (iPhone UA, `?gpu=1`, `world=2` steppe for an open horizon, wet season, same frame: hidden / shown)
- `docs/shots/liveops-farshowers-day-{off,on}-956x440.png` — tod 0.45: a blue-grey shower with rain streaks over the far hills.
- `docs/shots/liveops-farshowers-evening-on-956x440.png` — tod 0.7: the shower against the sunset.
- `docs/shots/liveops-farshowers-night-{off,flash-on}-956x440.png` — tod 0.92: invisible in the dark until the flash lights it from inside.

What I saw: by day it reads as a distant shower: a rounded cloud with grey streaks under it, the foot behind the hills. At night only the flash shows it. The cloud is soft-edged while the game's own clouds are outlined cartoons: at that distance it reads as haze, not a style clash, but the owner should judge. Not checked on a real iPhone.

## Tests
`tests/liveops-far-showers.test.ts` (5): season / weather rules, deterministic bounded plans, fade and cross-wind drift, the flash pulse and night, `?farshowers=0`, the budget, wiring and the GLSL reserved word guard.
