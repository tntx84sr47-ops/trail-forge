# GFX-SUNRAYS — rays and mirage (LIVEOPS, 2026-12-17)

**K1 crepuscular rays.** When the sun is low (below ~13° up, and until ~7° below the horizon, so they carry on into GFX-TWILIGHT's blue hour), bright warm rays and blue-grey shadow rays fan across the sky from the sun's point. They fade within ~80° of the sun and with height. The pattern comes from two octaves of 1D noise round the sun and drifts very slowly; it changes from day to day (seed from `state.day`). After sunset the rays redden.

**K2 anticrepuscular rays.** The same rays converge again on the antisolar point, low over the opposite horizon, at half strength.
- The pattern is a function of the bearing round the sun only, and that bearing is constant along each great circle through the sun and the antisolar point.
- So a lit ray on the sun side meets its own continuation opposite, as in nature.

**K3 the mirage.** On hot dry-season afternoons (tod ~0.5–0.68, peak 0.58; weaker in the wet season; clear sky only), a thin shimmering band of bluish «water» lies on the far horizon, broken into pools. Its top quivers in the hot air and it hides the feet of distant things.
- The band is a ring 420 m out, laid on the sampled ground: 72 segments, re-sampled when the camera has moved 15 m.
- It is kept only where the ground there is about level with the camera's ground (≤ 7 m higher, not far below) and flat (≤ 3 m spread over ±25 m).
- It is depth-tested, so nearer ground and hills stay in front.

| | |
|---|---|
| draws | ≤ 2, each only while it has something to show: the ray shell (around sunrise/sunset) and the mirage ring (hot afternoons) |
| lights / shadows | 0 / none |
| CPU | 7 uniforms a frame; the mirage ring: 72 × 5 ground samples per 15 m of camera movement, only while the mirage is on |
| Low graphics | nothing |
| weather | rays: clear 1, fog 0.55, rain 0.25, storm 0; mirage: clear only |
| off | `?sunrays=0`; an exception → layer off (console `[sunrays] disabled`) |
| QA | `window.__tfSunrays` {stats {rays, anti, mirage, mirageSegs}, force({rays?, mirage?})} |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-SUNRAYS` in `client/src/main.ts`.

## Shots
Setup: iPhone UA, `?gpu=1`, `world=2` steppe, clear, dry season. Each pair is the same frame with the layer hidden / shown.
- `docs/shots/liveops-sunrays-dusk-{off,on}-956x440.png` — tod 0.755, facing the sunset point: a fan of pale rays rising from below the horizon into the blue-hour sky.
- `docs/shots/liveops-sunrays-anti-{off,on}-956x440.png` — tod 0.75, facing away: faint rays converging over the eastern horizon behind the moon.
- `docs/shots/liveops-sunrays-mirage-{off,on}-956x440.png` — tod 0.58: a thin bluish shimmering strip on the far flat horizon.

What I saw:
- The dusk fan is the strongest effect and reads at once.
- The antisolar rays are faint, as they should be.
- The mirage is thin and subtle in a still; its quiver is what catches the eye in motion (not seen in stills).

Not checked on a real iPhone.

## Tests
`tests/liveops-sunrays.test.ts` (5):
- the rays window, continuity and weather;
- the mirage window and the segment rules;
- the sun direction and the ray pattern;
- the GLSL pattern mirrors the model;
- `?sunrays=0`, the budget (≤ 2 draws, 0 lights, no GLSL reserved words) and the 3 marked hooks.
