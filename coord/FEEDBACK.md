# FEEDBACK

Append-only. One block per stage: what the owner will actually see, what is still weak, and proposals. Do not soften a measurement.

## 2026-12-13 — Grok — NPC people and shared gait

Playtest complaint: NPCs and animations still look low quality. This stage shares one pose layer (`client/src/actors/people-motion.ts`) between the player rig and villagers. Hero, Adam, and horse meshes/gaits were not edited (other sessions own those).

What changed in the pictures (`docs/shots/people-npc-*-{before,after}-956x440.png`, same studio, 956×440, SwiftShader):

- Before, a walking villager kept both arms down (0 frames with the arms clearly opposite). After, the arms swing opposite the legs (68 of 100 frames past 0.35 rad each way).
- Before, villagers had no ankle, so the shared foot IK never ran (the foot check had nothing to measure). After, the planted foot moves 0.0002 m horizontally per frame while the body walks at 1.35 m/s. That is the "no foot slide" result.
- Idle breath on the chest went from 1.2 cm of travel to 3.6 cm, and the hip sway from 0.02 rad to 0.22 rad, so a standing person is not a statue.
- Clothes and bodies: six adults/child in the lineup are no longer one tunic. Apron, long coat, vest, straw hat, neckerchief, suspenders, and a smaller child. Faces still come from the existing face art, with more of them picked from a gender pool so one job is not one skull.
- Phone cost, same lineup, drawn triangles / draw calls per villager: before 5922–6978 tris, 1–2 calls; after 5286–6402 tris, 1–2 calls. The far rest (what the one-mesh far slot is built from) went from 5330 tris to 3733. Near is under a 7200 budget; far under 4000. `?people=0` turns the pose overlay off.

What is still weak, said plainly:

- These are still stylized people built from lathes, capsules and the existing face mesh. At a few metres the clothes and the walk read. Up close the hands are spheres, so a "point" is an arm aimed forward, not a finger, and the face will not pass for a person a child holds the phone up to.
- The hero in the walk shot is the current stylized body (black top, jeans, bun). This stage did not replace that mesh. His legs take the new gait; the model itself is the other session's job, and it still looks wrong next to the villagers.
- The shots are a lit studio, not a village at dusk on an iPhone. SwiftShader is not a phone frame time. Nothing here proves 60 fps on an iPhone 17 Pro Max.
- Turn-in-place and look-at are in the shared pose and covered by unit tests. A still of the studio does not show a villager turning to watch you walk up. The old look-at was already there; this pass makes the split (head more than chest) the same function for the player and the NPC.
- Dialogue gestures cycle nod / open hand / point / shrug. They are large enough to see. They are not timed to the words.

Proposals:

1. Give the shared rig a hand with a thumb and three fingers (one mesh, two poses: fist and point). The point and the wave will read at the distance the child actually talks to people. Do it on the villager rig first; do not fork a second hand for the hero GLB.
2. Drive hero-v2's idle breath from `peopleIdle` instead of a second life layer, so the GLB and the villagers inhale together and nobody maintains two breaths.
3. Turn the mid villager (`?npcmid=1`, already in the tree) on between 12 m and 26 m by default. Today the far slot is a frozen mesh. A walking mid rig at ~4k tris would stop the pop from statue to person.
4. One small linen/wool atlas on the tunic, shared by every villager, vertex-colored garments kept. Flat color is why the coat still looks like a painted toy in the after shot.
5. Capture the same three beats inside a real village (idle at the well, walk past, talk) on a phone, and throw the studio numbers away if the phone disagrees.
