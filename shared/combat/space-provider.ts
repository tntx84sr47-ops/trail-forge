/**
 * B1 K4 — the ONE place where dungeon runs learn where a dungeon is (local interface until WORLD ships
 * `shared/world/spaces.ts` + docs/world/SPACES.md; then call `setSpaceProvider(...)` once at start-up).
 *
 * v1 (now): no interior geometry exists yet, so a dungeon is laid on the surface at its entrance
 * (data/world-map.json `dungeonEntrances`). The boss room is the boss arena (spawnProvider().arenas — v2 keeps
 * indoor arenas at their authored entrance). The other rooms lie on the approach path from the door to the boss,
 * along the direction toward the map origin (the camp side). Local coordinates: `along` = metres from the boss room
 * toward the door, `side` = metres to the right of that line.
 */
import type { GameState } from '../types.ts';
import worldMap from '../../data/world-map.json';
import arenasJson from '../../data/arenas.json';
import { spawnProvider } from './spawn-provider.ts';

export interface DungeonSpace {
  id: string;
  /** POI id of the entrance (poi:<entrance> is the "enter" quest signal, made by quest-sites.ts). */
  entrance: string;
  chapter: number | null;
  region: string;
  mapId: string;
  /** Boss arena id whose `space` is this dungeon (null: no boss). */
  boss: string | null;
  /** Arenas held while a run is before the boss room (the boss's and any annex of the same space). */
  holds: string[];
  /** Boss room centre, world metres. */
  x: number;
  z: number;
  /** Unit vector from the boss room toward the door. */
  fx: number;
  fz: number;
}

export interface SpaceProvider {
  name: string;
  dungeons(state: GameState): readonly DungeonSpace[];
}

interface Entrance { id: string; entrance: string; x: number; z: number; mapId: string; region: string; chapter: number | null; interiorSpace: string }
const ENTRANCES = ((worldMap as unknown as { dungeonEntrances?: Entrance[] }).dungeonEntrances ?? []) as Entrance[];
const INDOOR = (arenasJson as unknown as { arenas: { id: string; space?: string }[] }).arenas.filter((a) => a.space && a.space !== 'surface');
const SPACE_BOSS: Record<string, string> = Object.fromEntries(INDOOR.map((a) => [a.space!, a.id]));
const holdsOf = (space: string) => INDOOR.filter((a) => a.space === space || a.space!.startsWith(`${space}_`)).map((a) => a.id);

/** World position of a local point of a dungeon. */
export function toWorld(d: DungeonSpace, along: number, side = 0): { x: number; z: number } {
  // right of the "toward the door" line: (fz, -fx)
  return { x: d.x + d.fx * along + d.fz * side, z: d.z + d.fz * along - d.fx * side };
}

export const V1_SPACES: SpaceProvider = {
  name: 'v1',
  dungeons(state) {
    const arenas = spawnProvider().arenas(state);
    return ENTRANCES.map((e) => {
      const boss = SPACE_BOSS[e.interiorSpace] ?? null;
      const a = boss ? arenas.find((x) => x.id === boss) : undefined;
      const x = a?.x ?? e.x;
      const z = a?.z ?? e.z;
      const l = Math.hypot(x, z) || 1;
      return { id: e.id, entrance: e.entrance, chapter: e.chapter, region: e.region, mapId: e.mapId, boss, holds: holdsOf(e.interiorSpace), x, z, fx: -x / l, fz: -z / l };
    });
  },
};

let current: SpaceProvider = V1_SPACES;
export const spaceProvider = (): SpaceProvider => current;
export function setSpaceProvider(p: SpaceProvider | null): void {
  current = p ?? V1_SPACES;
}
