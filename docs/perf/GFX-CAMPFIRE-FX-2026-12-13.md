# GFX-CAMPFIRE-FX — a living home campfire (2026-12-13, LIVEOPS claude4-b)

Every family starts at the home camp, and the campfire in front of the tent is the first thing the camera sees.
Until now it was a 6-sided orange cone (`MeshBasicMaterial`) and four grey spheres stacked above it as "smoke".

## What changed
New `client/src/render/campfire-fx.ts` (three) + `campfire-fx-model.ts` (pure, root-tested); 2 marked
`// ==== LIVEOPS ====` lines in `render/camp.ts`. `?firefx=0` restores the old fire.

| Part | How | Draws |
|---|---|---|
| Flame | 4 tongues (body, left, right, hot core) as cylindrical billboards in ONE geometry; fragment shader: 3-octave value noise scrolling up, cone profile cut by noise into tongues, heat ramp deep red → orange → yellow → white core, additive, tone-mapped like every material | 1 |
| Embers | 42 GPU-animated Points: rise 1.6–3 m, swirl, blink, die; size in metres (`uPx` from the drawing buffer) | 1 |
| Smoke | 16 soft rotating noise puffs, rise 3.8 m, grow 0.4 → 2.1 m, drift with a slow wind; grey by day, dark and fire-lit at its base at night (brightness from the sun's intensity) | 1 |
| Char logs | 4-log star, near-black vertex-coloured bark, `MeshStandardMaterial` (lit, fogged, keeps the global atmosphere patch) with an injected emissive glow on the inner ends that breathes | 1 |

All animation is in the shaders; per frame the CPU writes three shared uniforms in `onBeforeRender`.
The flame keeps the name `flame`, so `main.ts` still drives the point-light flicker and the screen glow from it.

**Fire-pit clearance.** A `habitat:bunchgrass` tuft grew straight out of the flames (0.42 m from the centre; also in
the old look). `habitat-budget.ts` (LIVEOPS, the HabitatArtView rebuild hook) now has bare-ground circles; the
campfire registers its pit (r 0.95 m). Probe after: no habitat plant within 1 m of the fire.

## Cost (iPhone path: iPhone UA + `?gpu=1`, High, same camera, fire visible vs `visible=false` in one frame)
| | close (2.4 m) | mid (3.8 m) |
|---|---|---|
| old fire | 5–7 calls, 468–564 tris | 4–6 calls, 288–384 tris |
| new fire | 6 calls, 592 tris | 5 calls, 412 tris |

Draw-neutral (the logs' shadow-pass call was switched off: tiny and glowing). Overdraw: at most 4 additive
cards over the flame's screen area, 2 × 3-octave noise per fragment. Not measured on a real iPhone — please
look at the camp at night with `?bench=1`.

## Shots (956x440, iPhone path, own camera, viewed)
- `docs/shots/liveops-campfire-fx-night-before-956x440.png` / `-night-after-` — same camera, night.
- `docs/shots/liveops-campfire-fx-day-after-956x440.png`, `-day-mid-after-` — day, close and mid.

## OSS
- mattatz/THREE.Fire (MIT) — raymarched volumetric fire: READ (one raymarch per pixel of a box is too heavy for the phone; our cards copy the idea of a noise-cut flame).
- three-nebula (MIT) — CPU particle engine: REJECT (per-frame CPU work and a dependency for 58 particles).
- In-repo `public/assets/fx/fx_campfire_flame.png`, `g4_flame_8x8.png` (SET8 art) — REJECT for this fire (posterised flipbook, reads as a sticker up close); kept for their own uses.
