# GFX-METEORS — shooting stars (LIVEOPS, 2026-12-16)

On clear nights (night factor ≥ 0.5 from the game clock: sun more than ~3–12° below the horizon; none in rain, storm or fog) meteors fall at a game rate:
- 2.2 per minute in the wet season and 5.5 per minute in the dry (shower) season, with Poisson gaps.
- For comparison, a real sporadic rate is ~0.1/min, which nobody would ever see in a game night.

| | |
|---|---|
| path | a great-circle arc on a 600 m shell round the camera (the sky dome is 900 m), starting ≥12° up |
| radiant | each night picks a radiant 35–70° up; every streak starts 15–60° from it and runs straight away from it, so one night's meteors share a direction as in a real shower |
| plain meteor | 8–24° long, 0.35–1.1 s, a thin blue-white ribbon brightest at the head, the tail fading over the last 45 % of the path behind it, a small flare near the end |
| fireball (5 %) | 17–34°, 1.8–3.2 s, wider, green-white, a strong flare at 78 %, then a faint green train glowing on the whole path for ~2.5 s |
| depth | trees and hills hide streaks (depth test, no depth write) |

| | |
|---|---|
| draws | +1 only while one is in the sky (1 instanced mesh, 3 slots); 0 otherwise |
| lights / shadows | 0 / none |
| CPU | uniforms per frame; a plan per meteor |
| off | `?meteors=0`; any exception → layer off (console `[meteors] disabled`) |
| QA | `window.__tfMeteors.stats` {night, rate, live, seen, fireballs}; `window.__tfMeteors.force({az, el, fire?, dur?, u?})` |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-METEORS` in `client/src/main.ts`. No sound (meteors are silent).

## Shots (iPhone UA, `?gpu=1`, world 1, tod 0.9, same frame: hidden / shown)
- `docs/shots/liveops-meteors-off-956x440.png` / `liveops-meteors-streak-on-956x440.png` — a forced streak above the camp, 70 % along its path.
- `docs/shots/liveops-meteors-fireball-on-956x440.png` — a forced fireball at 80 % (just before its flare).

What I saw: the streak reads as a thin bright line with a fading tail, about 60 px long at this angle. The fireball is wider and brighter. A natural (unforced) meteor fell within 30 s of night with `season = 'dry'`. Not checked on a real iPhone.

## Tests
`tests/liveops-meteors.test.ts` (6): night / weather / season rate, exponential gaps, plans (start height, away from the radiant, lengths, durations, fireball share), the radiant geometry, the light curve, `?meteors=0` and wiring.
