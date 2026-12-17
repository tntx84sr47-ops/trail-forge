# GFX-RAINWATER — rain that lands (LIVEOPS, 2026-12-17)

Before: in rain the drops fell as streaks (`render/weather.ts`), and they landed with a ripple only on the lake (its own water shader in `render/terrain.ts` rings in rain) and in WORLD's road puddles (W103). Rivers, tarns and the open ground showed nothing where the drops landed.

**R1 raindrop rings on rivers and tarns.**
- A field of small, quick rings (0.36 m, 0.6 s, a bright crest with a dark trough, a dot at the moment of impact) dimples the water round the player.
- It is drawn as one 48 m patch, a 40×40 grid that follows the camera. Each vertex takes the water height from the 16 nearest GFX-MIST water sheets (an inverse-square blend), so the patch follows a river as it falls downstream. Where no water is near, the vertex is dropped.
- The ground above the water hides the rest by depth. The rings come from hash cells in the shader (two staggered layers).
- The lake is left to its own shader.

**R2 ground splashes.** Tiny crowns form where drops hit the ground in the forward half-ring 1.5–14 m from the camera: five droplets thrown up in an arc over a flat ring, 0.28 s each. On water they stand on its surface. Rate: up to 520/s in a storm, 0.6 of that in rain; ×0.65 on Medium, ×0.35 on Low. They are recycled in 160 sprite slots.

**R3 storm spray.** In a downpour (storm only; not on Low), 36 soft pale sprites of spray hug the ground and the water within 30 m. They drift with the wind, each living 5–9 s.

| | |
|---|---|
| draws | ≤ 2, only while it rains: the ring patch (when water is near) and the splash/spray sprites |
| lights / shadows | 0 / none |
| CPU | splashes: ≤ 40 spawns a frame (one `heightAt` each); the nearby sheets are re-picked every 4 m of camera movement |
| GPU | the patch vertex shader blends ≤ 16 sheets for 1 681 vertices; the fragment shader does two hash layers |
| off | `?rainwater=0`; an exception → layer off (console `[rainwater] disabled`) |
| QA | `window.__tfRainwater` {stats {k, level, splashes, sprays}, force(k \| null)} |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-RAINWATER` in `client/src/main.ts`.

## Shots
Setup: iPhone UA, `?gpu=1`, `world=2`, a slow reach of a river; eye 1.7 m over the bank via `__tf.camAt`. Each pair is the same frame with the layer hidden / shown.
- `docs/shots/liveops-rainwater-rain-{off,on}-956x440.png` — rain: rings dimpling the river, a splash crown on the bank.
- `docs/shots/liveops-rainwater-storm-{off,on}-956x440.png` — storm: denser rings and the spray haze over the far bank.

What I saw:
- The rings read on the water at 5–15 m and are faint further out; that is real, and they fade by design.
- The splashes are small, and their motion is what shows in play (not seen in stills).
- The spray is a subtle haze.

Not checked on a real iPhone.

## Tests
`tests/liveops-rainwater.test.ts` (5):
- weather, easing, rates and quality scaling;
- splash placement;
- the patch following a sloping river (the blend, no water away from it, tarns);
- the drop ring;
- `?rainwater=0`, the budget (≤ 2 draws, 0 lights, no GLSL reserved words), the lake left out, and the 3 marked hooks.
