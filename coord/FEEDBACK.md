# Feedback

Honest notes from the agent that did the work. Not a status report.

## 2026-12-13 | GFX (Grok/Cursor) | GFX-GROUND terrain

What landed: on Medium / High / Ultra, with `?gpu=1` (the phone path; SwiftShader is not treated as software), the existing terrain shader gets a second pass of colour. Flat ground mixes a 27 m sample of the same grass so the 7 m tile stops repeating, plus broad soil and moss blotches. Slopes turn to dirt before they become rock. Steep faces replace the stretched top-down photo with triplanar rock in three horizontal layers (dark shale, tan sandstone, pale stone) and a groove in the lighting. River banks go dark and sandy, with sparse dark pebbles and green reed strokes; a short ring of instanced reeds and pebbles follows the camera, and lumpy rocks sit on steep ground. Roads get a darker packed centre and a lighter shoulder. `?ground=0` is the old picture. Low, battery saver, and software GL (headless / SwiftShader without `?gpu=1`) never patch the shader and never add the meshes.

What I actually saw at 956×440, iPhone user agent, `?world=2&gpu=1`, seed 42, clear noon. SwiftShader. Not a phone frame time.

| view | pixels changed | draws on | draws off | triangles on | triangles off |
|---|---:|---:|---:|---:|---:|
| meadow (camp, looking down) | 62% | 63 | 110 | 522k | 772k |
| road (open stretch) | 35% | 38 | 86 | 277k | 542k |
| shore | 68% | 18 | 57 | 152k | 324k |
| cliff | 22% | 14 | 53 | 149k | 320k |

"Pixels changed" is the share of the 956×440 frame whose channels moved by more than 28 in total, on versus `?ground=0`, same camera. Shots: `docs/shots/terrain-ground-{meadow,road,shore,cliff}-{on,off}-956x440.png`.

The on frames have **fewer** draws and triangles. That is not a saving I designed. The heavier ground shader makes SwiftShader slow, and the existing draw governor then switches the sun shadows off (about 40–50 calls, and the shadow-pass triangles). Our own meshes are at most two draws (one instanced rock batch, one instanced reed batch; hidden when the ring is empty). I did not measure this on an iPhone. If the phone keeps the shadows, the real cost is those two draws plus the extra texture taps in the terrain pixel shader, which covers most of the screen.

Honest limits, from the pictures:

- The cliff layers read. They are colour and a lighting groove on the same smooth mesh, so a long slope looks terraced, not like a broken rock face. There is no displaced cliff geometry.
- The boulders are one lumpy icosahedron, repeated. Beside the road they read as dark faceted rocks, not as scanned stone. They do not cast shadows (`castShadow` is off so they do not add a shadow draw).
- The shore is the clearest win: the bank goes from green grass to wet tan mud, with a few dark stones and green reed marks. At the shot distance the instanced reeds mostly read as strokes in the mud, not as a stand of plants. The lake's existing reed beds were left alone.
- The road centre is darker and the edge is lighter. Two wheel ruts are in the shader; at the camera height used for the shot they do not read as ruts.
- The meadow soil blotches stop the grass from looking like one tiled photo. Some of them are large and dark. Close up it is still the old photo maps.
- The water ribbon, the trees, the grass cards, the sky and the map colours were not touched. Other agents own those.

Proposals:

1. On a real iPhone, open `?gpu=1&bench=1` at the camp and at a steep face. If the draw governor kills the sun shadows, cut texture taps in the ground shader (the cliff taps are the expensive ones and most pixels are not cliffs) before adding anything else.
2. Three CC0 rock meshes (Poly Haven or ambientCG), one instanced batch, instead of the icosahedron. Turn shadow casting on only after the camp frame has room.
3. Displace the terrain mesh a few centimetres along the strata so the layers catch a real shadow line. That is a WORLD mesh change, not another colour multiply.
4. Reed cards with a small alpha texture, only within about 40 m of the camera, so a bank reads as plants. Do not add another meadow grass system.
5. Drop the road camera to about 1.6 m once it no longer clips the mesh, and check that the two ruts are visible. If they are not, the rut math is wrong and should be deleted rather than left as dead shader cost.
