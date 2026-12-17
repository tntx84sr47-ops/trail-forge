# GFX-STORMBOLTS — the lightning you see (LIVEOPS, 2026-12-17)

Before: a storm strike (the game's `lightning` fx event, every 5–14 s in a storm) gave only the sky flash (`render/weather.ts` `strike()`) and the thunder sound. No channel was drawn. Now each strike also draws one, at the same moment.

**B1 cloud-to-ground.**
- The channel comes down from the cloud base (120–170 m over the ground) to the ground. It zig-zags in 26 steps, with 4–7 branches leaving it downward and smaller forks off them. All branches stop in the air.
- The look: a white core in a violet glow, and a soft glow where it meets the ground.
- The timing follows the flash envelope the weather already uses:
  - the first stroke lights the whole tree;
  - in the flicker gap it goes dark;
  - the restrike runs along the main channel only;
  - a faint violet afterimage fades over 0.35 s.

**B2 spider lightning.** About 30 % of strikes are instead a cloud-to-cloud crawl: 160–300 m long, along the cloud base, with side forks, twice as far out so it sits in view.

**Where.** The game strikes 25–80 m from the player. The channel is drawn on the same bearing but 3× as far, within 150–320 m, never next to the family. The thunder, the flash and the bolt still come together.

| | |
|---|---|
| draws | +1 only while a bolt is lit (≈ 1 s per strike; one instanced ribbon, ≤ 221 segments) |
| lights / shadows | 0 / none (the existing flash lights the scene) |
| CPU | one bolt generated per strike (every 5–14 s in a storm); the brightness is set in onBeforeRender, no per-frame hook |
| off | `?stormbolts=0`; an exception → layer off (console `[stormbolts] disabled`) |
| QA | `window.__tfStormBolts` {stats {strikes, spiders, segs, lit}, force({bearing?, spider?, hold?})} (hold = freeze at that many seconds after the strike) |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-STORMBOLTS` in `client/src/main.ts` (import, create, and the event handler next to the other `handle(ev)` calls).

## Shots
Setup: iPhone UA, `?gpu=1`, `world=2` steppe, storm. The strike is forced on the view bearing and frozen at the first stroke; each pair is the same frame with the layer hidden / shown.
- `docs/shots/liveops-stormbolts-day-{off,on}-956x440.png` — tod 0.5: a forked bolt to the ground on the horizon, with the glow at its foot.
- `docs/shots/liveops-stormbolts-dusk-{off,on}-956x440.png` — tod 0.8, the same in the dark.
- `docs/shots/liveops-stormbolts-spider-{off,on}-956x440.png` — a spider crawling along the cloud base.

What I saw:
- The bolts read at once and look right in the stormy panorama.
- The top of a ground bolt leaves the frame upward, since the cloud base is high at 150 m; that is how close lightning looks.
- The flicker and restrikes are not visible in stills.

Not checked on a real iPhone.

## Tests
`tests/liveops-stormbolts.test.ts` (5):
- the bearing and distance rules;
- a ground bolt (connected main channel from the cloud base to the ground, deterministic, thin branches);
- spiders (high in the air, their share of strikes);
- the light envelope (the first stroke with branches, the gap, the restrike on the main channel, the afterimage);
- `?stormbolts=0`, the budget (1 draw, 0 lights, no GLSL reserved words), the wiring to the existing `lightning` event and the 3 marked hooks.
