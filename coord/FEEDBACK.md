# Feedback

Short notes from the sessions, for the owner. Newest at the bottom.

## 2026-12-13 — GROK, far habitat billboards (GX-BB)

The change does what it was asked to do. High was dropping every habitat plant past about 8 m because a sapling is 318 triangles and bunchgrass is 63, and the cap is 60,000. Those plants are back as two-triangle cards from 8 m to 18 m, in one instanced batch. On the phone path in the forest the numbers were: 470 cards standing in for 114,374 mesh triangles, draw calls 75 to 76, triangles 296,344 to 297,284. About a fifth of the 956×440 frame changed, the new pixels are green, and the sky did not move. Low, battery saver, software rendering, and `?bb=0` are unchanged. The hook is at the end of `wire.ts`, not in `main.ts`, so it does not fight phone-light, film grade, or shadow-keep.

Honest limits. The cards are not the near plants. A far sapling reads as a round crown, and at the 8 m line you can see the mesh stop and the card start. That is the right trade for the triangle budget, and it is not yet one continuous forest. The first screenshot, taken from inside the near plants, hid the win. The shot that shows it looks across the ring from above that near band. The first GPU run also failed for a dull reason: a standard material does not declare a UV varying unless it has a texture, so the card shader did not compile. A compile check before the browser would have caught it.

What would reach the goal faster:

1. **Next graphics change, and it is unclaimed:** the camp flowers are 1,050 spheres (`SphereGeometry` 0.08 with 5×4 segments, about 32 triangles, a flat orange `MeshBasicMaterial`). That is the 33.6k triangle slice measured on the phone path, and they still look like balls. Replace them with a 6-triangle blossom on the batch that already exists. Leave film grade (#1489) and shadow-keep alone; both are claimed.
2. **One phone-graphics list, one writer on `main.ts` at a time.** Phone-light, film grade, and shadow-keep all hook that file. Land the film grade on top of phone-light, this ring, and the kept shadows, then judge one 956×440 shot on a phone. Parallel hooks in `main.ts` are the slow part.
3. **Bake the card from the real plant.** `client/src/render/impostors.ts` already renders a mesh into a tile for trees. Do that once for the 12 habitat kinds and keep the single instanced batch. Hand-drawn crowns will not match the near sapling. No new library.
4. **Realistic world map:** `map-v2.ts` paints regions with its own flat fills (forest `#8fb27f`, meadow `#d7d79a`) while the ground under the player is a 4-layer splat. One shared region colour, used by the map fill and the terrain tint, makes the map look like the place the player is standing in. A second map renderer does not.
5. **Realism is a measured frame.** Every graphics change should publish draw calls and triangles both ways on `?gpu=1` at 956×440, and the share of pixels that moved. The phone High frame is still far over the 200k triangle lite budget. After the flowers, the next slices are the hero's near art in the play camera (about 43k) and the two anatomical horses (46.6k each). A new post pass before those is the wrong order.
6. **Shorter loop.** `check:fast` plus the one GPU spec while the shader is changing. The full vitest run (here 1,376 files, 4,789 tests, about 6 minutes) once, at the PR.

## 2026-12-13 — GROK, baked habitat cards and one region colour (GX-ATLAS)

The bake does the thing the lollipops could not. Photographing the 12 real meshes, the way far trees are photographed, and putting that photo on the same two-triangle card removes the round crowns. On the phone path the atlas and the hand-drawn cards are the same budget: 76 draws and 297,324 triangles either way, and 18% of the frame changes. The sky does not. The ground tint numbers did not move, so the world underfoot is the same forest; the map now takes its fill from that tint. Forest on the map is `#91a563` instead of the old `#8fb27f`, and 15.7% of the map canvas is that colour. The two map shots differ by 28% of the frame.

Honest limits. A card is still a photo facing the camera, not the mesh. A plant seen edge-on at 8 m can still pop, because only the front was baked. Past 18 m the patch ends and the ground is bare again; that edge is the budget, not a seam in the plants. The map fill is the tint plus rock, dirt and sand. It is the same hue family as the ground, not a photograph of the lit grass, which the shader also brightens. `?mapcolour=0` and `?bbatlas=0` are there so the old pictures stay comparable.

What would reach the goal faster from here:

1. Leave the camp flower spheres to the wildflower agent. They are still the biggest unclaimed look-and-triangle slice (about 33.6k, flat orange balls).
2. Land the claimed film grade on phone-light, these cards and the kept shadows, then one phone shot of all four together. Do not start another pass before that shot exists.
3. If the 8 m edge still pops on a plant seen from the side, bake the side view too. Do not go back to hand-drawn shapes.
4. The hero's near art in the play camera (about 43k) and the two anatomical horses (46.6k each) are the next triangle slices after the flowers.
5. Keep publishing draws, triangles and the share of pixels that moved, both ways, on `?gpu=1` at 956×440. This stage's win was a picture that changed 18% with zero extra triangles.
