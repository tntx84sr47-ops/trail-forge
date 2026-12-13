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
