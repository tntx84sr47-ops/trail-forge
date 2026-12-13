# Feedback

Append-only notes from playtest work. Honest about what was seen and what was not.

## 2026-12-13 — horse locomotion (Grok)

**What was wrong.** The live horse (the anatomical sculpt, not the lab rig) swung all four legs on a sine wave. A sine never plants, so the hoof slid for the whole stride, and a gallop was four legs flailing in one rhythm. There was no canter. The knee fold was "how fast is this pivot spinning", which buckles the leg on the way back as well as the way forward. The rider's bob was `sin(time × 6)` on the hero's own clock, not the horse's.

**What changed.** A gait clock in `client/src/actors/horse-gait.ts` drives the same pivots:

- walk: 4-beat, left hind → left fore → right hind → right fore, no moment with all feet up
- trot: 2-beat diagonal, a short suspension between the beats
- canter: 3-beat right lead (hind, then the diagonal pair, then the leading fore) and a suspension
- gallop: transverse 4-beat (hind, hind, fore, fore) then a real suspension, about a quarter of the stride

Phase advances by distance ÷ stride, so once a gait has settled a planted hoof stays put (the test bound is 2.5 cm at walk, trot, canter and gallop, including the game mesh scale 1.08). Weights ease between the bands. The fore knee folds back and the hock folds the other way. The whole topline rocks with the gait and the head nods the other way so the gaze stays steadier. A hoof on higher ground reaches less far down. The rider's hips take the saddle's rise and fall, and the torso takes the horse's pitch and roll. `?horsegait=0` is the old sine. A horse you are not riding drops to the existing mid sculpt past about 16 m (`?horselod=near` or `=mid` forces it; Low / software GL stays mid).

**What I actually saw** at 956×440 (SwiftShader, the horse lifted 1.15 m so the camp grass does not hide the hooves — that lift is the screenshot harness, not the game):

- before (`?horsegait=0`): the legs hang close to straight under the body (`docs/shots/horse-gait-gallop-before-956x440.png`)
- after: the gallop reaches, one foreleg forward and a hind leg forward, the others back (`docs/shots/horse-gait-gallop-after-956x440.png`, `horse-gait-gallop-suspension-956x440.png`)
- walk, trot and canter are different poses in `horse-gait-walk`, `horse-gait-trot`, `horse-gait-canter`
- mounted: the horse bar is up (Dismount / Dash) and the horse is in a stride (`horse-gait-rider-956x440.png`). A still frame cannot show the rider bob; the test checks the seat signal is live

The near sculpt's own index count in that run was 13,456 triangles (`__tfHorseAnatomy.tris`, detail `near`). The 46.6k figure in the 2026-12-13 camp profile is the drawn cost of one of these horses in a full frame (shadow pass included), not a second mesh. I did not shrink the horse you are riding. A loose horse past ~16 m rebuilds the mid surface (fewer loft rings: body 48×4 → 24×2, legs 28 → 16). I did not measure that mid count in the browser.

**Not verified.** A real iPhone. Whether the gallop *reads* at 30 fps when the horse is on the ground in the grass rather than lifted for the photo. Hoof sounds are still not locked to these footfalls.

**Proposals**

1. Split the barrel so the back can round and hollow. Today the neck is part of the body mesh, so "spine flex" is the whole topline rocking, plus the head. A lumbar cut would be the next visible gain and it has to be done on the sculpt, not with another sine.
2. Bake a third, phone, LOD (meshoptimizer / gltf-transform, already READ in the registry) for the horse you are *not* looking at. The mid surface is the cheap switch that already exists; 13k indices is still a lot when two horses stand at the camp on High.
3. Drive the existing hoof sound from the new stance events (the clock knows the footfall). No new audio files.
4. A lead change when the horse turns through a canter or gallop. Right lead only today.
5. Do not judge this from one still. The timing tests are the evidence that the hooves plant; the frames are only so the pose is visible.

## 2026-12-13 — loin, hoof sound, lead change (Grok)

**What changed, on top of the gait clock.**

1. The barrel is cut at the loin. The croup is its own piece and tucks when a hind hoof is pushing (the back rounds) and lifts in the gallop suspension (the back hollows). The cut overlaps by 18 cm so the bend does not open a gap. First try did open a gap; the rider frame showed the horse in two pieces. The overlap closed it. I looked at `docs/shots/horse-gait-rider-956x440.png` after the fix: one continuous back, a stride under it.
2. Each real landing plays the hoof clip that already exists for that ground: grass, sand, stone, wood, water, mud. The old distance clock on the rider is skipped while this is on, so a gallop is not eight hooves. `?horsegait=0` keeps the old clock.
3. A left turn in canter or gallop eases onto the left lead, and only while the feet are off the ground, so a planted hoof does not jump. A straight line keeps the lead it has. Walk and trot have no lead.
4. Walk → trot → canter → gallop and back ease. A hoof cannot jump farther in one frame than it is already travelling. Once a gait has settled, the planted hoof is passed through again (the slip test is still under 2.5 cm).
5. The rider's hips take the saddle and the loin, and the hands take the head nod. The inside rein eases back on a turn.

