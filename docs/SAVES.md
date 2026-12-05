# Saves (ITEMS I10)

Two kinds of save exist:

| Kind | Written by | Read by | Format |
|---|---|---|---|
| **Save code** (solo; autosave in IndexedDB, «Export», backup file `.tfsave`) | `serializeState` (shared/save.ts) | `deserializeSave` → `applySaveBlob` (`importSave` command) | base64 of JSON `{ v, seed, mapId, score, worldV?, state }` |
| **Room snapshot** (family room on the server) | `game.serialize()` via `RoomSim.save()` | `RoomSim` constructor → `game.deserialize()` | plain JSON of the whole state (all members' slices) |

A backup file is the save code with a header line: `TRAILFRONTIER-SAVE v4` + the code (`saveFilePayload`, `codeFromSaveText`).

## Versions and migrations (`SAVE_VERSION = 4`, `MIN_SAVE_VERSION = 1`)

| v | What it knew | Migration on load (`migrateSave`) |
|---|---|---|
| 1 | inventory, vitals, builds only | world sim (villages, npcs, caravans, raids) dropped → regenerated from the seed |
| 2 | + world sim, coins, tool levels … | `familyMode` defaults to **true** (Family) |
| 3 | + `familyMode` | vitals without `level` get level 1 |
| 4 | + level maxima re-derived; ITEMS fields (equipQ, itemSeq, toolDurability, market with escrows) | — |

After the version steps, the ITEMS hook (`applyItemsSave` → `migrateItems`) turns old plain rows of durable gear into Standard
instances with full durability; nothing is removed or downgraded. Recipes opened by stations are not saved: they are derived
again from the builds (I6). A save from a **future** version is refused (the game is never "downgraded" into a newer save).

The repo history starts at v4, so the v1–v3 fixtures are built from the shapes `migrateSave` describes.
Fixtures: `tests/fixtures/saves/v<N>-*.tfsave` — `tests/items-i10.test.ts` requires one for every version from 1 to current
and loads, plays and checks each. When you raise `SAVE_VERSION`, add a fixture saved by the last build of the old version.

## Hardening (I10)

- `shared/migrate/items-save-guard.ts` `guardSaveBlob` runs inside `deserializeSave` before the migration. It drops only what
  the game could not use anyway, so `applySaveBlob` keeps the new-game default:
  - a top-level field of the wrong type (`inventory: {}`, `coins: "x"`, …);
  - list entries that are not records (`npcs: [null]`) and item rows without an id; a broken count becomes a sane integer;
  - nested values whose container type differs from a fresh game's (a village whose `buildings` is a string → the world lists
    are regenerated from the seed, never half-loaded; a broken build/farm/horse entry is dropped alone; a broken nested
    record in quests/story/market gets the fresh default);
  - the market's escrow parts get their lists back (what `ensureWo`/`ensureFr`/… build).
  Every save the game writes passes untouched (tested on 12 seeds fresh and played, a v2 world and a rich world).
- Before I10 such a save made `importSave` throw half-way through `applySaveBlob`: the running game was left half-replaced.
  Now every field, two levels deep, with 7 kinds of junk (500+ variants per run) load or are refused without an exception.
- A refused code says why (`saveErrorKey`, RU/EN, kid texts): empty, not a save code, **cut off** (copied only partly),
  from a newer game version, too old. The running game is not touched.

## Nothing is lost

`tests/items-i10.test.ts` compares the exact item/coin ledger (shared/invariants.ts: every unit, every uid with grade and maker,
every coin, escrows on the exchange / work orders / freight / production included) before and after:
- a solo save → load → save → load of a rich world (graded, worn, broken, crate contents, open orders, a work order, a freight);
- a room snapshot with two members, one offline.

## Size budget

| World | Save code |
|---|---|
| fresh (seed 1) | 37 420 chars |
| rich (I10 test world) | 46 540 chars |

Budget pinned by the test: fresh ≤ 60 KB, rich ≤ 100 KB. Most of a fresh save is the world sim (villages, NPCs).

## Family-world safety rule

Family worlds are never auto-deleted or broken by updates:
- the room keeps a snapshot it cannot load verbatim and never overwrites it (`RoomSim.loadFailed`, `save()` returns the original);
- a world version mismatch (v1 ↔ v2) refuses the load instead of replacing the world (WORLD lane, `saveFitsWorld`);
- a solo code that cannot be read is refused with a reason; the game in progress stays as it was;
- old item rows are upgraded, never deleted; broken gear stays repairable.

Not covered yet (suggestion): the room snapshot path (`game.deserialize`) has no field-type guard; a hand-edited snapshot with
wrong types could still throw while the room starts.
