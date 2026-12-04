# T-36 W9: room bandwidth with interest management

**Setup:** a `RoomSim` with 3 members (adult, child, adult), seed 11, state frames at 4 Hz, measuring bytes/s per player of the JSON wire diffs (events not counted).
- "together": the three walk in circles close to each other.
- "spread": they walk away from each other in three directions.
- v2 rooms: the v2 game is swapped into the RoomSim, because RoomSim has no `worldV` yet (that hook was requested in W7).

Commands:
- `npx tsx scripts/bandwidth-w9.mts` (120 s per case)
- `tests/world2-w9-interest.test.ts` (30 s per case, v2, gate: at least 35 % less)

**What a phone draws** (`client/src/world/lod.ts`, `actors/fauna.ts`): at most 4 animals, within 70 m on the ground or 90 m for birds, and at most 3 villagers within 80 m. "Drawn stale" counts how many of those, sampled every 5 s off-phase, differ from the server's state.

| case | room-sim 50 m AOI | W9 interest | saved | drawn stale: AOI → W9 |
|---|---|---|---|---|
| v1 together (74 animals) | 14 286 B/s | 13 649 B/s | 4 % | 124 → 0 |
| v1 spread | 9 357 B/s | 8 387 B/s | 10 % | 153 → 0 |
| **v2 together** (372 animals) | 15 138 B/s | 9 365 B/s | **38 %** | 27 → 0 |
| **v2 spread** | 11 882 B/s | 6 666 B/s | **44 %** | 152 → 0 |
| v2 together, 30 s (vitest) | 17 040 B/s | 9 705 B/s | 43 % | 0 → 0 |
| v2 spread, 30 s (vitest) | 14 904 B/s | 8 322 B/s | 44 % | 7 → 0 |

## Why

- **The AOI's weakness:** inside 50 m it is live; everything else, every animal in the world included, refreshes on every 20th frame.
  - In v2 (372 animals) that refresh burst is most of the traffic.
  - Animals the phone draws but that are 50–90 m away can be 5 s stale.
- **W9:**
  - The few entities a phone can draw are always live.
  - The next few refresh at 2 Hz.
  - The rest of the world trickles one entity per frame (each one every 40 s).
  - Spawns, despawns, reorders and mob mode changes go out at once.
- **v1 gains little:** the v1 map is small, so most of its 74 animals sit inside the drawn and next-ranked circles.

## Further savings (not WORLD files)

- Animal `y` is 18 % of animal bytes, and the client could ground animals itself (wire.ts / fauna, COMBAT and client lanes).
- One object set per moved entity instead of four field paths (`multi.ts` diff, shared).

## Hook

COMBAT owns `server/world/room-sim.ts`. The requested hook is in `docs/requests.md` and `coord/inbox-claude.md`: `viewFor` delegates to `interestView` for v2 rooms, about 5 lines.
