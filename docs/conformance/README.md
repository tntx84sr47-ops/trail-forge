# Conformance pack

Recorded Trail Frontier economy sessions (`RoomLog`, format `trail-frontier-roomlog-1`) for cross-client checks.
Each file: `{ format, session, finalHash, log }`. `log` holds the joins, commands, placements and time steps plus
per-second world hashes; replaying it with `RoomSim.replay(log)` must report `ok` and end at `finalHash`.

A native or other client port should replay the same files with its own implementation and match every hash.
`tests/lead-conformance-pack.test.ts` replays them from disk in CI, so an economy change fails there until the
pack is regenerated on purpose: `UPDATE_CONFORMANCE=1 npx vitest run tests/lead-conformance-pack.test.ts`.
Source script: `tests/economy-parity.ts`.
