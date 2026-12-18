# GFX-RAINSTEAM — steam after rain (LIVEOPS, 2026-12-18)

**What the player sees:** when the sun comes out on a soaked world, soft ragged wisps of steam rise from the roofs
near the camera, from the tops of the tree crowns and from the open ground round you. They drift downwind with a
little curl and fade, thickest right after the shower and gone as the ground dries (`fx.wet`). There is none in rain,
fog, under an overcast sky or at night.

**How:**
- `client/src/render/rainsteam-model.ts` (pure): numbers `RS2`, `steamK(wet, rain, day, sunY, weather)`, `wispAt`
  (the same rise, size and fade as the shader), `groundSpots` (a ring round the camera, fixed per 8 m cell, so the
  spots stay put while you walk), `hs`.
- `client/src/render/rainsteam.ts`: one instanced draw of camera-facing soft sprites timed in the vertex shader. They
  rise fast off the warm surface, then slow down, grow and drift with `windU`. Their colour is the sky tint plus the
  sun colour.
- Sources (rescanned every 2 s within 40 m):
  - Every 3rd roof cell, from the GFX-ROOFRAIN `roofOf` over the GFX-EAVEDRIPS `forNearBuildings`.
  - 3 points on each crown top, from the new `forNearCrowns`, which is exported from canopydrip.ts and now also
    drives GFX-CANOPYDRIP.
  - 70 ground spots.
- `client/src/main.ts`: 3 lines `// ==== LIVEOPS ==== GFX-RAINSTEAM`, after GFX-CANOPYDRIP.

**Cost:** 1 draw while steaming (0 otherwise). At Lakeside: 147 wisps, scan 0.6 ms every 2 s. It is off on Low and
battery saver, and with `?rainsteam=0`. Debug: `__tfRainsteam.stats`, `__tfRainsteam.k(v)` (forces the strength).

**Shots (seen, SwiftShader, forced k = 1, clear sky at 10:00):**
- `docs/shots/gfx-rainsteam-roofs-ab.png`: `?rainsteam=0` on the left, on to the right (DPR 2 crop). Steam over the
  slate ridge and the thatch.
- `docs/shots/gfx-rainsteam-wood-ab.png`: 956×440 in the wood west of the spawn. Faint wisps over the crowns and a
  few ground puffs.

**Honest notes:**
- Steam is white on white against a bright sky or pale sand. It reads against roofs, dark crowns and in low sun.
- The shots force the strength. In play it needs a real shower followed by clear sky, and it fades within a minute
  or two as `fx.wet` drops.
- No heat-haze distortion.
