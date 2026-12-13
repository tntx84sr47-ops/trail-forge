# Feedback

Honest notes from the work, for the owner. Newest at the bottom.

## 2026-12-13 — people pipeline (hero and Adam)

The old player and Adam were still the block man and the capsule child. This pass stops painting primitives and mounts two MakeHuman bodies instead: a father and a toddler, different colours, each with their own shirt, vest, trousers, boots and hat, plus eyes, teeth and hair cards. The skeleton is the CC0 `game_engine` rig (fingers included) with `jaw`, `eye_l` and `eye_r` added. Bone names are in `data/hero-v2/people-rig.json` so `people-motion.ts` can drive NPCs on the same list later. I could not reach agent bc-2baf9555 directly; the contract file is the handoff.

What you see: `?castlook=0` puts the old meshes back. Otherwise the new ones are on. Close-up of the father shows eyes, brows, a nose and a mouth, which the block man did not have (`docs/shots/cast-hero-close-after-956x440.png`). In the play camera both are small figures from behind; the silhouette is a person in a vest and a smaller hatted child, not two capsules (`docs/shots/cast-play-after-956x440.png`).

Costs on the phone path at 956x440, visible meshes only, play camera (both figures near):

| | before | after |
|---|---|---|
| hero | 35,852 tris / 20 draws | 31,259 tris / 14 draws |
| Adam | 18,320 tris / 6 draws | 33,838 tris / 15 draws |

Baked LODs (the whole character): hero 31,259 / 8,305 / 2,252, Adam 33,806 / 9,007 / 2,455. Normals are UASTC KTX2. Albedo is a solid colour and roughness is a number, not a scanned map. A fine weave texture aliased into stripes at this camera, so it was taken out.

This is not top-of-industry yet. Hands are still the base mesh and the fingers read as blocks. The vest is open down the front, so the pale shirt shows as a stripe. Adam's hat is a simple cap. Skin has no pore map. Two near characters together are about 65k triangles and 29 draws, more than the old pair, because Adam went up to buy a real body. Mid (~8–9k) and far (~2k) are what hold the budget once they are not in the play camera.

Proposals:

1. One shared UV atlas, then a CC0 scanned skin, linen and leather (Poly Haven is already listed as READ). That is the step that makes cloth look like cloth.
2. Have `people-motion.ts` drive `jaw`, `eye_l`, `eye_r` and the finger bones from `people-rig.json`, and use that same list for villagers.
3. If the camp frame is over budget, show the mid LOD in the ordinary follow camera and keep the near LOD for a face close-up.
4. Close the vest, or make the shirt the same value as the vest, so the opening does not read as a white stripe.
5. A blink and a small jaw clip on the new face bones. More geometry will not fix the hands; a finger pose on the bones that are already there will.

## 2026-12-13 — scanned skin, cloth, and a real hand mesh

Stacked on the people pipeline. The flat colour and the open vest are gone. Skin, linen and leather are CC0 scans (Toigo male skin on the MakeHuman UV, Poly Haven rough linen and brown leather). The linen is dyed by the material colour, and the weave fades out when the figure is small so it does not turn into stripes. Skin uses a wrap light and a roughness packed into the normal's alpha (an 8-image cap; there is no separate roughness file). Eyes have a clearcoat and a blink. Hair cards lie on the scalp with an anisotropic highlight. Brows and lash cards reuse that same strand image. The vest is closed. Hands are their own mesh and are not decimated on the near LOD, and the fingers sit in a light curl. Adam's shirt is blue and his vest is rust, so he is not the same brown shape as the father. `?castlook=0` still restores the old meshes.

Phone path, 956x440, both figures on the near LOD:

| | before | after |
|---|---|---|
| hero | 35,852 tris / 20 draws | 31,935 tris / 16 draws |
| Adam | 18,320 tris / 6 draws | 32,927 tris / 17 draws |

Baked LODs: hero 31,935 / 8,489 / 1,913, Adam 32,895 / 8,790 / 2,116. Eight KTX2 images in each near file. Adam's 17th draw is the held tool, not a garment.

What you see: the father's close-up is a three-quarter face (eyes, nose, mouth, brows) with a tan vest over a light shirt (`docs/shots/cast-hero-close-after-956x440.png`). In the play view he reads as a vested man and Adam as a smaller child in a rust vest and blue shirt (`docs/shots/cast-play-after-956x440.png`). Adam's close-up shows a child's face (`docs/shots/cast-adam-close-after-956x440.png`).

This is still not AAA. The hair reads as a cap more than as separate strands, the hat is still a scalp shell with a brim, and the skin normal is derived from the photo rather than a scanned normal, so the sun can blotch the cheek. SwiftShader is what these shots were taken on.

Proposals:

1. A real groom: longer layered cards and a hat that is a brim and a crown, not a second scalp.
2. A CC0 skin normal (this page had none) so the cheek is not a high-pass of the albedo.
3. `people-motion.ts` still is not in the tree. The blink, jaw and finger curl live in `cast-look.ts` on the names in `people-rig.json`.
4. If the camp frame is over budget, use the mid LOD (~8.5k) past 8 m. The play camera stays on near so the face does not vanish.
5. Check the same close-up on a real iPhone. SwiftShader's KTX2 path is not the phone's ASTC path.

