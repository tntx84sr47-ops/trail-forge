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

## Next stages (planned)
- Dungeon run across a reconnect: checkpoints, owed rewards, the boss-room hold.
- Pile ids: two bosses finishing on the same tick give the same `bp<tick>_<i>` ids.
- Duplicate pickup races on the server: one drop, two members, the same tick (after the ITEMS fix above).
- An e2e on two pages (a G45-style rig) once the headless tests are green.
