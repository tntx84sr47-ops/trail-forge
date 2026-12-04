# B1 K2 — determinism, replay and the desync detector (COMBAT, claude5)

## What is deterministic
The shared sim (`createGame`) is a pure function of: seed + map, the ordered RoomSim calls (joins, leaves, placements, commands) and the step batches. Combat code (`shared/combat/**`) uses no `Math.random`, `Date.now` or `performance.now` (pinned by a test, audit A). The rest of the shared sim **does** read the wall clock (parental timers, labor regen, speech bubbles, Jacqueline emotions); a recorded or replayed room therefore runs the game against a **virtual clock**: `clock0 + tickNo × 50 ms`. Live rooms keep the real clock (offline labor regen and parental limits stay real-time).

## Recording
`new RoomSim({ seed, mapId, hardcore, save, record: true })` → `sim.log: RoomLog`:
- `opts` (with `clock0`), `entries` in call order: `join`, `leave`, `place`, `cmd`, `adv {n}` (one `advance()` = n fixed steps + one event drain — the drain point matters for quest scanning, so it is part of the log),
- `hashes[tick]`: world hash after each advance that crosses a multiple of 20 ticks (one per simulated second).
Frames, viewers and `takeEvents()` only read the world and are not logged.

## Replaying
`RoomSim.replay(log, tamper?)` builds a fresh room from `opts`, re-runs every entry through the same RoomSim methods and compares the hash at every checkpoint → `{ ok, firstBad, checked, hash, tick }`. `firstBad` is the first checkpoint tick that differs (the bug happened in the second before it).

Headless:
```
node scripts/replay-combat.mjs                  # record the 10 scripted fights (tests/b1-fights.ts) and replay them
node scripts/replay-combat.mjs --save logs/     # also write logs/fight-<i>.json
node scripts/replay-combat.mjs logs/fight-3.json
```
Exit code 1 if any replay differs. Today: `all 10 replays bit-identical` (40 checkpoints each, 800 ticks, 820–1195 entries).

## Desync detector (live)
- `RoomSim.viewerHash(id)`: hash of what the server believes viewer `id` holds after its last frame.
- `RoomSim.probe(id)` → `{ tick, hash, cmds }` (last 20 commands of the room).
- tests/b1-net-k1.test.ts: the replica built from `addViewer` + frames equals `viewerHash` every second for 5 simulated minutes.
- Hub/client wiring (dev builds): requested in docs/requests.md ("B1 K2") — hub.ts is not in the COMBAT zone.

## Tests (tests/b1-replay.test.ts)
- 10 scripted fights (5 arenas × Family/Hardcore, 2–3 members, one member drops and rejoins) replay bit-identically at every checkpoint, also after a JSON round-trip.
- An injected `Math.random` nudge on a mob is caught at the first checkpoint after it; a log entry changed by 1.5 m is caught too.
- `probe()` returns tick, the viewer hash and the last 20 commands.
- Audit A: no `Math.random` / `Date.now` / `performance.now` in `shared/combat/**`.

## How to use it on a bug
1. Reproduce on a dev server room created with `record: true` (or a test), save `sim.log` as JSON.
2. `node scripts/replay-combat.mjs bug.json` — `DIFF … first mismatch at tick T` means something read state that is not in the log (a clock, `Math.random`, module state) in the second before T.
3. Bisect with `RoomSim.replay(log, tamper)` and per-tick `sim.game.stateHash()`.
