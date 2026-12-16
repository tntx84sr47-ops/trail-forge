# GFX-DRY-AIR — the dry season in the air (LIVEOPS, 2026-12-16)

**D1 dust devils.** On v2 worlds, over the steppe (GFX-STEPPE's `steppeGround`, read-only), in the dry season, in clear weather, in the hot hours (tod 0.38–0.67, strongest early afternoon), and with calm to moderate wind (a gale tears them apart), every 45 s each lane (High/Ultra 2, Medium 1, Low 0) may raise a dust devil.
- It rises 40–160 m from you on the first candidate spot that is steppe ground: 14–30 m tall, a 0.7 m foot opening to a 3.5–7 m loose top, spinning either way.
- The column leans downwind, wobbles, and drifts 1.5–3.5 m/s along the wind with a slow wander. A swirling dust skirt runs round its foot.
- It spins up in the first 20 % of a 25–45 s life and collapses over the last 25 %, top first.
- Drawing: 130/190/240 particles per devil rising up the column and recycling, soft tan puffs lit by the day.

**D2 thistledown.** In the dry season, by day, out of rain and storm, and in the open (the canopy layer's woods factor 0 → full, 1 → none), up to 24/40/60 seed tufts drift with the world wind (`windU`) around a point 8 m ahead of the camera, 0.4–5 m up, bobbing. They glow warm when the sun is behind them.

| | |
|---|---|
| draws | ≤ +2 (devils: 1 Points for both lanes; thistledown: 1 Points), only while active. Measured +2 (150→152) |
| lights / shadows | 0 / none |
| CPU | a plan per lane per 45 s (≤10 steppe tests); per frame: uniforms + 3 height lookups |
| off | `?dryair=0`; any exception → layer off (console `[dryair] disabled`) |
| QA | `window.__tfDryAir.stats` {devils, env, down, steppe, slot}; `window.__tfDryAir.force({x, z, h?, rTop?})` stands a full devil there |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-DRY-AIR` in `client/src/main.ts`. No sound.

## Shots (iPhone UA, `?gpu=1`, `world=2`, dry season, tod 0.5, same frame: hidden / shown)
- `docs/shots/liveops-dryair-devil-{off,on}-956x440.png` — a forced devil 60 m ahead over the steppe. The tan column widens toward the top; a few tufts of down float near the player.

What I saw: the column reads clearly as a dust whirl at this distance. The thistledown is subtle (a few white specks), as intended. Not checked on a real iPhone.

## Tests
`tests/liveops-dry-air.test.ts` (6): season / weather / hour / wind rules, deterministic bounded plans inside their slot, spots on the planned ring, the envelope, drift and funnel, thistledown rules, the budget, `?dryair=0` and wiring.
