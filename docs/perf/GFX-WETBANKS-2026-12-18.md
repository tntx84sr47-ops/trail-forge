# GFX-WETBANKS — wet river banks (2026-12-18, LIVEOPS)

## What the player sees
Along both banks of every v2 river and brook:
- **A darker damp strip at the waterline.** The ground stays damp up to the river's recent high water (14–32 cm above the water, fading out). This is clearly seen on earthen banks.
- **A narrow glossy lap.** It licks up and back every ~2.6 s and runs downstream along the bank; it is a little bigger in wind.
- **Rain:** in rain the whole bank darkens.

## How (1 draw)
- `client/src/render/wetbanks-model.ts` is pure:
  - `waterline` marches out from the river line over the carved ground (`createHeightContext(...).world2`, memoised) to where the ground rises above the local water surface, interpolating between samples;
  - `highWater` gives the damp band of recent high water;
  - `lapUp` gives the lap height from the wind.
- The swash, sheet and drying law is GFX-WETSHORE's (`WETSHORE_GLSL`).
- `client/src/render/wetbanks.ts` builds one strip mesh: 7 rows from 0.6 m under the water to 2.6 m up, per river point and side.
  - The strip breaks where the waterline jumps (mouths, piers).
  - It is drawn before the rivers (renderOrder 2.5 < 3) with polygon offset and premultiplied blending.
  - The sky colours come from the lake by reference.
- Seed 1: 3 rivers, 6146 vertices.
- rivers-mesh.ts, terrain.ts and world/** are untouched. It is off on Low and with the battery saver; `?wetbanks=0` turns it off; `window.__tfWetbanks.stats`.

## Shots (DPR 2, SwiftShader; left on, right off)
`docs/shots/gfx-wetbanks-ab.png`: the near earthen bank is darker and wet at the water, and the far bank's edge too. `docs/shots/gfx-wetbanks-956.png` is the whole frame.

Honest note: where the bank is grass, the dark band is subtle (a darker green). The lap is a motion effect and does not read in a still.
