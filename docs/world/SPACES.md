# SPACES — dungeon and arena spaces of world v2 (contract, T-36 W8)

Owner: WORLD (claude3). Code: `shared/world/spaces.ts`. Consumers: COMBAT (`shared/combat/dungeons.ts`, `arenas.ts`
through `shared/combat/space-provider.ts`), ChatGPT art (slot names), quest sites (WORLD).

## What a space is
There is no separate interior layer yet (no underground mesh, no teleport). A **dungeon space** is a strip of
surface ground: the **boss room** at the boss arena, a straight **corridor** of `length` = 70 m (`DOOR_AT` in
dungeons.ts) and the **door** at its far end. An **arena space** is the arena circle itself. Everything is
deterministic: the same seed and map give the same spaces on every phone and on the server. No RNG from the game,
no clocks.

## Frame
Same local frame as COMBAT's `DungeonSpace` (space-provider.ts): `along` = metres from the boss room toward the
door, `side` = metres to the right of that line. World point: `toWorld(d, along, side)`.

## Types (shared/world/spaces.ts)
```ts
type SlotKind = 'door' | 'boss' | 'spawn' | 'puzzle' | 'lantern' | 'exit';
interface SpaceSlot { name: string; kind: SlotKind; along: number; side: number; x: number; z: number }
interface Circle { x: number; z: number; r: number }

interface WorldSpace extends DungeonSpace {      // DungeonSpace = id, entrance, chapter, region, mapId, boss, holds, x, z, fx, fz
  kind: 'dungeon';
  seed: number;          // interior layout seed: hash(world seed, space id); art/puzzle layout may use it, gameplay must not
  length: number;        // 70 (door at along = length)
  door: Circle;          // entrance trigger: the door circle (r = DOOR_R = 6)
  footprint: Circle[];   // ground the space occupies (boss room r 14 + corridor circles every 10 m, r 7)
  slots: SpaceSlot[];    // see "Slot names"
}
interface ArenaSpace { kind: 'arena'; id: string; space: string; x: number; z: number; r: number; footprint: Circle[]; slots: SpaceSlot[] }

function world2Spaces(seed: number, mapId: MapId): { dungeons: WorldSpace[]; arenas: ArenaSpace[] }   // memoised
function spaceSlot(s: WorldSpace | ArenaSpace, name: string): SpaceSlot | undefined
const WORLD2_SPACES: SpaceProvider                 // v2: world2Spaces(...).dungeons; v1: V1_SPACES unchanged
```

## Rules
- Boss room centre = the boss arena of that space as served by the spawn provider (arenas.ts fights there), so
  dungeons.ts and arenas.ts agree. v1 is untouched (`V1_SPACES`).
- Corridor direction: of 32 candidate directions (a coarse pass over every other one, then the full score around
  the three best), the one whose whole corridor (boss room → door) is on dry ground
  (above `waterLevel + 0.6`, not in a river), with the gentlest slope, and whose door lies nearest a trail. Ties
  are broken by the direction index, not by RNG.
- Footprints never cover water, rivers or a village circle; arena footprints are the arena circle.
- `chapter`, `region`, `mapId`, `boss`, `holds` are exactly what V1_SPACES gives (from data/world-map.json and
  data/arenas.json).

## Slot names (stable; art and puzzles key on them)
Dungeon:
- `door` (along = length), `exit` (= door, the way out), `boss` (along 0).
- `spawn_1..4` (along 62, 54, 46, 38; side alternating ±2).
- `puzzle_1..4` (along 54, side −4, −1.5, 1.5, 4).
- `lantern:<id>` for every lantern of data/world-map.json whose `space` is this dungeon, at its `local: [side, along]`
  (e.g. `lantern:lake` in `flooded_shrine` at side 0, along 65).

Arena: `boss` (centre), `spawn_1..6` on a ring at 0.7 r, `exit` on the ring toward the camp.

## Producers that use it (WORLD)
- `shared/quest-sites.ts` (v2): a lantern whose `space` is set is placed at its `lantern:<id>` slot. This makes
  `lantern:lake` reachable: the authored x, z is the middle of the lake.

## Hook
`setSpaceProvider(WORLD2_SPACES)` once at module load, in the WORLD block of shared/create-game.ts, next to
`setSpawnProvider(WORLD2_SPAWN_PROVIDER)`. It delegates by `state.worldV`, so one server can run v1 and v2 rooms.
