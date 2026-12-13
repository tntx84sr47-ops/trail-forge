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
