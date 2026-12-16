# GFX-CANOPY — light in the woods (LIVEOPS, 2026-12-16)

**C1 sunbeams.** In the morning and evening (sun height 0.05–0.72), in clear or misty weather, up to 7 soft warm light shafts (high; 4 medium, 9 ultra, none on low) stand in the gaps between neighbouring crowns around the camera. Each shaft follows the real sun direction (the shadow-casting DirectionalLight), so its foot lands exactly in the gap. Axial billboard: it turns round its own ray to face the camera. They are brighter when you look toward the sun, fade near (2.5–8 m) and far (30–46 m), are weak in rain, gone in storms and at night, and slightly stronger in fog.

**C2 falling leaves.** In the woods (woods factor from the trees within 12 m: 2 trees → 0, 9 → 1) leaves spiral down from 7.5 m in a 10 m ring centred 9 m ahead of the camera (where the follow camera looks). Mostly yellow / orange, some green and brown. They tumble (the ellipse squashes) and drift with the wind; more in wind and storms. 0–140 per tier, cut-out (opaque, no sorting).

| | |
|---|---|
| draws | +2 (shafts: 1 instanced mesh; leaves: 1 Points). Measured +2 (154→156, 197→199 …) |
| lights / shadows | 0 / none (castShadow=false) |
| CPU | tree scan every ~1 s or after 4 m: 0.1–0.5 ms (swiftshader); per frame only uniforms |
| source | the `tree-colliders` instances (v1 + v2, one per standing tree; felled = zero scale) |
| off | `?canopy=0`; any exception → layer off (console `[canopy] disabled`) |
| stats | `window.__tfCanopy` {woods, trees, shafts, shaftK, leaves, ms} |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-CANOPY` in `client/src/main.ts` (import, create after contactAO, update next to contactAO.update).

## Shots (iPhone UA, `?gpu=1`, world 1, same frame: canopy hidden / shown)
- `docs/shots/liveops-canopy-morning-{off,on}-956x440.png` — tod 0.3, looking along the wood toward the low sun: beams stand among the crowns in the haze.
- `docs/shots/liveops-canopy-evening-{off,on}-956x440.png` — tod 0.72: warm patches where the beams hit the ground beside the player.

Seen by me in those shots: the beams read clearly in the morning; the evening ground spots are subtle; the leaves are small but visible (difference image), not dominant. Not checked on a real iPhone.

## Tests
`tests/liveops-canopy.test.ts` (7): sun/weather window, woods factor, gap picking, shaft geometry (lands in its gap), leaf fall, budget tiers and `?canopy=0`, wiring (2 draws, 0 lights, 3 marked hooks).
