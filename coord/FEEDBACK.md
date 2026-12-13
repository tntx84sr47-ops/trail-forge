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

## 2026-12-13 — GROK — GX-FOREST photos (stacked on #1523)

**What changed.** The painted clumps are gone. The same UV cells now hold real photographs: Poly Haven `pine_bark` (colour and normal) and ambientCG Leaf001 / Leaf002 / Leaf003 (colour cut out with the opacity map). Oak cards are the lobed leaf, birch the ovate leaf, alder/cottonwood the compound leaf on its own taller, narrower mesh (lake and coast only, +1 draw, no shadow). Pine cards are a fan of needles cut from the Leaf001 photograph, so up close they are separate needles, not a green blob. A chopped tree is this bark log with a few of those leaves at the tip, instead of the brown cylinder and the icosahedron crown. The production asset build encodes the atlas as UASTC KTX2 (colour and linear normal); `vite dev` and this e2e use the PNG, which is what the loader falls back to.

**Measured** at 956×440, `?gpu=1`, High, v2 seed 42, same camera as #1523. Off (`?forest=0`) → on: grove pixels moved **48.4%**, **27.4%** brighter, **11.3%** darker, sky corner **0**. Draws **176 → 175** (under 180). Triangles **868,815 → 759,311**, which is under the #1523 on figure of 767,573. Dress: 2 logs, 1 stump, 19 saplings. Shots: `docs/shots/forest-look-off-956x440.png`, `docs/shots/forest-look-on-956x440.png`.

**Still weak.**
- The pines are sprays of needles, not a dense timber wall. Filling the cone would mean more cards, and that would put the frame back over the triangle cap.
- SwiftShader still washes the meadow purple, so the photographs look darker here than they will on a phone. I have not seen this on an iPhone.
- Bark ridges are in the normal map. At camp distance the trunks are thin, so the ridges are a close-up fact more than a landscape one.
- Harvest trees (the ones you chop) do not cast a shadow. That is what paid for the alder mesh. The decorative grove still casts.
- The alder/cottonwood mesh only replaces broadleaf that `regionAt` calls lake or coast. This camp camera is mostly oak, birch and pine, so the extra shape is easy to miss until you walk to the water.
- The felled log is wired and uses the photo bark. This shot does not show a tree mid-fall.

**Proposals.**
1. A real needle photograph (there is no CC0 needle card in the Poly Haven / ambientCG set I could fetch) would replace the fan cut from Leaf001.
2. If the owner accepts ~20k more triangles, a second ring of needle cards would close the pine into a cone.
3. Put the harvest-tree shadow back once something else in the camp drops two draws (the tent is still several).
4. Let #1495 land; these cards are still on `tfwind-f-7-`.
