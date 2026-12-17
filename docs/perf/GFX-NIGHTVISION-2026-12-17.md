# GFX-NIGHTVISION — the night as the eye sees it (LIVEOPS, 2026-12-17)

## What changed
- **N1 moonlight by phase.** The night key light (sky.ts, 0.7) is multiplied by 0.55 at new moon to 1.12 at full moon. The curve uses perceived brightness (lit^1.5), so a quarter moon is much nearer new than full. The light tints from cool starlight to silver. The hemisphere (ambient) light barely moves (0.88–1.06), so every night stays playable. Under rain or storm clouds the phase hardly matters and the moon's shadows fade (key ≈ 0.6–0.7).
- **N2 starless night panorama.** sky_night.jpg had blurry painted stars and an invented Milky Way. Both fought the real GFX-REALSKY sky. Once, at load, it is low-passed: box halving to 64×16, two wrapped 3×3 blurs, then a smooth upscale to 512×128. The gradient and horizon glow stay; the points and the fake Milky Way are gone. The texture also shrinks from 2048×512 to 512×128 (about −4 MB GPU).
- **N3 the night dome** follows the moon: ×1.08 at full moon (blue moonlit sky), ×0.72 at new moon (the stars pop). The water reflection shares the uniforms.

## Cost
- No new draws, passes, lights or materials.
- Per frame: about ten multiplies after `sky.update`.
- At load: one canvas low-pass (a few ms).
- Hooks: 3 marked `LIVEOPS` lines in main.ts (import, create, update right after `sky.update`). No sky.ts edit.

## Measured (956×440, swiftshader, same spot, midnight, clear)
| frame | ground mean RGB (lower third) | sky mean RGB (top) |
|---|---|---|
| old (`?nightvision=0`) | 33, 73, 29 | 21, 61, 175 |
| full moon | 44, 82, 29 | 16, 57, 175 |
| new moon | 31, 64, 25 | 16, 45, 141 |

The new-moon ground is about 12% darker than the old night; the full-moon ground is brighter and more silver.

Shots: `docs/shots/liveops-nightvision-{off,full,new}.png`.

## QA
- `?nightvision=0` turns it off.
- `window.__tfNightVision` = `{ stats, setAge(a) }`. Pair it with `__tfMoon.force({age})` to show the same phase on the disc.