## 2026-12-13 — the see-through face, and real close-ups

The giant translucent child on Adam's close-up was the old painted portrait. It is a transparent card that turns to face the camera. Cast look hid it once, then `setVisibleBody(true)` turned it back on every frame, so it floated in front of the new head and filled the picture. The card now stays hidden while cast look is on, and comes back with `?castlook=0`.

The close camera was also standing behind the body. It now stands on the eye-bone's forward axis, so the shots are the face from the front and from a three-quarter, plus the hero's hand. Adam's hand sits against the vest, so that frame is the sleeve and the side of the hand rather than an open palm.

The hat is no longer a copy of the scalp. It is its own crown and brim. Hair cards are longer and narrower, so they read as strands around the brim instead of a second helmet. The skin normal is a soft high-pass (the hard one blotched the cheek) and the light wraps with a warm scatter in the shadow. Eyes keep the baked iris. While a line is on screen, that person's jaw chats and they blink faster; a dialog the hero is only listening to opens the jaw a little.

Phone path, 956x440, both on the near mesh:

| | before | after |
|---|---|---|
| hero | 35,852 tris / 20 draws | 32,224 tris / 16 draws |
| Adam | 18,320 tris / 6 draws | 32,849 tris / 16 draws |

Baked levels: hero 32,224 / 8,559 / 1,899, Adam 32,849 / 8,754 / 2,058.

Shots: `docs/shots/cast-hero-close-after-956x440.png` (front), `cast-hero-quarter-after-956x440.png`, `cast-hero-hands-after-956x440.png`, and the same three for Adam, plus the play pair.

Still not a film character. The strands clump, Adam's fringe is heavy, and the scatter is a wrap in the shader, not a skin profile from a scan. These frames are SwiftShader.

Proposals:

1. A groom pass that keeps the eyes clear: shorter fringe, cards only at the sides and nape.
2. A real scanned skin normal. This one is still derived, only gentler.
3. Pose the fingers open for a hand close-up. The curl hides Adam's hand against the vest.
4. Drive the same jaw and blink from `people-motion.ts` when that file exists. The amount is `talkOpen` in `cast-look-model.ts`.
5. Look at the front close-up on a real iPhone before calling the skin finished.

## 2026-12-13 — strands, an open hand, pores, and a night series

Hair cards no longer share one wide strip of the strand texture. Each card takes a narrow window and is pushed sideways, and the alpha test is lower so the edge of a strand can show. Adam's hair stops above the brow: the forehead and the eyes are skin (`docs/shots/cast-adam-close-after-956x440.png`). The crown is still a clump of cards, not a groom.

The fist is an open hand. The fingers spread and barely curl, and the wrist turns out from the vest. The father's hand close-up shows the thumb and four fingers (`docs/shots/cast-hero-hands-after-956x440.png`). Adam's hand still lies against the body, so that frame is the sleeve and the side of the hand. Nails are painted into the skin map, not a new mesh, so they do not add a draw.

Pores, a few forehead lines, cheek blush and a smoother nose and forehead are painted into the existing skin scan. No ninth image. The eye texture now has a harder catch-light, a second smaller one, a bright line under the iris and a shadow from the lid across the top of it.

While a line is on screen, the jaw follows the letter (`visemeOf`: vowels open, M/B/P close) and the brow bones lift or drop. The eyes turn toward the other person (`gazeYaw`), clamped so they do not roll. With no line on screen the face stays at a small idle.

Phone path, 956x440, both on the near mesh:

| | before | after |
|---|---|---|
| hero | 35,852 tris / 20 draws | 31,376 tris / 16 draws |
| Adam | 18,320 tris / 6 draws | 32,150 tris / 16 draws |

Baked levels: hero 31,376 / 8,294 / 1,899, Adam 32,150 / 8,536 / 2,051. The pair is 32 draws against the old 26. The 146 figure is the whole camp frame, not this character; this pass does not add a material. The hooked renderer did not report a trustworthy camp total (it returned 1), so I am not claiming the frame is under 146.

Day and night, front, three-quarter, profile and hands: `docs/shots/cast-{hero,adam}-{close,quarter,profile,hands}-after-956x440.png` and the same names with `-night-`. Before frames are the old meshes. Night is `timeOfDay` 0.05.

Still not a film character. The hair on the crown clumps, the blush is a soft stamp, and the visemes only move the jaw and the brow bones. SwiftShader, not an iPhone.

Proposals:

1. Grow the crown cards from a guide curve so two locks never occupy the same ribbon.
2. Swing Adam's upper arm a few degrees out. The open fingers are hidden against the vest.
3. A scanned pore normal, if a CC0 one exists for this UV. This pass is still procedural on the Toigo albedo.
4. Lip blend shapes. The jaw bone cannot make an "oo" or an "ee" by itself.
5. Measure the camp frame on a real iPhone against the 146 cap. The character pair is 32 draws.
