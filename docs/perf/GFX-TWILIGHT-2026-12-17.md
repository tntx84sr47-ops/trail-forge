# GFX-TWILIGHT — the blue hour (LIVEOPS, 2026-12-17)

Before: `render/sky.ts` read the sun height clamped at 0, so its golden «dusk» weight was 0 from sun height sin 0.03 down, and the sky snapped from the sunset palette to deep starry night at tod ≈ 0.75 (and back at 0.25).

**T1 civil twilight.**
- Palette (fog, sun/fill light colour, hemisphere colours, sky gradient): `skyTwilightDusk` holds the golden weight 0.55 at the moment of sunset. It hands over to sky.ts' own curve by sin 0.08 (~5° up, no step). Below the horizon it eases to night at sin 0.3 depth (curve k^1.5).
- Panoramas: they keep their own weights. The sunset panorama has a painted sun, which must not show after sunset. The sun glow stays on the old weight too, so there is no golden halo around the moon.
- The wash (on the twilight shell): over the night panorama a deep blue overhead, lavender low, warm toward the sunset point. Stars fade under it. It eases in from sunset and follows the same curve to night.

**T2 the Earth's shadow + the Belt of Venus.**
- Opposite the sun, a blue-grey band rises from the horizon as the sun sinks: top at sin 0.015 + 1.4·depth.
- A rosy band sits right above it.
- It is there from just before sunset (sun ~3° up) to ~10° below. Dawn mirrors dusk.

**T3 the afterglow.** A low warm arch over the sunset point. It is redder and lower as the sun sinks, and gone at ~11° depth.

| | |
|---|---|
| draws | +1 only during twilight (one BackSide sphere cap, radius min(1540, far·0.96), beyond the far mountain rings, depth-tested) |
| lights / shadows | 0 / none (T1 only recolours the existing sky lights) |
| CPU | 6 uniforms per frame |
| Low graphics | no change at all (T1 hook returns sky.ts weight, no shell) |
| weather | clear 1, fog 0.3, rain/storm 0 for T1 wash/T2/T3 |
| off | `?twilight=0` = sky exactly as before; an exception → shell off (console `[twilight] disabled`) |
| QA | `window.__tfTwilight` {off, wash, belt, glow, top} |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-TWILIGHT` in `client/src/main.ts`, 3 in `client/src/render/sky.ts` (import, dusk carried before the palette mix, dusk restored after it).

## Shots (iPhone UA, `?gpu=1`, `world=2` steppe, clear, dry; `?twilight=0` vs new, same camera)
- `docs/shots/liveops-twilight-dusk-{off,on}-956x440.png` — tod 0.755, looking at the sunset point. Off: deep starry night. On: a lavender-blue sky with a warm horizon, and the last light on the far hills.
- `docs/shots/liveops-twilight-belt-{off,on}-956x440.png` — tod 0.765, looking away from the sun. On: a grey shadow band over the horizon with the rosy belt above it, the moon in a blue sky.
- `docs/shots/liveops-twilight-dawn-{off,on}-956x440.png` — tod 0.245, before sunrise: a pink-peach horizon under a fading night.

What I saw: the change is big and reads as real twilight. The far hills turn cream from the golden fog, which reads as the last light but may be a little bright. The owner should judge. Not checked on a real iPhone.

## Tests
`tests/liveops-twilight.test.ts` (5):
- T1 palette and wash continuity (no step per 0.0005 tod), unchanged by day, night after the twilight;
- shadow rise, belt and afterglow windows;
- sun azimuth;
- `?twilight=0`, budget (1 draw, 0 lights, no GLSL reserved words);
- marked hooks in main.ts and sky.ts.
