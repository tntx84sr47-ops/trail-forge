# GFX-LAKECOMP — one lake overlay (2026-12-18, LIVEOPS)

## What
GFX-CATSPAWS (wind patches), GFX-SHOREMIRROR (banks mirrored) and GFX-FIGUREMIRROR (people/animals/boats mirrored)
each drew their own full-lake mesh. That meant 3 extra draws, 3 vertex passes with the swell, and 3 blends on every lake
pixel, plus the shared work (lake depth, view vector, wind frame, gust patch, ripple normal) done three times.

Now `client/src/render/lake-overlay.ts` owns **one** mesh on the lake. It uses the lake's geometry, depth texture and
sky uniforms by reference; terrain.ts is untouched.
- Each module registers a **layer**: a GLSL function `vec4 xxLayer(LakeCtx c)` that returns its premultiplied colour,
  already in the output colour space, exactly what its own draw used to write.
- The shader fills `LakeCtx` once per pixel and then composes the layers in the old order (banks → figures → wind) with
  `acc = o + acc·(1 − o.a)`. The GPU blends `acc` once with One / OneMinusSrcAlpha.
- Premultiplied «over» is associative, so the picture is the same. This is proved in `tests/liveops-lakecomp.test.ts`
  L2 against three sequential blends over several frame colours.

The shoremirror bake moved onto the shared `render/bake-target.ts` (GFX-RIVERMIRROR's helper): about 100 lines less,
with one SKIP list and one compile warm-up. The figure mirror's pass runs from the overlay's onBeforeRender, still with
the frame's own camera.

## Numbers (SwiftShader, 956x440, lake view with all three layers on)
| | before | after |
|---|---|---|
| lake overlay draws | 3 (catspaws + shoremirror + figuremirror) | **1** (`__tfLakeOverlay.stats.draws`) |
| blends per lake pixel | 3 | 1 |
| ctx work per lake pixel (depth fetch, 2 cwNoise, cwPatch) | 3× | 1× |
| shader programs | 3 | 1 |

## Same picture
`docs/shots/gfx-lakecomp-banks-before-after.png` and `gfx-lakecomp-figures-before-after.png` show the same seed and
camera, top = before (main), bottom = after. The banks, the girl's and the reeds' reflections and the gust patches all
match; the only differences come from the animated water and the clock. Mean pixel difference is 4.8/255 and 8.8/255,
all of it in the moving water.

## Switches kept
`?catspaws=0`, `?shoremirror=0`, `?figuremirror=0` each turn off their own layer. Low quality and the battery saver
turn all of them off, so the mesh hides. main.ts is unchanged: no new hook lines.
