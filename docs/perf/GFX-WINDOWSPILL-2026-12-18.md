# GFX-WINDOWSPILL — light from the windows (LIVEOPS, 2026-12-18)

**What the player sees:** at night every lit window of the houses near the camera glows past its frame with a soft
warm halo. The halo is wider in rain and fog, where the air scatters the light. Each window also throws a warm,
widening patch of light onto the ground in front of it, which fades with distance and is brighter on wet ground.
By day nothing is drawn.

**How:**
- `client/src/render/windowspill-model.ts` (pure): numbers `WS2`, `litK` (from the window material's own
  `emissiveIntensity`: 0.04 by day, 0.84–0.89 at night), `isWindowMat` (dark glass with a warm emissive, matching
  both the village-meshes WIN and the kit-model window), `panesOf` (merged boxes, 24 vertices indexed or 36 not:
  centre, size and the outward wall normal from the thin axis), `haloScale`, `patchGain`, `patchI`.
- `client/src/render/windowspill.ts`: the near-building scan (`forNearBuildings`, read-only). Each shown model's
  window meshes are read once, in the mesh's own frame (the house model may be turned inside its holder), and the
  panes go to world space.
- Two additive instanced draws, no real lights:
  - The halo: camera-facing, gone when seen from behind the wall.
  - The ground patch: a trapezoid along the wall normal at ground height, with a polygon offset.
- `client/src/main.ts`: 3 lines `// ==== LIVEOPS ==== GFX-WINDOWSPILL`, after GFX-RAINSTEAM.
- village-meshes.ts and the kit models are untouched.

**Cost:** 2 draws at night (0 by day). At Lakeside: 2 houses with windows, 8 panes, scan ≤ 0.3 ms every 2 s. It is
off on Low and battery saver, and with `?windowspill=0`. Debug: `__tfWindowspill.stats`, `__tfWindowspill.lit(v)`.

**Shots (seen, SwiftShader, Lakeside, time of day 0.9):**
- `docs/shots/gfx-windowspill-night-ab.png`: a clear night, `?windowspill=0` on the left, on to the right (DPR 2
  crop). Halos round the windows and warm patches on the ground.
- `docs/shots/gfx-windowspill-rain-night-ab.png`: rain at night, 956×440. Wider halos, and brighter patches on the
  wet ground.

**Honest notes:**
- The patch is flat at one ground height per window, so on a slope it can sink in at one end.
- The patch has no shadows: a fence or barrel in front of a window does not block it.
- Only buildings whose window material matches the dark-glass / warm-emissive rule light up. Other lanes' lit
  props (lanterns, ITEMS trade lights) are not touched.
