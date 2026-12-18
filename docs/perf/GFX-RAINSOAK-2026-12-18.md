# GFX-RAINSOAK — the world soaks in rain (2026-12-18, LIVEOPS)

## What the player sees
In rain and storm the world's things go darker and glossier, just as the ground already did:
- houses and roofs (a slate roof mirrors the sky);
- fences, troughs, bridges, boulders, logs and boats;
- tree bark and crowns.

The amount follows `fx.wet`, the ground's own soak / dry curve (render/wetness-model.ts). They soak in ~10 s and dry with the ground over 2–3 minutes after the rain, so right after a shower in the sun the roofs glisten. Fog only dampens them a little. Metal barely darkens.

## Rules (client/src/render/rainsoak-model.ts, pure)
- Albedo × (1 − 0.4·wet·porosity), with porosity = 1 − 0.85·metalness.
- Roughness × (1 − 0.55·wet·porosity), floored at 0.14 and never rougher than dry.
- Phong shininess × up to 4.
- What soaks: MeshStandard, Physical, Lambert and Phong materials that are opaque and do not glow. Characters (`char-*`) and animals (`motionParts`) are skipped, because GFX-48 and the horse coat own their wetness. The terrain soaks in its own shader, and the lake and water, sky and grass are skipped too.

## How (0 draws, 0 recompiles)
- Every 3 s while it is wet, a scene scan finds the materials. Seed 1 v2: ~230 materials, the scan takes 0.4–0.6 ms.
- Only their colour, roughness and shininess *values* change, and only when `fx.wet` moves by ≥ 0.01, so the shader programs stay the same. Dry and already dry, it costs nothing.
- If another system sets a colour or roughness meanwhile (a tint, a highlight), that value becomes the new dry base. A material shared with a figure is never touched.
- `?rainsoak=0` turns it off, and Low quality or the battery saver returns everything to dry. `window.__tfRainsoak` = {stats, wet(v)} (forcing the wetness for debugging).

## Shots (DPR 2, SwiftShader)
- `docs/shots/gfx-rainsoak-village-ab.png`: Lakeside village in the sun right after rain (forced wet = 1, left) against dry (right). The houses are darker and the slate roof gleams.
- `docs/shots/gfx-rainsoak-camp-ab.png`: the camp's trees, fence and trough, wet (left) and dry (right).
- `docs/shots/gfx-rainsoak-storm-956.png`: a real storm. Under the dark storm sky the difference is smaller, honestly. It shows most after the rain, when the sun comes back.

Honest notes:
- Things under a roof (inside a house or a shed) soak too, because shelter is not modelled.
- The trees' gloss is mild plastic-like specular on the low-poly crowns.
