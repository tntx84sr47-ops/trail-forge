# VQ2 — multiplayer chaos soak (room server)

LIVEOPS VQ2 P1 "save / rejoin / multiplayer chaos / rollback", part taken by COMBAT (claim #336).
Test: `tests/vq2-chaos.test.ts` (root vitest, ~9 s; no client imports).

## What it does
A seeded storm of 700 actions on one `RoomSim` (server/world/room-sim.ts), three runs: Family seed 7, Family seed 1234, Hardcore seed 99.
Each action is one of:

| share | action |
|---|---|
| 6 % | join or rejoin (ann / bob adults, max child; a child is refused in Hardcore — expected) |
| 5 % | leave (disconnect) |
| 4 % | a member disconnects next to a provoked wolf while someone else keeps playing; 3 s of play |
| 2 % | a member is put next to a live creature |
| 3 % | a stone pile dropped at the feet of one member (a second member placed on the same spot) |
| 2 % | server restart: `new RoomSim({ save: room.save() })`, everybody must rejoin |
| 53 % | a random command from a random online member: move / sprint / stop / look / hotbar / aim / fire / strike / jump |
| 25 % | advance 0.05–0.5 s |

## Invariants (checked after every action)
- no NaN / Infinity in any member's position or vitals; hp within [0, maxHp];
- **offline members never lose hp** (owner rule: offline characters are invulnerable);
- exactly one host; the online count matches the joins and leaves;
- `shared/invariants.ts` `checkInvariants` (no duplicated unique items, no bad stacks, no negative coins);
- stones in all bags + on the ground never shrink and never grow by a second copy of a pile (a pile is taken once;
  drop physics may merge it into a nearby pile, so its id alone is not the test);
- a restart loads the same world: same `stateHash`, `save → load → save` byte for byte, `loadFailed` false;
- every room life (between restarts) replays bit-identically through `RoomSim.replay` (K2), with the hand-made changes
  (piles, wolves) re-applied at the same tick through `tamper`;
- the same seed gives the same storm.

## Does it catch real bugs? (mutation check, 2026-12-07)
Letting creatures see offline members (removing the `online === false` skip in `shared/combat/mobs.ts` players list)
fails the Hardcore run at once: `offline ann lost hp 100 → 88.03`. Family runs cannot show it (Family hp floor is 1 and
creatures do not hurt) — expected.
While building it two things looked like bugs and were not: piles "vanishing" were merged by drop physics into a
nearby stone pile; replay "divergence" was the test's own hand-dropped piles (now replayed through `tamper`).
No room-sim bug found; no game code changed.

## Not covered here (already covered elsewhere)
- unloadable / corrupt saves are kept byte for byte: `b1-room-restart`, `g144-room-load-failed`;
- hourly backup ring and automatic restore (rollback): `b1-room-backup`, `b1-room-snapshot-guard`;
- frames and viewers under churn: `b1-room-frame-cache`; long ecology soak: `b1-ecology-v2`.

## Next
- fast-check (MIT) model-based commands would shrink a failing storm to the shortest action list — PILOT in its own
  dependency PR if the storm grows (registry row 2026-12-07).
- Two-process chaos (real WebSocket hub, kill -9 mid-autosave) is the remaining VQ2 piece; it needs the hub, not RoomSim.
