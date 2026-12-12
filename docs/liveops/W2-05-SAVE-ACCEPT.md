# W2-05 SAVE-SERVER-ACCEPT — Agent05's blocked acceptance, executed (LIVEOPS, 2026-12-12)

ChatGPT Agent05 (PR #1036, branch `review/agent05-save-rejoin-20261209` @ `43b1b7dd`) wrote a private full-game runner
(`AGENT05-run-private.mjs`: 9 existing suites + 8 opt-in groups / 37 cases on the real Hub, RoomSim, PreMigrate and save
code, in-memory stores, no network, no live data) but could not execute it. Executed here on a clean checkout of
main `ebeb689c` + the review files (Node v22, locked deps).

## Run 1 — main as it was
Baseline suites: **57/57 PASS** (all 9, minimum counts met). Opt-in groups: **22/37**.

| Group | Result | Verdict |
|---|---|---|
| pre-migration (crash between the store writes of `beforeOpen`) | 6/9 | real, rare: a crash mid-rotation can lose the older pre-update copy / mislabel it → stage 2 |
| shared-keys (`keepPreMigration` + PreMigrate share slots) | 1/3 | real, labels only: bytes kept, «from» label wrong after a same-build normalisation → stage 2 |
| real-hub-restore | 1/4 | **real**: a damaged copy was written over the live world (kept only as `simbad:`); a refused restore dropped the pending autosave; undo kept the disk bytes but not the newer live progress |
| actual-capital-save | 2/4 | **real**: `newGame` replaced `state.market` and wiped `market.capital` → the next reload granted the starting capital AGAIN (test: 7 coins → 150, treasury 1 → 100) |
| actual-ack-reconnect | 2/2 | PASS |
| sequential-undo (`PreMigrate.restore`) | 3/7 | **real**: two restores in the same clock tick overwrote the first undo copy; restoring the copy the room already has wrote a redundant undo |
| rotation-edge | 3/4 | stage 2 (same cause as pre-migration) |
| wire-two-client-rejoin | 4/4 | PASS |

## Fixes (stage 1, this PR)
- `shared/create-game.ts` (LIVEOPS hook, 2 lines): `newGame` keeps `market.capital` (Agent05's capital patch).
- `server/world/hub.ts` `restoreWorld` (LIVEOPS block): the chosen copy is read and test-opened (`copyLoads`, same test as
  the daily restore's `loadsCleanly`) **before** the live world is detached → `no_copy` / `copy_unreadable` leave the room
  and its pending autosave untouched; the live progress since the last autosave is kept as `simbad:<code>:<t>:live`.
- `server/world/room-premigrate.ts` `restore` (LIVEOPS lines): no-op when the room already has that copy; undo keys are
  unique (`freeUndoKey`: `<key>`, `<key>.1`, …; the same bytes reuse their key).
- `client/src/ui/s1-ui.ts`: RU/EN texts for `no_copy` and `copy_unreadable` (before: the owner saw «Возвращаю мир…» and nothing).

## Run 2 — with the fixes
Baseline **57/57**, opt-in **32/37**: real-hub-restore 4/4, actual-capital-save 4/4, sequential-undo 7/7, ack 2/2, rejoin 4/4,
pre-migration 7/9, rotation-edge 3/4, shared-keys 1/3. The 5 reds left are the rotation/shared-slot cases (stage 2).

The 21 cases of the fixed and passing groups are now a normal vitest: `tests/liveops-w2-05-save-accept.test.ts`
(fixtures copied verbatim to `tests/qa05/`), so CI guards them.

Reproduce: check out PR #1036's `coord/replies/chatgpt/` onto main, commit it locally (the runner wants a clean tree), then
`node coord/replies/chatgpt/AGENT05-run-private.mjs $(git rev-parse HEAD)` → `summary.json` in the printed receipt dir.

## Stage 2 — crash-safe rotation and the shared slots (second PR)
- `room-premigrate.ts` `beforeOpen` (Agent05's PREMIGRATE patch, marked LIVEOPS): slot 1 is rotated first, then ONE pending
  record (`simpre:<code>:info:pending`: new slot 0 bytes + menu records + build stamp) is written and applied; the next
  open finishes a pending record left by a crash, so the ring is never rotated twice and no copy is lost or mislabelled.
- `room-daily.ts` `keepPreMigration` → `shiftPreInfo` (new, room-premigrate.ts): the second writer of the same slots moves
  the menu records with the copies («World before update» never names the wrong copy).
- Agent05 runner: **37/37** + baseline 57/57. Real process kills (`AGENT05-NODE-CRASH-RUNNER.mjs`: SIGKILL before/after each
  store write, Node file store, payloads 10 B and 200 000×): main **8/16**, stage 2 **24/24** (and 16/16 in its baseline set).
- vitest: the 3 groups + the SIGKILL matrix are in `tests/liveops-w2-05-save-accept.test.ts` (9 tests; on main's code 4 fail).