**Cost, both ways, same near horse, 956×440, SwiftShader.** Rig batches are the horse's draw groups (same material, so a new piece is a bone, not a new call).

| | triangles | rig batches |
|---|---|---|
| barrel in one piece (`?horseloin=0`) | 13,456 | 2 |
| loin split | 14,053 | 2 |

The extra 597 triangles are the overlap at the cut (the barrel itself was 3,936). Draws did not change. Not a phone frame-time measurement.

**What I saw.** The straight back is `docs/shots/horse-loin-straight-956x440.png` (`?horsegait=0&horseloin=0`). The gallop with the split back is `docs/shots/horse-loin-round-956x440.png` and `horse-gait-gallop-after-956x440.png`. The rider with the horse bar up is `horse-gait-rider-956x440.png`. A still does not show the hand follow or the lead change; those are in the unit tests (left-lead footfall order, lead eases over the turn, hand nod tracks the head).

**Not verified.** A real iPhone. That the hoof sound is the right loudness next to the horse (the headless browser has no ears; the test checks the clip name for each surface). Whether the loin reads at a glance when the horse is in the grass rather than lifted for the photo.

**Proposals**

1. The loin is one hinge. A second cut at the base of the neck would let the neck swing without rocking the whole chest.
2. The 597 extra triangles are cheap. A baked third LOD for a horse you are not riding is still the phone cut that matters when two full horses stand at camp.
3. The inside hand is a few degrees. If the reins are drawn, they should shorten on that side so the lead change is visible in the rope, not only in the legs.
4. Hoof volume is one gain for every surface. Mud could be quieter and stone brighter; that is a mix pass, not a new file.
5. Judge the lead change by turning. A side-on still of a straight horse cannot show it.

## 2026-12-13 — coat, idle, hoof marks, jump (Grok)

**What changed.** Stacked on the loin work. `?horsefx=0` is the plain coat. Controls were not touched: nothing new is bound to a button.

- The coat keeps its vertex colours and multiplies a 64×64 grain (our pixels, CC0) so the hair runs along the body. The mane and tail use a second stripe map. A highlight follows the hair direction in the batch shader. A normal map was the obvious CC0 download and it cannot join the rig batch, so it stayed out.
- Eyes, ears and nostrils are small pieces on the head. They blink, flick and flare. A loose standing horse grazes, turns its head, shifts its weight, swishes its tail and snorts with the snort that was already in the bank. A ridden horse does not graze.
- The mane and tail already swayed. Wind and the gallop add a faster ripple on top.
- Mud and sand keep a hoof print. A gallop kicks dust. Water splashes. One instanced quad and one point cloud for every horse, hidden when nothing is alive.
- A low rise ahead (about 18–85 cm) while the horse is already moving becomes a hop: the body and the rider rise, the legs tuck, then it lands. A hard slow-down skids the hooves and pitches the body. A wall is not a hop. No new control.

**Cost, same near horse, 956×440.**

| | triangles | rig batches |
|---|---|---|
| `?horsefx=0` | 14,053 | 2 |
| coat, hair, face | 14,229 | 2 |

The extra 176 triangles are the eyes, ears and nostrils. The horse's draw groups stayed at 2. Prints and dust are two more draws, and only while a mark is on screen.

**What I saw.** `docs/shots/horse-fx-before-956x440.png` is the flat coat. `docs/shots/horse-fx-after-956x440.png` is the grain along the barrel, the darker mane, a dark eye and an ear. The horse is on the ground in the grass, not lifted. A still does not show the graze, the snort, the hop or the skid. Those are in `tests/horse-fx.test.ts`.

**Not verified.** A real iPhone. Whether the grain reads as hair at arm's length rather than as stripes. The hop over a real camp obstacle (the test uses a height difference, the meadow in the shot is flat).

**Proposals**

1. The grain is a colour modulation, not a normal map. If the batch ever allows one shared normal, the FreeAlphas coat (CC0) is the height field to bake from.
2. The eyes are spheres. A lid that closes, rather than the eye squashing, would read more clearly.
3. Prints fade in place. They should also flatten onto a slope, not only onto flat ground.
4. The hop clears a low rise. A fallen log with a gap under it is still a different problem.
5. Two full horses at camp are still the phone cost that matters. This pass did not add a third LOD.
