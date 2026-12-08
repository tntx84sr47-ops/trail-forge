# CQ4 — party boss / dungeon progression, reconnect, fair rewards (COMBAT)

Source: coord/QA.md, *"COMBAT CQ4 P1: end-to-end party boss/dungeon progression, reconnect/authority, fair rewards and no duplication, accessibility and replayability"*. Claimed in HANDOFF (#299).

## Stage 1 (this PR)
**1. Trophy farming through a reload (fixed).**
- The arena records (`combat.arenas`: finishes, rematch wait) were not saved.
- After a reload the finish count read 0. The next finish was again a "first finish": a guaranteed trophy gear piece and no coins.
- The doc comment in arenas.ts said "keyed by the saved finish number", but the number was not saved.
- Now the save keeps the finish count and the rematch wait that is left; the extras sit next to the dungeons in the combat save.
- Old saves have none, so they behave as before.

**2. A member who drops mid-fight got nothing (fixed).**
- `payBoss` paid only online members standing inside the arena.
- Now every member who was inside while the boss was up is recorded (`combat.part`, not saved, because a fight does not survive a restart).
- A participant who is offline at the finish gets the same reward directly into their sleeping slice. It is paid once, because the finish is paid once. Reconnecting pays nothing more.
- Online members must still be inside, so walking off does not earn a reward.

**3. Found for ITEMS / Lead (not COMBAT code).**
- In a room only the host picks up ground drops; see coord/inbox-claude.md.
- Boss piles follow that rule (the active member gets piles, the others get direct payment), so boss rewards are fair today. Ordinary piles are not, for guests.

Tests: tests/cq4-rewards.test.ts, 3 tests, all red without the fixes:
- reload keeps the finish count;
- the rematch after a reload pays coins and keeps the wait;
- the room drop-out is paid once.

## Stage 2
- **Dungeon run across a drop-out, a reconnect and a reload (Family): checked, already correct, now guarded by a test.**
  - The run keeps its room while one member drops (the other carries on).
  - The returning member joins the same run.
  - A reload resumes at the room reached.
- **Boss pile ids (fixed).** A pile id now carries the boss (`bp<tick>_<boss>_<i>`), so two bosses finished on the same tick no longer share ids. The `bp` prefix stays, so `keepBossPiles` still holds them.

## Stage 3 (guards)
- **Hardcore, the whole party drops mid-run:** the run pauses and falls back to the last checkpoint room. Members who come back elsewhere do not resume it.
- **Hardcore, a member offline next to an attacking boss:** no health lost (offline = invulnerable, CLAUDE.md).

## CQ4-4 — a boss pile belongs to its owner (room)
- Found: since every online room member picks up ground drops (ITEMS fix), a guest — already paid straight into the bag — could walk over the host's ring of boss piles and take the host's materials and first-finish trophy. The host got nothing.
- Now every boss pile carries its owner (`own`, `shared/combat/boss-pile.ts`). Only the owner picks it up (`mayPick`, one COMBAT line in `shared/drop-pickup.ts`), and drop physics never merges piles of different owners (`sameOwner`, one COMBAT line in `shared/drop-physics.ts`). Piles from old saves have no owner: anyone, as before.
- Race: both members on the same pile in the same tick → the owner gets it, once. The owner survives a save.
- Tests: `tests/cq4-rewards.test.ts` CQ4-4 (3). The guest test fails when the hook is removed.
- e2e `tests/e2e/b1-boss-pile.spec.ts` (solo, the owner) still picks everything up; it now records toasts as they appear (they live 3 s and the screenshot step could outlast them — it failed on main too).

## CQ4-5 — two phones, a drop-out and a return (real room server)
- e2e `tests/e2e/cq4-coop-reconnect.spec.ts`, 956x440, real CDP taps on Strike, Hardcore room (adult profiles):
  host and guest both hit Tinnik; the guest's app closes (pagehide → autosave, page closed) and the server marks the guest
  offline; the host finishes the boss; the guest relaunches (same phone storage, the restored tab keeps its sessionStorage)
  and resumes the room.
- Checked through a new TF_TEST probe `/tf-test/boss?room&boss[&bar=N]` (`server/world/test-combat.ts`, one COMBAT line in
  node-server.ts): one finish; the guest's trophy waits in the sleeping slice (1 gear row) and is still 1 after the return,
  coins unchanged, no piles; the host's loot lies in piles that only the host owns. `bar=N` lowers the server bar so the
  finish takes a few real taps (Tinnik has 2280–3420 hp for two).
- **Fixed — the returning member was told nothing.** The trophy was in the bag, but no toast said so (a toast sent while
  the member is away reaches no phone). Now the payment to an away member keeps a note: a few seconds (3 s) after they are
  back online they see "While you were away your party dealt with the boss — your share is in your bag" plus the trophy
  (or coin) toast, once, only on their phone (RU/EN, kid variant ≤ 48 chars). Not saved: a server restart drops the note,
  never the reward. Test: `tests/cq4-rewards.test.ts` CQ4-5.
- Found (test rig, reported to Grok): `net.resume()` says hello before the async save restore, so a relaunch without the
  start screen's profile and without the tab's sessionStorage says `profile: child` — a Hardcore room then answers
  `hardcore_adults_only` (twice). With the title flow (startProfile) this does not happen; the e2e models a restored tab.
- Shots: `docs/shots/cq4-coop-finish-host-956x440.png` (host: trophy toast, piles at the boss),
  `docs/shots/cq4-coop-return-guest-956x440.png` (guest back: the notice + "Boss trophy: Cloth hat (Common)").

## CQ4-6 — fight accessibility (QA CQ4 «accessibility»)
- **Colour-free telegraphs.** The base decal (client/src/mobs/telegraphs.ts, not a COMBAT file) tells Family from
  Hardcore only by colour (amber / purple) and is translucent: on sand it is barely visible (shot `cq4-tele-aid-off`).
  When the player turns on either existing switch, **contrast** or **colorblind** (Family & PIN panel), a COMBAT overlay
  (`client/src/combat/tele-aid.ts`) is drawn on top with the same shape maths: a black outer and a white inner outline,
  dark world-space hatching (denser where the strike has already filled) and a white front line that sweeps with the
  time left. Shape, edge and time read without colour, on any ground. Off by default; one instanced mesh, 8 slots, at
  most one extra draw call while a telegraph is shown with the aid on; no per-frame allocations. Turning the switch off
  hides it at once.
- **Danger buzz.** When the local player stands inside a telegraphed shape (the server's own hit test, `inShapeAt`), the
  phone gives one short buzz through the existing haptics (`haptics.pulse('hit')`: only with a11y.vibrate on, not in
  battery saver or reduced motion, 85 ms throttle). Phones without the Vibration API (iPhone Safari) do nothing; no sound
  was added.
- **Resume banner.** A dungeon run that starts past its first room now says so: Hardcore «Back at checkpoint: room 2 of
  4 · <room line>» (RU «Снова с контрольной точки: зал 2 из 4»), Family «Picking up where you left off · <room line>»
  (no numbers: Family never loses progress).
- Tests: `tests/cq4-a11y.test.ts` (7); e2e `tests/e2e/cq4-tele-aid.spec.ts` (Tinnik's telegraph before / after a real tap
  on «contrast»; the overlay layer is hidden before and drawn after). Shots `docs/shots/cq4-tele-aid-off-956x440.png`,
  `docs/shots/cq4-tele-aid-on-956x440.png`.

## CQ4-7 — replayability: rematch twists and the arena best time (QA CQ4 «replayability»)
- **Twists** (`shared/combat/rematch-twist.ts`). Every rematch (not the first meeting) brings one of three twists,
  picked by the boss and the finish number (FNV hash + finish − 1, mod 3): the same after a reload, all three over three
  rematches, bosses start on different ones.
  - swift — wind-ups ×0.85 and recovery ×0.8; the telegraph floors (Family ≥ 1.2 s, Hardcore ≥ 0.6 s) never move;
  - restless — walks ×1.2, the quiet after a phase change ×0.5;
  - stubborn — stagger (net, lasso, hammer poise break) ×0.6.
  Timing only: no damage change, a Family hit still only tires, rewards stay ITEMS' table (no bonus added — the economy
  is ITEMS' and the owner's; suggested to ITEMS instead). The twist rides the wire (`tw`) and the phone says it once,
  when the boss comes within 35 m and the banner is free: «Rematch: swift — wind-ups come faster» (RU/EN).
- **Best time.** Each arena keeps its fastest finish (spawn → calmed/defeated, combat clock), saved with the arena record
  (`b` next to `w`/`cd`; old saves: none). The finish emits `boss` `time` {sec, best, record}; after the finish banner the
  phone shows «Calmed in 2:14 — the arena record» / «2:00 — new best! (was 2:14)» / «Time 2:31 · best 2:14». A boss that
  was already up before a reload has no start time, so that finish shows no time (never a wrong one).
- Hot lines: `shared/types.ts` one line (boss event `sec`/`best`/`record`, marked COMBAT).
- Tests: `tests/cq4-replay.test.ts` (8): cycle, floors, stagger/phase, arena twist + wire, record/slower/faster/reload,
  lines. e2e `tests/e2e/cq4-rematch-twist.spec.ts`: Tinnik's rematch shows its twist line, a real Strike tap finishes it and
  the banner reads «0:04 — new best! (was 3:05)» (SwiftShader game time). Shots `docs/shots/cq4-rematch-twist-956x440.png`,
  `docs/shots/cq4-rematch-time-956x440.png`.

## K16 — party grace window for boss bars (QUEUE-COMBAT-3, from the CQ4-5 finding)
- Before: a Hardcore boss bar was scaled for the members inside the arena on its spawn tick only. In the two-phone e2e
  the host walked in a moment before the guest, so Tinnik had 2280 hp for two (3420 is the party-of-two bar).
- Now (`shared/combat/bosses.ts` `partyRescale`, `PARTY_GRACE_SEC = 5`; `arenas.ts`): members who walk into the arena
  within 5 s of the boss's arrival still count. The bar grows once per new member, by the same points as its max (damage
  already done stays done), never down, never after the window, never in Family/Classic (LEAD's rule; puzzle bosses
  have no party scaling). `b.pt` keeps the party the bar is scaled for (server only).
- Tests: `tests/k16-party-grace.test.ts` (pure function + room server: in the window ×1.5, after it unchanged, Family
  unchanged); e2e `tests/e2e/cq4-coop-reconnect.spec.ts` now walks the guest in after the host and checks 2280 → 3420.
