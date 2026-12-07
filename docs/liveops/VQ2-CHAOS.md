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
- ~~Hub-level crash chaos~~ done as VQ2-b below.

# VQ2-b — hub crash chaos (claim #341)
Test: `tests/vq2b-hub-chaos.test.ts` (~7 s). The real `Hub` (server/world/hub.ts) runs in-process with fake sockets, the
same as the Node server and the Cloudflare worker drive it. A family of three (Dad, Mom, Kid) plays for 300 seeded actions:
connect / reconnect with the saved token, drop, commands, time passing, finished saves, hours passing (backup ring) and
**crashes**. In a crash the store takes only the first 0–3 writes of the next autosave, and the last write may land
half-written (`torn`, 35 %). Then a new hub starts on the same store. Seeds 5 and 77: 23 and 29 restarts, 5 and 9 torn writes.

Checked after every restart and action:
- the room and every member a finished roster write held come back, with the same player id for the same token;
- the world opens at exactly the stored snapshot's tick, never older than the last save that finished;
- a torn world opens from the backup ring with the "restored from a backup copy" toast, never as a fresh world;
- every character in a world is on the hub roster (meta is written before worlds, so no orphans);
- offline members never lose hp; `checkInvariants` holds.

## Found and fixed: a damaged roster wiped every family's room codes
`Hub.init` parsed `meta` (players, tokens, rooms) in a `try`, and on failure **started empty**. The next autosave then
wrote the empty roster over it. Every family lost its room codes and tokens, and the worlds stayed orphaned under `sim:`.
This happened with no warning, against the owner rule that family worlds are never lost.
On today's stores a torn write is unlikely: Node writes through tmp + rename, and Cloudflare's multi-key `put` is atomic.
But any damaged `meta` (disk, a bad deploy, a manual edit) triggered it.
Fix in `server/world/room-backup.ts` (COMBAT), with two hook lines in hub.ts (`// ==== COMBAT ==== VQ2-b`):
- `saveMeta`: every roster write also lands as `meta:bak`. If one write is cut short, the other copy is whole.
- `loadMeta`: a `meta` that does not parse, or has the wrong shape, is kept under `metabad:<time>`, and the hub opens
  `meta:bak`. With no copy (a store from before this change), the hub starts empty as before, but the damaged bytes
  are kept for support.
- Tests: the three roster-guard cases fail on the old hub.ts and pass with the fix.

Cost: one extra small write per roster save (every 10 s, only when the roster changed).
