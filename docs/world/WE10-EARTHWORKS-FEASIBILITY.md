# WE10: player earthworks on world v2, feasibility and terrain-delta design (T-36)

This is a WORLD review of ChatGPT's EARTHWORKS-1 (`review/chatgpt-earthworks`: `docs/world/EARTHWORKS-1.md`, `earthworks-reference.mjs`) against the real engine.

**Status:** design only. Nothing in the game changes terrain. The live v2 ground stays exactly as the golden test `tests/world2-audit-b.test.ts` pins it.

## 1. Measured: how much of the v2 world can take an earthwork

`scripts/earthworks-feasibility.mts` runs ChatGPT's read-only survey against the real v2 terrain (seed 42).
- The protection mask is built from the engine's own data (WE10 protection set v0, section 3).
- Sites are every 40 m inside the play square, keeping only those whose centre is free land.
- Each shape tries four orientations.
- A terrace or yard is level at the centre height; a road follows the slope, capped at 12 %.

Raw output: `we10-feasibility.json`.

| shape | free sites | survey passes | needs edge review (> 0.5 m) | earth moved p50 / p90 | main rejections |
|---|---|---|---|---|---|
| garden 8×6 m | 2124 | **94 %** | 40 % | 6 / 18 m³ | waterline 71, road 26 |
| terrace 20×8 m | 2124 | **90 %** | 66 % | 33 / 88 m³ | waterline 107, road 56, depth 24 |
| yard 24×16 m | 2124 | **77 %** | 82 % | 113 / 292 m³ | waterline 183, depth 178 (ridge), road 85 |
| road segment 40×4 m | 2124 | **90 %** | 56 % | 30 / 69 m³ | waterline 99, road 70 |

By region, terraces pass in 423/448 ridge sites, 564/601 meadow, 111/139 forest, 535/650 lighthouse and 268/286 lake. Yards drop to 287/448 on the ridge, because 3 m is not enough on steep ground.

