# Feedback

Honest notes from playtest fixes. Newest at the end.

2026-12-13 | Grok | Riding controls (owner: it is not clear how to get off the horse).

What was wrong:
- While you were on the horse, the big Mount button hid itself. The only on-screen way off was one "Dismount" chip inside the horse bar, next to Dash, Feed, Saddle and the stable. A keyboard R and the D-pad already dismounted, and nothing on screen said so.
- Getting on teleported the horse under you (you could be up to 4 m away). Getting off left you standing in the same spot as the horse, so the two bodies overlapped.
- Speed was a hidden sprint. Pushing the stick to the edge, or a child's auto-run, multiplied the horse by the on-foot sprint (about 15 m/s) with no word for the pace. Walk, trot, canter and gallop were not choices.

What changed:
- A large Mount button while you stand next to the horse, and a large Dismount button the whole time you ride. It sits beside the horse when that spot is clear of the other buttons, otherwise in the clearest open spot. On a keyboard the button shows the key (R unless you rebind it). The first time you ride, a hint says to tap Dismount and that the stick steers while the pace buttons set the speed. The hint is once per person.
- Mount snaps you onto the saddle. The horse stays where it stands. Dismount snaps you to the horse's left, or the right if the left is a drop, deep water, a ford or a building. The camera eases back for half a second. The body does not slide through the horse.
- While riding, Stop / Walk / Trot / Canter / Gallop are on screen. The lit one is the pace, and a chip repeats the name. Stop ignores the stick. A light push at Walk still walks. The old hidden sprint no longer stacks on top. Dash on the horse bar is still the short burst.

Proposals:
1. Fold Dash into "hold Gallop" so a child does not have two different "go fast" controls.
2. The horse bar still has its own small Dismount. Once the big button has been used a few times, hide the bar's copy so the column is shorter.
3. A first-ride beat that will not continue until you tap Dismount once, for the toddler profile.
4. Show the pace name in the horse's ear-flick or a hoof-dust puff, so the word and the legs agree even when the buttons are off the screen.
5. On a gamepad, draw the D-pad down label on the Dismount button the same way the keyboard shows R.

2026-12-13 | Grok | Follow-up: hold Gallop, hide the small Dismount, hoof dust, gamepad mark, then the on-foot touch controls.

Done from the list above: 1, 2, 4 and 5. Proposal 3 (a toddler beat that waits for one Dismount) is still open.

- Hold Gallop for about a third of a second and the horse bursts. Shift does the same on a keyboard, once per press. The separate Dash button is hidden while you ride. Pushing the stick to the edge does not spend the burst, so a child who just holds forward does not burn it.
- After the big Dismount button has been used once, the horse bar's small Dismount hides. Feed, Saddle and the pace row stay.
- Hoof dust: walk is one small puff, trot two, canter three, gallop four and larger. Nothing while stopped. The leg animation was not touched.
- A gamepad shows ↓ on Mount / Dismount (D-pad down). A keyboard still shows R.
- On foot: a tiny finger jitter no longer twitches the camera, and a real swipe turns a little more, with less vertical throw. When Auto camera is on (it is, except the Advanced profile), the facing eases toward the stick so the camera comes around behind you. Straight ahead does not turn you.
- The world prompt is a gold pill that says "Hold Action" instead of the word "hold", and it stays at least 44px. Hotbar cells on a short landscape phone were 42px; they are 44.
- One screen, opened from ? in the top bar: move, look, camera, Action, horse. It does not pop up by itself, because a card over the world was breaking every other test. Got it closes it.

Still rough:
- The ? is easy to miss next to the menu. A new player who never taps it never reads the card.
- The world prompt is a label, not a button. The thumb still has to find the Action orb.
- Hoof dust is only there while the horse is actually moving, so a standing screenshot does not show it.
- Auto-camera is gentle. Holding the stick hard to the side takes a moment to swing the view around. That is on purpose so it does not spin.

Proposals:
1. Show the controls card once, after the tutorial is skipped, and never again. Needs a quiet path so the other tests can mark it seen.
2. Make the world prompt itself a 44px button that does the Action, for the times the orb is under a thumb that is already on the look pad.
3. The toddler beat that waits for one Dismount is still the open horse item.

