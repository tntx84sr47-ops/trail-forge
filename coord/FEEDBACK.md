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
