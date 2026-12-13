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

## 2026-12-13 — Grok — realistic villagers (MakeHuman + CMU)

The owner said the characters still look like Minecraft and asked for real human meshes, not another pass on the capsules. This stage does that. Hero, Adam, and horse meshes were not edited.

What is in the game (`?npchuman=0` puts the capsules back):

- Four bodies from the CC0 MakeHuman data, on the 53-bone `game_engine` skeleton the hero path already drives (`spine_01`, `upperarm_l`, `thumb_01_l`, `index_01_l`, `middle_01_l`, `ring_01_l`, …). Man 1.73 m, woman 1.59 m, elder 1.71 m, child 1.23 m. Clothing is its own mesh (shirt and trousers), not painted onto the skin. Hair is a few alpha cards. Hands are the sculpted MakeHuman hands, weighted to those finger bones.
- Motion is CMU Graphics Lab mocap (subjects 07 walk and turn, 09 run, 15 idle and talk), retargeted onto that skeleton. `people-motion.ts` still does the 0.18 s crossfade and the look-at on the head and neck. The CMU finger channel in these takes barely moves, so a curl is added on the real finger bones (a point during talk). That is a pose on top of the mocap, not a second hand mesh.
- Distances: under 12 m the full mesh (~16.7k tris, 6 draws), 12–26 m a decimated animated mesh (~8.4k tris) instead of a frozen statue, past 26 m one instanced crowd mesh (416 tris, 1 draw, up to 12 people).
- One linen weave (`client/public/assets/npc/linen.png`) is shared. Shirt and trousers tint it. Skin is a warm PBR colour (0.62, 0.42, 0.32), not a texture scan.

Village, phone path `?gpu=1`, 956×440, Lakeside: `docs/shots/npc-human-village-{idle,walk,talk}-{before,after}-956x440.png`. The after frames show a human-proportioned body by the water. The bounds measured in that scene are about 1.5–1.7 m tall and 0.4 m wide. The blonde figure in front is the existing stylized hero; this stage did not replace him.

Cost, same village, measured from the meshes that are actually in the scene (3 near + 3 mid + the crowd):

| | before (capsules) | after (these bodies) |
|---|---|---|
| Near, each | ~5.3–7.0k tris, 1–2 draws | ~16.7k tris, 6 draws |
| 12–26 m, each | frozen far mesh ~3.7–5.3k | animated ~8.4k tris |
| Past 26 m | a frozen mesh each | 416 tris, 1 draw for the whole crowd |
| Rough total for 3+3+crowd | ~30k tris, ~9 draws | ~76k tris, ~37 draws |

That is the price of the bodies. It is still a handful of people, not a town.

What is still weak:

- At 4 m on a 956-wide picture the face, the linen weave and the fingers are small. This is not a film close-up, and it will not satisfy "top of industry" next to a modern character viewer. It is a real body instead of a capsule.
- The skin has no scanned albedo or normal map. Under the lake light it can read grey. The file colour is brown.
- These CMU takes do not articulate the four fingers (the channel sits near one value). The thumb moves. The point is an added curl.
- lod1 is 8.4k, not 4k. Three of them plus three near bodies is the ~76k above.
- The other hero session (bc-5ffd7972) could not be read from here. NPCs use the skeleton already published in `rig.game_engine.json` and `SPEC_MH`. If that session renames bones, these GLBs will not follow until they are rebuilt.
- SwiftShader, not a phone frame time.

Proposals:

1. A CC0 face skin (albedo + normal) shared by the four bodies, tinted per person, before any more geometry.
2. When the hero session publishes a new bone list, rebuild these four GLBs onto it the same day. Do not keep two skeletons.
3. Foot IK on the walk clip, using the ankle bones, so the mocap does not skate.
4. Cut lod1 to about 4k if a phone profile shows the village over the frame budget. The crowd mesh can stay.

## 2026-12-13 — Grok, villager surfaces and the day (PEOPLE-3)

What you asked for is on the same bodies as #1527. The scans are the ones the hero surface work already uses: Toigo skin, Poly Haven linen and leather. Hair stays the cards. Each person gets their own skin, hair and cloth tint from their id. Eyes blink. The head turns toward you, and toward a neighbour when two idle people stand within 2.8 m (the lower id speaks, both play the talk clip and nod). At night the eyes stay shut. In rain or under the eaves they squint and they do not start a chat. Work, the market, home and sleep are still the day errands the village sim already runs. This stage does not move them a second time.

`?npchuman=0` is the old capsule. `?npcsurface=0` keeps the body and drops the scans.

Lakeside, phone path `?gpu=1`, 956×440, first person so the hero is not in the way. One person near and five at mid distance:

| | before (`?npcsurface=0`) | after |
|---|---|---|
| NPC draws | 36 | 36 |
| NPC triangles | 86464 | 86464 |
| Whole frame, talk | 150 calls, 421k tris | 143 calls, 420k tris |
| Skin map | none | 1024 Toigo |
| Cloth map | 256 weave baked in the GLB | 1024 linen on the shirt, 1024 leather on the trousers |

Two people near (the pair frame) is 109008 triangles and still 36 draws, because two lod0 replace two lod1. The crowd and the lod bands are unchanged. SwiftShader, not an iPhone frame time.

Shots: `docs/shots/npc-day-{idle,talk,rain,pair,sleep}-{before,after}-956x440.png`.

What is still weak, and I am not going to dress it up:

- At noon, two metres away, the face still looks smooth. The Toigo albedo is a real scan and it is on the material (measured: the skin map is 1024 px), but its contrast is low and the sun washes it. The pore normal is derived from that photo, not a scanned normal, so it does not catch the light the way a real pore map would.
- A second person in the pair frame does show a darker dyed shirt and a warmer arm. That is the per-person tint. It is easier to see than the pores.
- The old villager batch (the costume and the art face) was drawing in front of the scan. It is forced off the camera layer at the end of every villager update. If a later pass rebuilds that batch, it can cover the body again. I would rather delete that draw than keep hiding it.
- Neighbour chat is a visual clip only. It does not change where the sim sent them.
- Blink is a lid darkening on the eye UV, not a lid mesh. There is no jaw bone, so a talk is a nod plus the talk clip, not a moving mouth.

Proposals:

1. Stop drawing the old villager batch once the human mesh is mounted, instead of hiding it after the fact.
2. A face-sized normal, stronger than the body pores, so the face reads at two metres in noon light.
3. Foot IK on the walk clip.
4. Cut lod1 toward 4k only if a real phone frame is over budget. This stage did not add triangles.
