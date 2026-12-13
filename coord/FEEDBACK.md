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

## 2026-12-13 — GROK — GX-FOREST fx (stacked on #1529)

**What changed.** Still the phone path, Medium and above. `?forestfx=0` keeps the photographed trees and turns off the four additions. Nothing new is drawn for the wind.

1. Wind. Trunks and branches bend, and the leaves shiver, in the vertex shader on the existing material. Rain makes the bend smaller and the shiver larger. A leaf card rotates as one piece, so a gust does not tear it into sparkles.
2. Shadows. Lake alders and the trees you chop still do not cast a real shadow (that was the draw that paid for the alder mesh). They share one instanced dark disc on the ground. This camp frame had 17 of them, and the draw count went up by 1.
3. Undergrowth. Ferns (ambientCG Leaf003), moss (ambientCG Moss001, new tile on the bottom of the atlas), fallen leaves, sticks and a bush are merged into the existing forest-dress mesh. No new material and no new draw. This view: 4 ferns, 4 moss patches, 4 leaf litters, 3 sticks, 2 logs, 1 stump, 19 saplings, 3 bushes.
4. Close leaves. A tight sun-through term lights only the leaves aimed at the sky disc, and a per-tree hue shifts the greens. The first try lit the whole grove neon; this one does not.

**Measured** at 956×440, `?gpu=1`, High, v2 seed 42, SwiftShader (not an iPhone frame time).

- Blob crowns (`?forest=0`) → this forest: grove pixels moved **39.7%**, **22.4%** brighter, **9.9%** darker, sky corner **0**. Draws **172 → 179**. Triangles **870,043 → 754,387** (under the #1523 on number 767,573, and under 180 draws).
- Wind, two frames, `state.wind` held at 1: **9.6%** of the grove moved, **3.8%** brighter, **3.1%** darker, draws stayed **179**. That is the vertex shader.
- `?forestfx=0` → on: draws **176 → 177** (the disc), triangles **762,387 → 762,753** (the floor). Pixels moved **40.7%**, **18.2%** brighter, **13.4%** darker. Two page loads also move clouds, animals and the wind phase, so that share is larger than the floor and the discs alone.

Shots: `docs/shots/forest-fx-off-956x440.png`, `docs/shots/forest-fx-on-956x440.png`, `docs/shots/forest-fx-close-956x440.png`.

**Still weak.**
- From the tent the floor does not read. The grass (another lane) is taller than the ferns, and a camera pushed at the slope went into the terrain, so I am not showing that frame. The counts are real; the camp picture is not a fern glade.
- The shadow discs are under that same grass. The birch by the tent still casts a real shadow. You will not see the new discs until you stand at an alder or a tree you can chop, and even then the grass covers the centre of the disc.
- Sun-through is a narrow cone on purpose. In the close shot the sun sits behind a birch and the leaves stay the photograph. On SwiftShader they do not glow. I would rather that than the neon grove.
- Pines are still sprays of needles, not a timber wall.
- Not seen on a real iPhone. The meadow is still purple here.

**Proposals.**
1. Shorten or part the grass in a metre around a trunk so the moss, the litter and the shadow disc can show. That is the grass lane's mesh, not this one.
2. A CC0 needle photograph, if one turns up, still replaces the fan cut from Leaf001.
3. Rain is in the shader (heavier bend, faster shiver) and in the unit curve. A rain screenshot needs the sky pinned, or the clouds move more than the leaves.
4. Look at `?forestfx=0` against the default on a phone, at the camp birch and again under a pine. If the shiver feels like the whole crown twisting, the next change is a smaller leaf angle, not more cards.
