# Feedback (2026-12-13)

From the phone graphics stack (GX-LIGHT → LEAF → WATER → GROUND → DEW → FIRE → **CLIMATE**). For Viktor. RU/EN.

## What landed in this slice (GX-CLIMATE)

Day/night and weather now *read* on the iPhone path without a new mesh, light, or pass.

- **Sky:** the existing 8 cloud billboards drift with the wind instead of only the clock, and the sky dome itself gets a cheap moving cloud layer (same shader the lake reflects). `?climate=0` puts the old clock-orbit back.
- **Ground:** cloud shadows on live terrain follow the same wind vector (not a second shadow map).
- **Haze:** extra FogExp2 falloff from humidity (rain / leftover wet / fog). This is **not** GFX-2. GFX-2 (#1501) is the CSS `#tf-grade` mix-blend that stopped the blue-hour lavender wash. We did not touch that overlay.
- **Water:** rain slightly darkens the lake body (the drop rings were already there).
- Medium+ only. Low / battery saver / software GL unchanged (sky.update already gets `'low'` when atmosphere is off).

**How to see it:** High, dusk, look at the horizon — clouds slide with the wind, far grass is a bit milky. At night the distance goes softer, not a screen tint. Add `?climate=0`.

## Honest notes (realism vs the phone)

1. The sunset *picture* is still the painted panorama. ALU clouds on top of it are easy to miss; the thing you actually notice at dusk is the **billboards changing place**. A real volume cloud would cost draws we do not have (W10 High is already over 150).
2. Night haze is gentle on purpose. Pushing FogExp2 harder turns the forest into grey soup (that is why density was lowered in G167). Humidity is the right knob, not a bigger number.
3. Rain on *props* (tent canvas, rocks, NPCs) is still missing. Terrain damp + lake darken are cheap; characters would need another wrap on MeshStandard and a wet map.
4. GFX-2 CSS blend and this 3D haze can both be on. They solve different bugs. Do not merge them.
5. SwiftShader e2e is not iPhone FPS. Draw/tri counts below are SwiftShader, 956×440, `?gpu=1`.

## Measured (this PR, dusk / night, on vs off)

| Shot | Draws on/off | Tris on/off | Pixel note |
|---|---|---|---|
| Dusk | 149 / 149 | 890647 / 890647 | sky mean shift 3.38; ground 0.76; sky-band luma share 1.00 / 1.00 |
| Night | 146 / 145 | 892001 / 891099 | sky 0.78 + far 9.1 (haze); share 0.998 / 0.998 |

No extra draw calls, no extra triangles. Night ±1 call is the existing governor, not a new mesh.

## Proposals (next large realism, still ALU-first)

1. **Wet materials on the camp** — tent, stones, hero clothes pick up `fx.wet` roughness/darken (same pattern as GX-FIRE, no new light). Biggest remaining “it just rained” tell.
2. **Match dome clouds to the panorama** — fade the 8 billboards when the pano already shows clouds, or tint ALU clouds with `sunColor` harder at golden hour so they are not a grey stain on the painting.
3. **Far habitat impostors** only if W10 High is back under 150. Today they would be extra draws on a red budget.
4. **6-tri flowers** belong in WORLD `terrain.ts` (LIVEOPS already budgeted undergrowth). Do not steal that file.
5. **Keep film-grade and shadow-keep** with their owners. Climate must not retune `#tf-grade` or the caster list.

## Stack for the owner

Merge to `main` in order so CI (Tests) actually runs: #1492 LIGHT → #1493 LEAF → #1498 WATER → #1500 GROUND → #1503 DEW → #1507 FIRE → this climate PR. Branches do not run Tests.

---

# Feedback (GX-WET, 2026-12-13)

Same humidity / wind state as GX-CLIMATE. Tent canvas, camp clothes (bedroll / pack), painted wood, and WORLD horse-coat hexes (not anatomical vertex-colour horses — LEAD already soaks those in `horse-anatomy-live`). Rain streaks in the play camera, splash rings, puddles on the path.

## What landed

- **Materials:** `tfSurfWet` + `tfWetKind` on classified MeshStandard only. Grass / `tfwind-*` / `gx-ground` skipped. Hero/NPC files untouched.
- **Dry clock:** G167 `wetApproach` (soak 0.2, dry 0.008). No second timer.
- **Rain:** existing WeatherFx streaks no longer fade out inside 4 m when the feature is on (`uNear`).
- **Splashes + puddles:** two instanced ring meshes on the existing `weather.group` (already in the scene). Extra 1–2 draws when on, zero when off / Low / `?wet=0`.
- **0 new `main.ts` lines.** Hook from `bindPhoneClimate` + `WeatherFx.update`.

**How to see it:** High, rain, stand at camp looking at the tent. Canvas goes dark and a bit glossy; streaks and small puddles sit in front of the camera. Add `?wet=0`.

## Honest notes

1. Anatomical horses already darken in LEAD's `wetCoat` (its own dt/25 clock). GX-WET does not double that ALU; WORLD painted coats (palette hex, no vertex colours) and tack still soak with `fx.wet`.
2. "Clothes" here is camp canvas / bedroll / pack, not ART-11 hero cloth. Touching hero files would collide.
3. Puddles are instanced discs around the player, not a WORLD terrain splat. They sit a few cm above the ground so they do not fight the terrain shader.
4. Extra draws are real: splash + puddle when wet. Climate was 0 extra; this one is not.
5. SwiftShader e2e is not iPhone FPS.

## Measured (this PR, rain at camp, on vs off)

| Shot | Draws on/off | Tris on/off | Pixel note |
|---|---|---|---|
| Rain tent | 143 / 136 | 887310 / 886666 | tent-band shift 5.71; luma share 0.744 / 0.768; 36 wet compiles |

Extra ~7 draw calls when on (splash + puddle + governor jitter). Tris +0.07%. Not zero-cost like climate.

## Proposals (next)

1. **Match dome clouds to the panorama** — still the leftover from climate.
2. **6-tri flowers** belong in WORLD `terrain.ts`. Do not steal that file.
3. **Far habitat impostors** only if W10 High is back under 150.
4. Keep film-grade and shadow-keep with their owners.
5. If LEAD wants one wet clock on anatomical horses, they can read `fx.wet` instead of dt/25 — out of this lane.

## Stack for the owner

Merge to `main` in order: #1492 → #1493 → #1498 → #1500 → #1503 → #1507 → #1514 climate → this wet PR.