2026-12-13 | Grok | Mounted polish, stacked on the ride-controls work. Branch checks do not run (CI is main only); this was verified locally.

Done:
- The controls card opens once, when the tutorial is skipped or finished, and Got it remembers it. Automation does not see it unless the page asks with ?coach=1, so the other tests stay quiet. ?coach=0 turns it off.
- The world prompt pill is tappable. A tap does the same thing as the Action button (chop, talk). ?promptact=0 leaves it as a label.
- A toddler's first mount stops the world until they tap Dismount. The card is the button. ?todbeat=1 forces it for a test; ?todbeat=0 turns it off; a normal automated browser does not get it.
- Mount and dismount no longer pop the camera. With ?ridefeel=1 (the default) the camera glides to the new spot. ?ridefeel=0 keeps the old instant offset.
- Walk answers a small stick and turns tight. Gallop needs a harder push sideways and takes a wide line. The stick slides the horse less, so it turns instead of strafing.
- At a canter or gallop the camera sits higher, further back, and catches up more slowly.
- On a gamepad, D-pad down still mounts and dismounts. D-pad left and right change the pace while you are riding (journal and build stay on those keys when you are on foot). Clicking the left stick while Gallop is selected is the burst.

Still rough:
- The glide shot, taken the instant you mount, is still back in the trees. That is the camera not having arrived yet. A second later it is behind the horse. A still of that first moment looks lost.
- The world prompt sits on the tree, often across the hero's head. It works, and it is easy to miss in a crowd.
- The toddler card and the ride hint can both be on screen the first time.
- D-pad left/right while riding no longer open the journal. That is the switch. On foot they still do.

Proposals:
1. A short "behind you" caption for the first second of the glide, so the lost first frame is explained.
2. Lift the world prompt above the hero's head by another metre when it would cover the face.
3. One card only: if the toddler beat is up, hide the ride hint until they are off.
4. Let a parent turn ridefeel, the prompt button, and the toddler beat off in Settings, not only with a URL.

2026-12-13 | Grok | Camera: the four notes above, then a boom that stays out of solids, a crown that steps aside, finger orbit and pinch, and a side view for a talk.

Done from the list above: 1, 2, 3 and 4.
- For the first half-second after you mount, a line at the top says the camera is catching up behind you (RU: «Камера догоняет и встаёт за спину»).
- If the world prompt would sit on the face, it moves up.
- While the toddler Dismount card is up, the ride hint stays hidden.
- Settings → Controls has the same four switches as the URL: camera, ride feel, the prompt button, the toddler beat. A URL still wins. They are remembered on this phone.

Camera (`?cam=0` is the old boom; a person gets the new one; a headless test stays on the old one unless `?cam=1`):
- The boom shortens when it would sit inside a trunk, a stone or a wall. It does not slide sideways out of a rock.
- A crown between the lens and the hero shrinks out of the line and grows back. The whole forest shares one material, so one tree cannot turn to glass without fading every tree of that kind.
- One finger on the look side orbits the camera. Two fingers pinch to zoom (about 2.4–9 m). When the finger lifts, the view eases back behind the hero. Aiming still turns the body.
- In a conversation the camera eases to a side view of the two speakers.

Still rough:
- The before shot (`?cam=0`) has a dark crown filling the left of the frame. The after shot is the same place with that crown gone, so the path and the hero read. It is a shrink, not a glassy tree.
- Pulling in for a stone that was parked in the boom does bring the camera closer. A wide crown whose origin is off the line can still cover the hero's legs.
- The talk frame is from the side, and a crown can still sit between the two people.
- The four Settings switches are under the "who is playing" cards. On a 440px-tall phone you have to scroll the panel to see them.
- The glide line and the one-time ride hint can both be on screen for that first second. The toddler card is the case that hides the ride hint.

Proposals:
1. A per-tree glass, so the crown stays and you see through it, instead of it shrinking away. That needs a shader the shared forest material can carry one instance at a time.
2. The first pinch should say "two fingers zoom" once. Nothing on screen says so now.
3. In a talk, step the camera sideways until the line between the two speakers is clear of crowns.
4. Put the four switches inside "Look and camera", already open, so a parent does not have to scroll past the profile cards.
5. When the boom pulls in close, lift the world prompt again. Ninety-six pixels is not always enough when the tree fills the frame.

