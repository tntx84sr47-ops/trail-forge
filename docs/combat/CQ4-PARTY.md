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

## Next stages (planned)
- An e2e on two pages (a G45-style rig) once the headless tests are green.
