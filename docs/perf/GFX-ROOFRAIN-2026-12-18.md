# GFX-ROOFRAIN — rain on the roofs (LIVEOPS, 2026-12-18)

**What the player sees:**
- **R1:** in rain and storm, tiny droplets bounce in crowns on every roof near the camera (slate, thatch, player
  roofs). Each impact point wanders inside its 45 cm cell, so the roof sparkles all over instead of at fixed spots.
  In hard rain a faint spray haze hangs over the roofs.
- **R2:** under each eave the ground gets a darker, soaked drip-line strip. It comes with the rain and outlasts the
  ground's own soak (it fades when `fx.wet` drops below ~0.25).

**How:**
- `client/src/render/roofrain-model.ts` (pure): numbers `RR`, `burstPeriod`, `hazeK`, `dripLineK`, `roofGrid`,
  `dropletAt` (the same crown as the shader), `hash1`, `isRoof`.
- `client/src/render/roofrain.ts` holds two instanced draws:
  - Bursts: one instance per droplet (4 per roof cell), timed in the vertex shader.
  - Haze and drip-line patches: camera-facing soft sprites over every 7th roof cell, and flat soft patches on the
    ground at the GFX-EAVEDRIPS eave points.
- The roofs are sampled once per shown building model (grid rays down onto its own meshes), cached, and rescanned
  every 2 s within 45 m.
- `client/src/render/eavedrips.ts` now exports its near-building scan (`forNearBuildings`, `levelBox`, `eavesOf`) for
  both effects to share.
- Fix in GFX-EAVEDRIPS: the splash ring used `smoothstep(1., .75, r)`. Reversed edges are undefined in GLSL (the
  drip-line patch drew nothing on SwiftShader until this was fixed), so it is now `1. - smoothstep(.75, 1., r)`.
  Test O5 forbids the reversed form in both files.
- `client/src/main.ts`: 3 lines `// ==== LIVEOPS ==== GFX-ROOFRAIN`, after GFX-EAVEDRIPS.
- builds.ts and village-meshes.ts are untouched.

**Cost:** 2 draws in rain (0 when dry; 1 after rain, for the drip lines only). Lakeside has 3 houses: 228 roof cells,
912 droplets, 34 haze sprites and 110 drip-line patches. The scan takes 0.1–0.3 ms. It is off on Low and battery
saver, and with `?roofrain=0`. Debug: `__tfRoofrain.stats`, `__tfRoofrain.rain(v)`.

**Shots (seen, SwiftShader, DPR 2 crops):**
- `docs/shots/gfx-roofrain-roofs-ab.png`: storm, `?roofrain=0` on the left, on to the right. Sparkles on the slate and
  thatch roofs, and a faint haze over the slate.
- `docs/shots/gfx-roofrain-dripline-ab.png`: the dark soaked strip in front of the slate house's eave.
- `docs/shots/gfx-roofrain-storm-956.png`: 956×440 at eye level.

**Honest notes:**
- The roof sparkle is fine-grained: about 2 px droplets at 10 m on DPR 2, and barely visible at DPR 1 or far away.
- The haze is faint on purpose, because a strong one hides the roofs.
- The drip line sits right at the wall base under short overhangs, so fences and grass hide part of it at eye level.
- There are no gutters, downpipes or puddle pools.
