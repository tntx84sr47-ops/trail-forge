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

## 2026-12-13 | GFX (Grok/Cursor) | GFX-GROUND rocks, ledges, reeds

What landed, on top of the section above. Same gate: Medium / High / Ultra, phone path `?gpu=1`, off with `?ground=0`, Low / battery saver / software GL unchanged.

1. Three Poly Haven CC0 photoscans (`rock_09`, `rock_07`, `moon_rock_02`), each cut to 700 triangles with vertex colour, one `BatchedMesh`. Scale, yaw and tilt vary. They cast a shadow while the frame is under 132 draw calls. `shadow-keep` already drops the rock category first when the frame is over the cap.
2. Cliff strata are a vertex push along the horizontal normal, only once the face is steeper than about 33° and only within about 36 m. A long gentle hill is not stepped. The near grid is 4 m, so a shelf is one step of that mesh, not a painted line. Steep faces within that range also get three triplanar rock taps. The meadow, the road and the bank do not: no extra noise, no extra texture read. Colour there reuses the noise and the road/river distances the terrain shader already computed.
3. River banks within 40 m get crossed alpha cards (green stems, brown cattail head), four per clump, with the existing wind sway. The lake's own reed beds are untouched.
4. The two wheel-rut lines, and the per-vertex road-distance texture fetch that was tried to make them geometric, are gone. They did not read from 1.6 m through the grass, and the fetch was expensive. The darker packed centre and the lighter shoulder stay. The road camera is 1.6 m above the ground.

What I measured at 956×440, iPhone user agent, `?world=2&gpu=1`, seed 42, clear noon, SwiftShader. Not a phone frame time. Sun shadows stayed on in every shot.

| view | pixels changed | draws on | draws off | triangles on | triangles off |
|---|---:|---:|---:|---:|---:|
| meadow (camp) | 57% | 114 | 112 | 786k | 776k |
| road (1.6 m eye) | 28% | 89 | 88 | 544k | 540k |
| shore | 74% | 85 | 82 | 450k | 433k |
| cliff | 22% | 58 | 57 | 338k | 322k |

The on side adds 1–3 draws (the rock batch and, at the bank, the reed batch), including their shadow draw. Shore reeds in that shot: 26. Cliff boulders: 22. Three rock meshes loaded. Shots overwritten in `docs/shots/terrain-ground-{meadow,road,shore,cliff}-{on,off}-956x440.png`.

How the shadows stayed on. The third-person camp rig is already about 150 draws before this work, and on SwiftShader a frame is far slower than the 18 ms the shadow hold requires (the meter sat at its 100 ms cap even with `?ground=0`). Waiting on that rig while the rock files loaded let the draw governor turn every sun shadow off for the session. Pinning the camp camera (about 112 draws) before the load keeps the sun. The shader cut is what makes that camera affordable: the previous ground block sampled extra textures on almost every ground pixel, and that was enough to lose the shadows even at this view.

Still weak:

- The cliff shelves are real, and they catch a shadow line, but the 4 m grid can only show a few broad steps. They are not a photoscanned cliff. Past about 36 m the face is smooth again. A slope under about 33° is left alone, on purpose.
- Up close the 700-triangle scans are faceted. Three silhouettes will repeat along a long face.
- The rocks cast a shadow in these shots because the frame had room (114 draws at the camp meadow). The ordinary third-person camp, standing behind the family, is still over the 146 cap on its own. This change does not fix that, and SwiftShader cannot prove the 18 ms hold. A real iPhone is still the measurement.
- Some cattails stand in the water. The bank test allows a foot 25 cm below the surface.
- Wheel ruts are not visible, because they were removed. The road reads as a darker packed strip, not as two grooves.
- The meadow colour is a tint of the existing photos, not a new soil scan. Close up, the tile of those photos is still there.

Proposals:

1. On an iPhone, `?gpu=1&bench=1` at the third-person camp. If the frame is under 18 ms, the existing shadow hold should keep the sun even at ~150 draws. If it is not, the 146 cap is a LEAD decision, not another ground shader.
2. A 1 m strip of vertices on steep faces only, so a cliff can have more than one shelf per 4 m. That is a WORLD mesh change.
3. A fourth CC0 silhouette in the same batch if the three start to repeat. Do not add a second draw.
4. Reject a reed whose feet are under the river surface.
5. If wheel ruts are wanted back, they need a decal or a rut in the road mesh. Do not put a road-distance texture fetch in the terrain vertex shader.

## 2026-12-13 | GFX (Grok/Cursor) | GFX-GROUND finer rock, ruts, camp draws

What landed, on top of the two sections above. Same gate: Medium and up, `?gpu=1`, `?ground=0` off, Low / battery saver / software GL unchanged.

1. Cliff. The big shelves are still a vertex push, only above about 33° and only within 36 m. Finer layers are a lighting groove on every steep face (including past 36 m) plus a parallax shift of the rock texture within 36 m. Past 36 m the same strata continue with one rock tap, not three, so a distant cliff does not go smooth and the camp meadow does not pay for triplanar fills.
2. Boulders. Six CC0 scans instead of three (`rock_09`, `rock_07`, `moon_rock_02`, `rock_01`, `rock_04`, `boulder_01`). Each has a 2000-triangle mesh used within 28 m and a ~320-triangle mesh farther out, still one batched draw. North-facing, upward faces pick up a moss tint (world north is −Z, the same convention as the building baker).
3. Roads. Two dark strips sit in the wheel paths, built along the dirt-road centreline, so they read from 1.6 m as a pair of tracks. The packed centre stays darker, the shoulder turns from grass to dirt with a ragged edge, and a few stones sit on that shoulder. Heel-shaped stamps darken footpaths. No per-vertex texture read.
4. Camp draws. While the player is at the home camp, shadows stay on the family, the tent, the trees and horses. Small casters (resource nodes, undergrowth, grass, signposts, the rock batch unless the frame is already under 130) drop their shadow. The ordinary third-person camera measured 130 draws with the sun still on.

