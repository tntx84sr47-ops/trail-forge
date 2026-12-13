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