What this means for gameplay:
- **Small works fit almost everywhere** a family would want them. The main blocker is low ground near water, which is a good rule anyway.
- **Edges matter.** Most terraces and yards leave an edge higher than 0.5 m. Retaining walls and edge stones (ChatGPT's kit) are the normal case, not a rare one. The bill must include them (ITEMS E15).
- A survey costs about 6 ms on a desktop, protection checks included, so about 15 ms on a phone.
  - That is fine for an authoritative check on commit.
  - A live drag preview should survey at most every 100 ms, or on release.
- The reference rejects anything past ±1000 m. The v2 play wall is ±990 m (`WORLD2_PLAY_HALF`), and the protection set uses that.

## 2. What a height change has to reach in this engine

A terrain edit is not one array. Every consumer below reads `heightAt` and must see the same heights, or players float, sink, walk through walls or desync:

| consumer | where | what it needs |
|---|---|---|
| game step (player, NPCs, animals, companions, builds placement) | `shared/create-game.ts` destructures `heightAt` from `terrainCtx` | a per-game `heightAt` that includes the deltas |
| base terrain | `shared/terrain.ts` `createHeightContext`, memoised per seed/map/version (`W2_CACHE`) | **must stay untouched**: it is shared by every game in the process and pinned by the golden test |
| nav grid | `shared/world/path.ts`, lazy cells cached per height context (`WeakMap<HeightContext, NavGrid>`) | a separate grid per (base, delta revision), or invalidate the cells under a delta tile |
| grounded resource nodes | `shared/world/step-v2.ts` `groundNode`: v2 nodes are grounded once | re-ground the nodes inside a changed tile |
| water | `shared/world/water.ts` (rivers, lake, bridge decks) | protected: earthworks never touch river corridors or the lake, so water needs no change |
| client ground mesh | `client/src/render/world2/terrain-stream.ts` + worker; `SampleCache` per lattice point | send the deltas to the worker and drop cached samples inside changed tiles; the next rebuild picks them up |
| client vegetation, rocks, signposts | placed once from `heightAt` at load | re-place what stands inside a changed tile (or forbid tiles with vegetation) |
| server rooms | `server/world/room-sim.ts`: one game per room, snapshots in `sim:<code>` | deltas live in the world save, so they travel with the snapshot |

## 3. Protection set v0 (what a player earthwork may not touch)

These are the engine queries used by the feasibility script. The production check must test the **whole footprint polygon plus its blend band**, not just samples (EARTHWORKS-1 is right that a sample mask is not enough):
- the play wall (±990 m);
- authored roads: `roadAt(x, z).w > 0`, or within 4 m of the centre line;
- rivers: `riverAt` within half the width + 4 m;
- the lake shore + 12 m, and any ground lower than the waterline + 0.6 m;
- the camp (25 m) and villages (radius + 10 m);
- dungeon entrances (30 m; the dungeon lift zone keeps its dry ground) and bridges (half length + 6 m);
- POIs (radius + 5 m), lanterns (8 m) and boss arenas (radius + 5 m);
- to add in production:
  - other players' builds and storages (`state.builds`, `PlacedBuild` x/z + footprint);
  - any player, online or offline, standing inside (offline players are invulnerable and are never moved);
  - resource nodes (cutting must not duplicate or delete them; re-ground or refuse);
  - quest sites (`shared/quest-sites.ts`).

## 4. Proposed data: versioned sparse delta tiles in the world save

```
state.terrainDelta?: {
  v: 1,                 // format version
  base: 2,              // world version the deltas belong to (a v1 world never gets deltas)
  rev: number,          // increments on every committed project (stale previews are rejected by rev)
  tiles: { [key: string]: string }  // key "tx,tz" of a 16 m tile; value = base64 Int16 grid 17x17, centimetres
}
```

- **Tile:** 16 m with 1 m posts (17×17 Int16 = 578 bytes; about 780 bytes as base64). It holds the height offset in whole centimetres, so it is exact and deterministic on every device and the server.
  - The 20×8 terrace above touches 2–4 tiles.
  - A family that builds 50 projects stores well under 200 KB.
- **Height with deltas:** `heightAt(x, z) = base(x, z) + bilinear(tile)/100` inside a tile, base elsewhere. With no deltas it is exactly the base, which a test must pin. The blend band (a 2 m ramp to 0 at the footprint edge) is baked into the tile values at commit, so reading stays a single bilinear lookup.
- **Never mutate the base:** the wrapper is per game: `withTerrainDelta(base.heightAt, state.terrainDelta)`. The memoised context and the golden hashes stay as they are.
- **Old saves:** no field means no deltas, so the world is unchanged. A v1 world never gets the field, because v1 terrain is frozen (A4 rule).

## 5. Commit flow (authoritative)

1. **Survey (client preview):** the read-only survey, as in the reference, on the current `rev`.
2. **Quote (server):** the survey again plus the full protection check, then the bill from ITEMS (volumes, edges, labour). It returns a preview hash that binds world, actor, footprint, `rev`, bill and expiry.
3. **Commit (server, one transaction):** recheck the hash, `rev`, rights and protection.
   - Take the escrowed materials (ITEMS E15).
   - Write the tiles and `rev + 1`.
   - Re-ground the nodes and builds inside the tiles; refuse instead if a build would be moved.
   - Invalidate the nav cells.
   - Broadcast the changed tiles (a small, rare frame field, not every snapshot).
4. **Client:** apply the tiles, refresh the ground mesh samples and nav cells in those tiles, and re-place local vegetation there.

There is no undo after commit; a reversal is a new funded project (EARTHWORKS-1 rule). That way no materials appear from digging and undoing.

## 6. Order of work (proposed, needs Lead approval for cross-lane hooks)

- **WE10a (WORLD, pure, no runtime change):** `shared/world/terrain-delta.ts` (tile format, encode/decode, bilinear read, `withTerrainDelta`, blend baking), the protection check on polygons, and tests: empty delta equals base exactly, determinism, conservation, polygon vs protected sets.
- **WE10b (WORLD + Lead):** the per-game `heightAt` wrapper (hot-file hook, create-game), per-revision nav cache, re-grounding, client mesh/worker refresh. Behind a flag and **off for existing worlds** until Viktor says so.
  - **WE10b pure part, done (not wired):**
    - `shared/world/terrain-live.ts` `createLiveTerrain(base, delta)` gives one game its own HeightContext (base + delta). With no tiles it returns exactly the base numbers; its heightAt is one stable function for the life of the game, so every holder (game.heightAt, client samplers) sees later commits. `sanitizeDelta` cleans a delta from a save or a frame. Hot-file hooks are in (10 lines, WORLD markers): the game loads earthworks from saves, `importSave` and room snapshots (`terrainLive.load`). Nothing writes a delta until WE10c. Tiles compile to numeric keys, so a read outside earthworks is one bounding-box test with no string building. Measured (tsx, 1M calls): base heightAt about 8 µs, live outside or inside a tile within the same noise (7–9 µs); the base noise dominates.
    - `apply(next)` accepts only a newer rev of a v2 delta, so a replayed or stale frame can never roll the ground back. It returns the changed tiles and resets the nav cells under them (`navInvalidateRect` in `path.ts`); routes then equal those on a fresh grid (test).
    - `regroundInTiles` puts nodes and builds back on the ground inside changed tiles.
    - On the client, `SampleCache.dropRect` forgets the mesh samples there, so the next graded rebuild picks up the new ground.
    - Client half: `client/src/render/world2/terrain-builder.ts` holds the worker's terrain state, pure and tested from the root. The worker takes `{ type: 'delta' }` and rebuilds at the current centre when tiles changed. The page exposes `applyDelta(d)` from `createGradedTerrainGeometry`; it posts the delta only when no build or morph is in flight, and applies grids strictly in order. So the morph raises or lowers the ground from exactly what is shown, over 0.6 s.
    - What is left for the hooks: create-game uses `live.ctx` instead of `terrainCtx`; the frame field calls `apply`; whoever receives the frame calls `applyDelta` on the terrain geometry.
- **WE10c (ITEMS E15, Grok G20/G21, COMBAT for room broadcast):** escrow and bill, preview UI, the `earthwork` command and its frame field.
- Start with **one small terrace or garden**, as EARTHWORKS-1 suggests; roads only after junction rules with the authored trail graph exist. Player roads would also need nav costs: today only `roadAt` gives road cost 0.45.

## 7. Open questions for Viktor

- May players reshape land in **existing** family worlds, or only in worlds created after the feature ships? The safe default is new worlds only; old worlds keep their exact ground.
- In Family mode, who may commission earthworks: adults only (PIN), like Hardcore and deleting a world?
