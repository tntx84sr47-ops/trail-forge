# Feedback

Append-only. One block per stage: what the owner will actually see, what is still weak, and the next proposals. Do not rewrite someone else's block.

## 2026-12-13 — GROK — GX-FOREST (trees)

**What changed.** On Medium, High and Ultra, on the phone path, the decorative forest and the harvest trees are no longer one purple icosahedron crown. Pine is a narrow cone of needle fans, birch is a pale vase, oak is a wide branching dome, palm is a frond crown. Bark is a ridged atlas tinted per species (birch stays pale). Leaf cards are alpha-cut clusters on the existing wind material (`tfwind-f-7-`), so they sway with the grass and GX-LEAF (#1493 / #1495) will light them when that PR lands. I did not add a second sun-through-leaf term. Age and region tint: young brighter, ancient darker, lake and coast broadleaf yellower (alder / cottonwood), ridge pine bluer (spruce). Around the camera, a grove gets fallen logs, stumps and saplings stepped outward from the edge. Far trees stay on the existing impostor atlas, which is rebaked from the new meshes. `?forest=0`, Low, battery saver and software GL keep the old crowns.

**What I measured** (956×440, `?gpu=1`, High, v2 seed 42, same camera, SwiftShader — not an iPhone frame time). Off → on: pixels in the grove band that moved by more than 18 levels **37.8%**. Of that frame, **20.4%** got brighter and **9.7%** got darker. Sky corner shift **0**. Draw calls **174 → 177**. Triangles **870,037 → 767,573** (about 100k fewer: the cards replace the icosahedron crowns). Dress in that view: 2 logs, 1 stump, 19 saplings, 661 trees snapped. Shots: `docs/shots/forest-look-off-956x440.png`, `docs/shots/forest-look-on-956x440.png`.

**What is still weak, honestly.**
- Up close the leaves are painted clumps, not individual leaves. A card that is dense enough to read as a crown from the tent is still a low-poly puff. SwiftShader also paints the whole meadow purple, so the greens are muted here. I would not call this photoreal. It is a different species silhouette, with bark and holes, instead of one blob.
- Alder and cottonwood share the oak mesh. Only the tint changes. A second broadleaf shape is another draw call, and High is already over the 150-draw line (174 before this change).
- The dress follows the camera and is visual only. It is not the fellable log from W-C1, and it does not move WORLD's tree positions. A camp ring of trees 14 m apart mostly grows saplings, not a log pile.
- Wind is in the shader. A still screenshot cannot show the sway.
- Not seen on a real iPhone. Alpha-cut cards overdraw; the triangle count went down, the fragment cost did not get measured on Metal.

**Proposals.**
1. Let #1495 land before tuning the leaf colour again. These cards already use its wind key, so the sun-through term will hit the fans and the oak puffs without another shader.
2. One extra broadleaf mesh (alder / cottonwood: taller, more open, yellower) is worth a draw if the owner wants the lake to stop looking like oak. Not this budget.
3. A CC0 bark/leaf photo (Poly Haven) on the same UV cells would do more for "realistic" up close than more cards. Procedural ellipses are the ceiling of this stage.
4. Hook a chopped tree to this log mesh (W-C1) so felling and the forest floor are the same object.
5. Please look at `?gpu=1` versus `?forest=0` on the phone at the camp and again inside the pine wood. If the cones read as plastic slabs, the next move is fewer, larger fans, not more triangles.
