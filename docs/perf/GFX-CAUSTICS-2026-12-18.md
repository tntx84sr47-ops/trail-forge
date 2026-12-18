# GFX-CAUSTICS — sunlight nets on shallow beds (2026-12-18, LIVEOPS)

## What the player sees
On a clear day a moving net of bright wavy lines lies on the bed of the lake's shallow rim and of the v2 rivers. The
floor between the lines is a little darker. The net:
- runs with the wind;
- sharpens from the wet rim to about 1 m of water, then holds;
- fades deeper, where absorption and the water's own colour win;
- fades with distance, so the far water never shimmers.

There is no net at night, in rain, storm or fog, on Low quality, or with the battery saver. `?caustics=0` turns it off.

## Physics (client/src/render/caustics-model.ts)
- **Refraction:** a ray refracted by a facet with height gradient ∇h lands displaced by α·∇h, with α = D·(1 − 1/n) and n = 1.33.
- **Brightness:** the light on a bed patch scales with **1/|det(I + α·H)|**, where H is the Hessian of the surface height (the Jacobian of the ray map). This is the standard caustic law.
- **Surface:** six capillary-gravity ripples, λ ≈ 1.05–0.21 m, with ω² = g·k + (σ/ρ)·k³.
  - They spread round the wind; their steepness grows with the wind.
  - A slow warp of the coordinates breaks the lattice into irregular cells.
- **Focus cap:** past the first focus, one ray's 1/|J| would overcount folded light. So α is capped at the "just-focused" net of the ripples the pixel still resolves (longer ripples focus deeper).
  - The light keeps its mean (≈ 1.33 with bright lines on ~15% of the bed, test K2).
- **Pixel footprint:** a ripple fades when one pixel covers more than ~1/12 of its wavelength. The footprint comes from the frame's camera fov and drawing-buffer height (the phone renders at up to 2×).
- **Precision:** the coordinates are taken from an origin snapped near the player (256 m), so GPU floats stay precise.
  - The first river version took the current's direction from screen derivatives. A 0.001 rad jitter at x ≈ 1500 m shifts the phase by tens of radians, which read as speckle. Fixed, and guarded by test K5.

## Where (0 new draws)
- **Lake:** the bottom layer `caust` of the one lake overlay (GFX-LAKECOMP, `render/lake-overlay.ts`).
  - It sits under the banks, figures and wind layers.
  - The view ray is refracted down to the lake's own depth texture.
- **Rivers:** inside the GFX-RIVERMIRROR overlay.
  - The bed depth comes from its top-down bake (the river itself is not in the bake).
  - The net sits under the bank reflection.
  - It is weighted by the river's own opacity (rivers-mesh.ts `mix(.55, .9, centre)`), so it shows mostly near the banks.
- terrain.ts and world2/rivers-mesh.ts are untouched. The opt-in labs caustics of ChatGPT's render/gfx/runtime.ts (`?gfx=1`) are left as they are.

## Cost
Per near water pixel (< 48 m, 5–340 cm deep): 6 cos and a 2×2 determinant. Every other lake pixel leaves early, and there is no extra draw, texture or render pass.

## Shots (956×440 at DPR 2, SwiftShader; left on, right `?caustics=0`)
- `docs/shots/gfx-caustics-lake-ab.png`: the bed left of the jetty carries the wavy net.
- `docs/shots/gfx-caustics-river-ab.png`: a v2 river from its bank, with the net in the blue between the cloud reflections.
- `docs/shots/gfx-caustics-lake-956.png`: the whole frame.

Honest note: the net is clear at DPR 2 but fine. At DPR 1 (old phones, or dynamic resolution dropping) the footprint rule fades most of it on purpose, to avoid shimmer. Shadows are not taken into account: a bed under the jetty's shade still gets the net there.
