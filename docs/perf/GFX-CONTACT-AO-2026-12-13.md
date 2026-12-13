# GFX-CONTACT-AO — contact shade and far tree shadows for the phone (2026-12-13, LIVEOPS claude4-b)

## Problem
On the iPhone path there is no SSAO (the composer is off on mobileUa), and the sun shadow camera covers only ±28 m
(sky.ts). Beyond that line trees, rocks and resource nodes had no contact darkening and no sun shadow at all.

## Change
New `client/src/render/contact-ao.ts` (three) + `contact-ao-model.ts` (pure, root-tested); 3 marked
`// ==== LIVEOPS ==== GFX-CONTACT-AO` lines in `main.ts` (import, create, per-frame update). `?contactao=0` = off;
`window.__tfContactAO` = {spots, sun, sunK, sources, refreshes, ms}.

- **One instanced draw** of soft elliptical decals with multiply blending (`DstColor × src`, no lights, no change to
  other materials), aligned to the terrain slope. They ride at grass height (0.3 m): on a meadow the terrain is
  hidden by blades, and a decal ON the ground shaded almost nothing (tried first and measured: barely visible).
- **Contact shade** under the nearest ≤384 grounded objects within 90 m: `tree-colliders` (one instance per standing
  tree, near and far; impostors are skipped so nothing is shaded twice), `glb-rocks`, `resource-nodes:tree|stone`.
  Darkest under the object, no rim; fades out 55→85 m where fog takes over.
- **Far sun shadow** for trees (≤192): offset away from the sun by crown height / tan(elevation) (capped at 6 m),
  stretched along that direction, fading in from 20 m (inside the ±28 m shadow map, so there is no gap). Strength
  follows the light: none at dusk or night, 0.5 at noon. When there is no shadow map at all (Low, or the governor
  switched it off), the near trees get it too.
- Re-picked about once a second or after 6 m of camera movement: 0.3–2 ms of JS on SwiftShader, 0 per frame otherwise.
  A try/catch switches the layer off instead of taking the game loop down.

## Measured (iPhone UA + `?gpu=1`, High, same frame on/off)
- +1 draw call; ~210 contact + ~147 sun decals at the v1 camp, 104 + 56 in v2.
- 2–8 % of pixels change at the camp views.
- Not seen on a real iPhone.

## Shots (viewed)
`docs/shots/liveops-contact-ao-off-956x440.png` / `-on-`: the same frame at tod 0.62 (afternoon). The far pines get
soft shadows on the grass, and the ground under trees and rocks darkens.

## OSS
- N8AO (MIT) — screen-space AO pass: REJECT for the phone (needs the composer + a depth/normal pass; the phone path has none).
- three `DecalGeometry` (MIT, three/examples) — projects per-mesh decals: READ; one geometry per decal and a
  projection per refresh is too much for ~350 decals; a flat instanced quad does the job in one draw.