2026-12-13 | Grok | Glass on the crown in the way, the pinch line, a clear talk, the switches in Look and camera, a closer lift, and a gallop lens that does not jump on a hop or a dismount.

Done from the list above: 1, 2, 3, 4 and 5.
- A crown on the line between the lens and the hero is dithered (a screen door), on the material the whole forest already shares. The batch stays one draw per mesh. `?cam=0` leaves the uniform off, so the picture is the old one.
- The first pinch shows "Two fingers zoom the view." once. It is remembered.
- A talk tries the near side, then further out, then the other side, and takes the first line that is clear of a trunk or a wall.
- The four switches sit inside Look and camera, under Auto camera behind.
- A short boom lifts the prompt further (132 px under 3.4 m, 168 px under 2.4 m).
- Gallop opens the lens by 5 degrees and the boom hangs back a little more. A canter opens it by 2.5. The eye rises and falls at 2.4 m/s, so the hop from #1549 (about 0.58 m) and stepping off the horse do not snap the view in one frame.

Draws at camp, 956×440, low, shadows off: 78 with `?cam=0`, 76 with the new camera. Both under the 146 shadow cap. Tree batches 7 and 7. Triangles 202k and 201k; the gap is the animals in the frame, not a new mesh.

Still rough:
- The dither is a screen door, not a soft glass. Up close the holes read as a pattern.
- A crown that only clips the corner of the frame, with its trunk off the line, stays solid.
- The gallop still and the hop are not the same frame. The hop test is the eye speed: one frame of a 0.58 m rise moves the eye a few centimetres.
- Not checked on a real iPhone.

Proposals:
1. A softer dither (a few bigger holes, or a noise that follows the leaves) so it reads as leaves rather than a screen.
2. The pinch line can sit on the ride hint. Park it under the minimap when the ride hint is up.
3. While galloping, ease the FOV back in as soon as the horse drops to a trot, a little faster than it opened, so a stop does not stay wide.
4. The hop from #1549 is on another branch. When that lands, watch one real jump on the phone: the eye cap is 2.4 m/s and may still feel a beat late.

2026-12-13 | Grok | Photo mode, three short fly-bys, buzzes, and a calmer camera.

- Photo (`?photo=0` hides the button). The world pauses. One finger orbits inside about 2–8 m of the hero, a pinch sets the lens (shown in millimetres). Focus and blur are sliders. The HUD hides. Save writes a jpeg; the blur is painted on that file, not as a second scene pass, so the live frame does not gain a draw.
- Fly-bys (`?cine=0` off; a headless test stays off unless `?cine=1`). First time you mount, first time you stand in camp, and one sunset. About eight seconds, a Skip tap, and that beat does not play again.
- Vibration uses the buzz the game already had (`navigator.vibrate`). iPhone Safari often has no Vibration API, so a phone with no buzz stays quiet rather than inventing a native bridge that is not in the app. Mount was already a horse buzz. Jump, landing and an axe hit are new patterns. `?haptic=0` and the Settings switch (it also turns the parental vibrate flag) silence them. Battery saver and the OS reduce-motion still silence them.
- Look sensitivity, invert, camera-behind and button size were already in Controls. Their labels now say so in RU and EN. Camera sway is a new switch (`?sway=0`): shake, the gallop lens widen and the extra gallop lag drop to a small remainder. A phone that asked the OS for less motion starts calm until you turn sway on.

Draws at camp, 956×440, low, shadows off, nothing flying and no photo open: 77 and 77. Both under 146. Tree batches 7 and 7.

Still rough:
- The saved blur is a disk around the middle of the picture, not a true depth of field. A tree in front of the hero can stay sharp while the grass at the same depth goes soft, or the other way around.
- The fly-by is one arc, not a cut that knows where the sunset actually is. It circles and rises.
- There is no native iOS haptic bridge in this repo. On an iPhone the new patterns do nothing until the browser grows `navigator.vibrate`.
- Not checked on a real iPhone.

Proposals:
1. A real depth read for the saved photo, still one scene render, so the blur follows the world and not the middle of the frame.
2. Point the sunset fly at the sun instead of a fixed circle.
3. If a native shell ever appears, send the same jump, land and axe patterns through it.
4. A calm preset that turns sway off, drops the gallop lens and turns vibrate off in one tap.
