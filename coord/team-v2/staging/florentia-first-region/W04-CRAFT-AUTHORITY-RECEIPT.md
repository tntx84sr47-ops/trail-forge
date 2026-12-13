# W04 P0: timed craft reaches the authoritative quest once

Verified 2026-12-13 against main read-only snapshot `7b2165589f79b5e9cb4bab6b6befc523cf705925` in a disposable checkout. This is a staging candidate, not a change to main, an owner-path edit or a deployment.

**Supersedes the drain-side patch in the old receipt. Do not apply both.** Baseline: 4/10 pass, 6/10 fail: the local Family/Hardcore loop with immediate draining and all four authoritative RoomSim Family/Hardcore × host/guest scenarios made one cloth and emitted one event but did not advance Q1. On two targeted controls the old drain-side candidate failed 2/2: one immediate server command jumped over two consecutive identical requirements, and a standalone online-style player tick advanced local quest state before server confirmation.

[W04-CRAFT-AUTHORITY.patch](W04-CRAFT-AUTHORITY.patch) processes only timed craft completions from the full authoritative tick. After guest slices are restored, it feeds the exact emitted events to shared Q1 before serialization and drain. Event identity prevents reprocessing in the next world phase. RoomSim's immediate-command pipeline, private event routing, online player-only prediction, save schema, existing world-scoped rewards and all external command contracts are unchanged. No new signal is accepted from a client.

**After: 74/74 Vitest cases across 8 suites**, including 10/10 focused cases. Actual RoomSim + wire diff application to both replicas: queue survived save/reload; only the right member received the craft event and cloth; both peers saw the same quest step; subsequent immediate craft moved it once; a second restart preserved it. Also passed local Family/Hardcore save, no-drain deduplication, prediction isolation, snapshot/restart, replay hashes and workshop/village coverage. Only the quest definition is mocked; the recipe, room, save, wire and quest engines are real.

Reproduce in a current disposable checkout from the pinned base: `git apply --check W04-CRAFT-AUTHORITY.patch`, apply that patch, copy [w04-craft-authority.test.ts](w04-craft-authority.test.ts) to `tests/`, then run:
```sh
npm run test:vitest -- tests/w04-craft-authority.test.ts tests/room-sim.test.ts tests/b1-room-restart.test.ts tests/b1-replay.test.ts tests/m4-player-tick.test.ts tests/items-ip3-workshops.test.ts tests/world-village-day.test.ts tests/q1-quests.test.ts --maxWorkers=3
```
SHA-256 patch `709ce7016aa1533add1fc8b5904281682494f0dfc21b8751c62de226366f72ea`; test `13a58dfde08a5e860f83906c9cc813dd15084b47b9e55fe8ee5cb30c72181f60`.

Remaining gate: Cursor confirms the shared hot-file ownership/integration; W04/W05/WORLD bind an approved existing private actor and take a real device/browser map → workshop → report/reload run. RoomSim and wire coverage are not a browser, WebSocket transport or real Florentia quest playthrough. No map/default/terrain/GPS or live-quest changes.
