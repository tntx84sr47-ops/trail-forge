# W2-02 — the Nightly M5 red was a world without trees (LIVEOPS, 2026-12-12)

`tests/m5-online-client.test.ts` («a guest chops…») failed with `undefined.x` in about half of the test ORDERS
(`--sequence.shuffle --sequence.seed=`: 1922119967 — the old Nightly red — and 2, 3, 7, 8 red; 1, 4, 5, 6 green). It is not a
test-order bug: the hub draws the room code from its random stream, the room code gives the world seed (`roomSeed`), and
some seeds produce a **v1 world with no tree at all**.

**Cause.** `spawnResources` (create-game.ts) only places a node on ground 5.2–22 m high. In low-lying seeds the dry land near
camp is 2–4 m (water ≈ 1.7 m), so almost nothing is placed. Sample of 400 seeds (moontrail v1): **105 with < 20 trees, 30 with
none, 12 without stone**. Online family rooms are v1 (`createRoom(kind)` sends no worldV) → ~1 new family room in 4 had too
little wood, ~1 in 13 none. Solo (seed 42) and v2 worlds are not affected (v2: 0 of 400).

**Fix.** A world whose strict generation has < 20 trees or < 20 stones is generated again with the floor at
`min(5.2, water + 1 m)` (same rng draws, state restored); every other world is byte-identical. 400 seeds after: 1 with
18 trees, 0 without trees or stone. Resource nodes are not saved (regenerated from the seed on every load), so existing poor
rooms get their trees on the next open; `shared/resource-clear.ts` leaves out a node that would stand on a player's own
build (`applySaveBlob` hook).

Proof: M5 with 55 orders (the 5 old red seeds + 50 more) 0 red; `tests/liveops-w2-02-low-worlds.test.ts` (5, 4 red on main).
Not viewed in the client: the room code is random, a low world cannot be picked from the UI.

**Exposed (fixed by ITEMS I-H10, #1445):** `tests/items-iq4a-catalog.test.ts` «fiber / hide: the caravan never quotes inside the village counter» passed
only because its room(9) was such a poor world; on main the same check fails on 8 of room seeds 1–14 — reported to ITEMS
(owner of market.ts / orderbook.ts), fixed in #1445 before this PR merged.