956×440, iPhone user agent, `?world=2&gpu=1`, seed 42, clear noon, SwiftShader. Not a phone frame time. Sun shadows were on in the third-person camp and in every shot.

Third-person camp, ground on: 130 draws, 718k triangles, shadows on. That view was over 146 before, and the governor then turned every sun shadow off.

| view | pixels changed | draws on | draws off | triangles on | triangles off |
|---|---:|---:|---:|---:|---:|
| meadow | 59% | 91 | 111 | 670k | 779k |
| road (1.6 m) | 43% | 68 | 86 | 433k | 542k |
| shore | 76% | 63 | 81 | 358k | 434k |
| cliff | 26% | 40 | 56 | 232k | 322k |

The on side has fewer draws because the camp shadow trim is active (the player is standing at camp for these cameras too). `?ground=0` does not trim. Shadows stayed on both sides. Shots: `docs/shots/terrain-ground-{meadow,road,shore,cliff}-{on,off}-956x440.png`.

Still weak:

- The fine cliff layers are a normal and a parallax shift. The mesh itself is still a 4 m grid, so the geometric shelf is one big step. Past 36 m there is no displacement, only the texture.
- Two thousand triangles is smoother than three hundred, and a boulder in the middle distance is still angular. Six shapes will repeat on a long slope. Moss only shows on the north side; a view from the south is bare rock.
- The wheel tracks are dark strips laid on the road, not a groove cut into the terrain. Grass blades still cross them, and a join can show where two strips meet. They are visible as a pair, which the painted lines were not.
- The camp is under 146 because small things lost their shadows. The family, tent and trees still cast. SwiftShader frames stay at the shadow meter's 100 ms cap, so this does not prove the phone holds 55 fps.
- Some cattails can still stand in the water.

Proposals:

1. On an iPhone, `?gpu=1&bench=1` at the third-person camp. 130 draws with these shadows is the number to compare.
2. A 1 m strip of vertices on steep faces, so the big shelf is not the only real geometry.
3. Cut the wheel tracks into the road surface when a road ribbon exists, and stop the grass cards on that strip.
4. One more silhouette if six start to repeat. Keep it in the same batch.
5. Do not place a reed whose feet are under the river surface.

## 2026-12-13 | GFX (Grok/Cursor) | GFX-GROUND grooves, shelves, blend

What landed. Same gate as before: Medium and up, `?gpu=1`, `?ground=0` off, Low / battery saver / software GL unchanged.

1. Wheel ruts are a channel mesh: two lips and a dark floor, laid along the dirt-road centreline, so from 1.6 m they read as a pair of grooves. Grass blades whose feet fall in those grooves are scaled out of the captured grass buffer, so the sector cull does not grow them back. The crown of the road can still have grass.
2. Steep ground within about 14 m gets extra shelf meshes, several along a face, sunk into the slope. The 4 m terrain grid still cannot hold a fine step by itself. The lighting groove and the rock texture, including past 36 m, stay.
3. Boulder normals are smoothed on load, a fine grain breaks the flat facets, and each instance gets its own hue and value. Moss uses shade, height above the water, and the north side together, not north alone.
4. A reed is not placed when the water there is deeper than about 10 cm, or when its feet would be under the river surface. Covered by a unit test.
5. Grass, dirt, sand and rock are mixed by a height cut (the highest weight wins, the others fade across a band) instead of a single smooth threshold.

Third-person camp, ground on: 130 draws, 711k triangles, shadows on. Still under 146.

| view | pixels changed | draws on | draws off | triangles on | triangles off |
|---|---:|---:|---:|---:|---:|
| meadow | 61% | 91 | 112 | 665k | 772k |
| road (1.6 m) | 41% | 67 | 88 | 433k | 541k |
| shore | 75% | 63 | 82 | 354k | 432k |
| cliff | 36% | 41 | 57 | 232k | 321k |

Sun shadows were on both ways. The on side draws less because the camp shadow trim from the previous stage is still active. Shots: `docs/shots/terrain-ground-{meadow,road,shore,cliff}-{on,off}-956x440.png`. SwiftShader, not a phone frame time.

Still weak:

- The groove is a mesh laid on the road, not a dent in the terrain vertices. The lips catch the light, so a groove can read as a rib as well as a trench. Grass on the crown is intentional.
- Shelf boxes can sit a little proud of the painted face, because they do not share vertices with the 4 m grid. They are rock-coloured and only on steep dry ground.
- Smoothed normals and a grain do not turn a 2000-triangle scan into a soft stone. Six shapes still repeat.
- A reed may stand in a few centimetres of water on the bank. It does not stand in the channel.
- The height blend is algebraic. It is not a scanned height map, so a boundary can still look soft rather than like real soil creeping over stone.

Proposals:

1. iPhone `?gpu=1&bench=1` at the third-person camp. 130 draws with shadows is the number.
2. When WORLD next touches the graded grid, a 1 m band on steep faces would let the shelves be the terrain itself.
3. Cut the wheel channel into a road ribbon and keep the grass mask.
4. One more silhouette in the same batch if six repeat at the cliff.
5. A real height map for the grass/dirt/rock blend, one channel, only within 20 m.
